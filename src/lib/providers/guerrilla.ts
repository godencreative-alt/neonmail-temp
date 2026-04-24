import type {
  MessageFull,
  MessageListItem,
  Provider,
  ProviderInfo,
} from './types'
import { ProviderError } from './types'

const API_BASE = 'https://api.guerrillamail.com/ajax.php'

// Guerrilla Mail's anonymous API only allows the `guerrillamailblock.com`
// domain. The other guerrilla domains (sharklasers, grr.la, etc.) require
// a paid subscription and cannot be used from an unauthenticated client.
const DOMAINS = ['guerrillamailblock.com']

export const guerrillaInfo: ProviderInfo = {
  name: 'guerrilla',
  label: 'Guerrilla Mail',
  domains: DOMAINS,
  ownsDomain: (d) => DOMAINS.includes(d.toLowerCase()),
}

interface GEmail {
  mail_id: string | number
  mail_from: string
  mail_subject: string
  mail_excerpt: string
  mail_timestamp: number | string
  mail_date?: string
  mail_read?: number | string
  att?: number
  mail_body?: string
  content_type?: string
  mail_recipient?: string
  source_id?: number
  source_mail_id?: number
}

async function call<T>(
  f: string,
  params: Record<string, string> = {},
): Promise<T> {
  const url = new URL(API_BASE)
  url.searchParams.set('f', f)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  // Pass the sid_token in the URL (not cookies) so we can avoid
  // `credentials: 'include'` — that combo breaks CORS against Guerrilla's
  // `Access-Control-Allow-Origin: *` header.
  const res = await fetch(url.toString())
  const body = await res.json().catch(() => null)
  if (!res.ok || !body) {
    throw new ProviderError(
      `guerrilla ${f} failed (${res.status})`,
      res.status,
      'guerrilla',
    )
  }
  return body as T
}

function tsToIso(ts: number | string): string {
  const n = typeof ts === 'number' ? ts : parseInt(ts, 10)
  if (!Number.isFinite(n) || n <= 0) return new Date().toISOString()
  return new Date(n * 1000).toISOString()
}

function parseFromAddress(input: string | undefined): {
  address: string
  name?: string
} {
  if (!input) return { address: '' }
  const match = input.match(/^\s*(?:"?([^"<]*)"?\s*)?<([^>]+)>\s*$/)
  if (match) {
    const name = match[1]?.trim() || undefined
    return { address: match[2].trim(), name }
  }
  return { address: input.trim() }
}

function toListItem(e: GEmail, recipient: string): MessageListItem {
  return {
    id: String(e.mail_id),
    from: parseFromAddress(e.mail_from),
    to: [{ address: recipient }],
    subject: e.mail_subject ?? '',
    intro: e.mail_excerpt ?? '',
    seen: Number(e.mail_read) === 1,
    createdAt: tsToIso(e.mail_timestamp),
  }
}

function toFull(e: GEmail, recipient: string): MessageFull {
  const base = toListItem(e, recipient)
  const body = e.mail_body ?? ''
  const isHtml =
    (e.content_type ?? '').toLowerCase().includes('html') ||
    /<\/?[a-z][\s\S]*>/i.test(body)
  return {
    ...base,
    text: isHtml ? undefined : body,
    html: isHtml ? [body] : undefined,
    hasAttachments: Number(e.att) > 0,
    attachments: [],
  }
}

/** Create (or attach to) a Guerrilla session for the given full address. */
async function openAddress(address: string): Promise<{
  token: string
  createdAt: string
  actualAddress: string
}> {
  const [localPart, domain] = address.split('@')
  if (!localPart || !domain) {
    throw new ProviderError('Invalid guerrilla address', 400, 'guerrilla')
  }
  if (!DOMAINS.includes(domain.toLowerCase())) {
    throw new ProviderError(
      `Unknown guerrilla domain: ${domain}`,
      400,
      'guerrilla',
    )
  }

  // Step 1: bootstrap a session.
  const boot = await call<{ sid_token: string }>('get_email_address', {
    lang: 'en',
    ip: '127.0.0.1',
    agent: 'neonmail',
  })
  const sid = boot.sid_token

  // Step 2: bind the session to the chosen local-part. Anonymous sessions
  // cannot pick a domain — Guerrilla always returns `guerrillamailblock.com`.
  // Passing `domain` yields 400 for unregistered users, so we omit it.
  const res = await call<{ email_addr: string }>('set_email_user', {
    email_user: localPart,
    sid_token: sid,
    lang: 'en',
    ip: '127.0.0.1',
    agent: 'neonmail',
  })

  // Honor the domain Guerrilla actually returned (typically
  // guerrillamailblock.com) regardless of what the caller requested —
  // useMailbox will canonicalize the URL to match.
  return {
    token: sid,
    createdAt: new Date().toISOString(),
    actualAddress: res.email_addr.toLowerCase(),
  }
}

export const guerrillaProvider: Provider = {
  info: guerrillaInfo,
  async liveDomains() {
    return [...DOMAINS]
  },
  async open(address) {
    const { token, createdAt, actualAddress } = await openAddress(address)
    // guerrilla has no persistent account IDs — use the address itself.
    return {
      token,
      account: { id: actualAddress, address: actualAddress, createdAt },
    }
  },
  async listMessages(ctx) {
    const res = await call<{ list?: GEmail[]; email_list?: GEmail[] }>(
      'get_email_list',
      { offset: '0', sid_token: ctx.token, seq: '0' },
    )
    const list = res.list ?? res.email_list ?? []
    return list
      .filter((e) => e.mail_id !== undefined)
      // Filter out the welcome stub from guerrilla (mail_id 1 + from guerrillamail.com).
      .filter(
        (e) =>
          !(
            Number(e.mail_id) === 1 &&
            (e.mail_from ?? '').toLowerCase().includes('guerrillamail.com')
          ),
      )
      .map((e) => toListItem(e, ctx.account.address))
  },
  async getMessage(ctx, id) {
    const m = await call<GEmail>('fetch_email', {
      email_id: id,
      sid_token: ctx.token,
    })
    return toFull(m, ctx.account.address)
  },
  async deleteMessage(ctx, id) {
    await call('del_email', {
      'email_ids[]': id,
      sid_token: ctx.token,
    })
  },
  async deleteAccount(ctx) {
    // No-op for guerrilla — sessions expire on their own. Best-effort forget
    // token so the UI stops polling.
    await call('forget_me', {
      email_addr: ctx.account.address,
      sid_token: ctx.token,
    }).catch(() => {})
  },
}
