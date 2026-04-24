import type {
  MailboxAccount,
  MessageFull,
  MessageListItem,
  Provider,
  ProviderInfo,
} from './types'
import { ProviderError } from './types'

const API_BASE = 'https://api.mail.tm'

// Fallback static list — useful when the /domains endpoint is flaky.
// mail.tm rotates through active public domains; we only hard-code the
// most recently seen one as a last-resort default.
const STATIC_DOMAINS = ['deltajohnsons.com']

async function request<T>(
  path: string,
  init: RequestInit = {},
  token?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...((init.headers as Record<string, string>) ?? {}),
  }
  if (init.body) headers['Content-Type'] = 'application/json'
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers })
  const contentType = res.headers.get('content-type') ?? ''
  const isJson = contentType.includes('json')
  const body = isJson ? await res.json().catch(() => null) : await res.text()

  if (!res.ok) {
    const msg =
      (body && typeof body === 'object' && 'hydra:description' in body
        ? (body as { 'hydra:description': string })['hydra:description']
        : null) ??
      (body && typeof body === 'object' && 'detail' in body
        ? (body as { detail: string }).detail
        : null) ??
      (typeof body === 'string' ? body : res.statusText)
    throw new ProviderError(msg, res.status, 'mailtm')
  }

  return body as T
}

const SALT = 'neonmail.v1:2024'

/**
 * mail.tm silently strips dots from the local-part when creating accounts
 * (e.g. `aria.test@…` becomes `ariatest@…`). That breaks subsequent logins
 * with the dotted form. We canonicalize by stripping dots from the local-
 * part so the address stored in the URL matches what mail.tm persists.
 */
function canonicalizeAddress(address: string): string {
  const [local, domain] = address.toLowerCase().split('@')
  if (!local || !domain) return address.toLowerCase()
  return `${local.replace(/\./g, '')}@${domain}`
}

async function derivePassword(address: string): Promise<string> {
  const data = new TextEncoder().encode(
    `${SALT}|${canonicalizeAddress(address)}`,
  )
  const digest = await crypto.subtle.digest('SHA-256', data)
  const bytes = new Uint8Array(digest)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

interface MTDomain {
  id: string
  domain: string
  isActive: boolean
  isPrivate: boolean
}

interface MTAccount {
  id: string
  address: string
  createdAt: string
}

interface MTMessage {
  id: string
  from: { address: string; name?: string }
  to: Array<{ address: string; name?: string }>
  subject: string
  intro: string
  seen: boolean
  createdAt: string
  text?: string
  html?: string[]
  hasAttachments?: boolean
  attachments?: Array<{
    id: string
    filename: string
    contentType: string
    size: number
    downloadUrl: string
  }>
}

async function fetchActiveDomains(): Promise<string[]> {
  try {
    const res = await request<{ 'hydra:member'?: MTDomain[] } | null>(
      '/domains?page=1',
    )
    return (res?.['hydra:member'] ?? [])
      .filter((d) => d.isActive && !d.isPrivate)
      .map((d) => d.domain)
  } catch {
    return [...STATIC_DOMAINS]
  }
}

export const mailtmInfo: ProviderInfo = {
  name: 'mailtm',
  label: 'mail.tm',
  domains: STATIC_DOMAINS,
  ownsDomain: (d) => STATIC_DOMAINS.includes(d.toLowerCase()),
}

function toAccount(a: MTAccount): MailboxAccount {
  return { id: a.id, address: a.address, createdAt: a.createdAt }
}

function toListItem(m: MTMessage): MessageListItem {
  return {
    id: m.id,
    from: m.from,
    to: m.to,
    subject: m.subject ?? '',
    intro: m.intro ?? '',
    seen: m.seen,
    createdAt: m.createdAt,
  }
}

function toFull(m: MTMessage): MessageFull {
  return {
    ...toListItem(m),
    text: m.text,
    html: m.html,
    hasAttachments: m.hasAttachments,
    attachments: m.attachments?.map((a) => ({
      ...a,
      downloadUrl: a.downloadUrl.startsWith('http')
        ? a.downloadUrl
        : `${API_BASE}${a.downloadUrl}`,
    })),
  }
}

export const mailtmProvider: Provider = {
  info: mailtmInfo,
  async liveDomains() {
    return fetchActiveDomains()
  },
  async open(rawAddress) {
    const address = canonicalizeAddress(rawAddress)
    const password = await derivePassword(address)

    const login = async () => {
      const tok = await request<{ token: string }>('/token', {
        method: 'POST',
        body: JSON.stringify({ address, password }),
      })
      const me = await request<MTAccount>('/me', {}, tok.token)
      return { account: toAccount(me), token: tok.token }
    }

    // Flow:
    //   1. try login with derived password
    //   2. on 401/404 → create account
    //      - on 422 (already used) → retry login to cover the race where we
    //        or another Neonmail instance just created it with the same
    //        derived password
    //      - if that also fails with 401, surface ADDRESS_TAKEN so the caller
    //        can pick a different local-part.
    try {
      return await login()
    } catch (e) {
      if (
        !(e instanceof ProviderError) ||
        (e.status !== 401 && e.status !== 404)
      ) {
        throw e
      }
    }

    try {
      await request<MTAccount>('/accounts', {
        method: 'POST',
        body: JSON.stringify({ address, password }),
      })
    } catch (e) {
      if (!(e instanceof ProviderError && e.status === 422)) throw e
      try {
        return await login()
      } catch (e2) {
        if (e2 instanceof ProviderError && e2.status === 401) {
          throw new ProviderError(
            `Address "${address}" is already registered with another password. Pick a different one.`,
            409,
            'mailtm',
          )
        }
        throw e2
      }
    }

    return await login()
  },
  async listMessages(ctx) {
    const res = await request<{ 'hydra:member'?: MTMessage[] } | null>(
      '/messages?page=1',
      {},
      ctx.token,
    )
    const members = res?.['hydra:member'] ?? []
    return members.map(toListItem)
  },
  async getMessage(ctx, id) {
    const m = await request<MTMessage>(`/messages/${id}`, {}, ctx.token)
    // mark seen (best-effort)
    request(
      `/messages/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ seen: true }),
        headers: { 'Content-Type': 'application/merge-patch+json' },
      },
      ctx.token,
    ).catch(() => {})
    return toFull(m)
  },
  async deleteMessage(ctx, id) {
    await request<void>(`/messages/${id}`, { method: 'DELETE' }, ctx.token)
  },
  async deleteAccount(ctx) {
    await request<void>(
      `/accounts/${ctx.account.id}`,
      { method: 'DELETE' },
      ctx.token,
    )
  },
}
