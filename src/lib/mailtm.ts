const API = 'https://api.mail.tm'

export interface Domain {
  id: string
  domain: string
  isActive: boolean
  isPrivate: boolean
}

export interface Account {
  id: string
  address: string
  quota: number
  used: number
  isDisabled: boolean
  isDeleted: boolean
  createdAt: string
  updatedAt: string
}

export interface MessageContact {
  name: string
  address: string
}

export interface MessageListItem {
  id: string
  msgid: string
  from: MessageContact
  to: MessageContact[]
  subject: string
  intro: string
  seen: boolean
  hasAttachments: boolean
  size: number
  createdAt: string
}

export interface MessageFull extends MessageListItem {
  cc?: string[]
  bcc?: string[]
  flagged?: boolean
  text?: string
  html?: string[]
  attachments?: {
    id: string
    filename: string
    contentType: string
    size: number
    downloadUrl: string
  }[]
  downloadUrl: string
}

interface HydraCollection<T> {
  'hydra:member': T[]
  'hydra:totalItems': number
}

class MailTmError extends Error {
  status: number
  body: unknown
  constructor(status: number, body: unknown, message: string) {
    super(message)
    this.status = status
    this.body = body
  }
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  token?: string,
): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/ld+json, application/json')
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const res = await fetch(`${API}${path}`, { ...init, headers })
  const text = await res.text()
  const body: unknown = text ? safeJson(text) : null
  if (!res.ok) {
    const msg =
      (typeof body === 'object' &&
        body !== null &&
        'hydra:description' in body &&
        typeof (body as Record<string, unknown>)['hydra:description'] ===
          'string' &&
        ((body as Record<string, unknown>)['hydra:description'] as string)) ||
      res.statusText
    throw new MailTmError(res.status, body, msg)
  }
  return body as T
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

export async function listDomains(): Promise<Domain[]> {
  const data = await request<HydraCollection<Domain> | Domain[]>('/domains')
  if (Array.isArray(data)) return data
  return data['hydra:member'] ?? []
}

export async function createAccount(
  address: string,
  password: string,
): Promise<Account> {
  return request<Account>('/accounts', {
    method: 'POST',
    body: JSON.stringify({ address, password }),
  })
}

export async function getToken(
  address: string,
  password: string,
): Promise<{ id: string; token: string }> {
  return request('/token', {
    method: 'POST',
    body: JSON.stringify({ address, password }),
  })
}

export async function getMe(token: string): Promise<Account> {
  return request<Account>('/me', {}, token)
}

export async function deleteAccount(
  token: string,
  id: string,
): Promise<void> {
  await request<void>(`/accounts/${id}`, { method: 'DELETE' }, token)
}

export async function listMessages(
  token: string,
  page = 1,
): Promise<{ items: MessageListItem[]; total: number }> {
  const data = await request<HydraCollection<MessageListItem>>(
    `/messages?page=${page}`,
    {},
    token,
  )
  return {
    items: data['hydra:member'] ?? [],
    total: data['hydra:totalItems'] ?? 0,
  }
}

export async function getMessage(
  token: string,
  id: string,
): Promise<MessageFull> {
  return request<MessageFull>(`/messages/${id}`, {}, token)
}

export async function markSeen(token: string, id: string): Promise<void> {
  await request<void>(
    `/messages/${id}`,
    { method: 'PATCH', body: JSON.stringify({ seen: true }) },
    token,
  )
}

export async function deleteMessage(
  token: string,
  id: string,
): Promise<void> {
  await request<void>(`/messages/${id}`, { method: 'DELETE' }, token)
}

export function randomString(len = 12): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789'
  const bytes = new Uint8Array(len)
  crypto.getRandomValues(bytes)
  let out = ''
  for (const b of bytes) out += alphabet[b % alphabet.length]
  return out
}

export function randomPassword(): string {
  const alphabet =
    'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%'
  const bytes = new Uint8Array(20)
  crypto.getRandomValues(bytes)
  let out = ''
  for (const b of bytes) out += alphabet[b % alphabet.length]
  return out
}

// Salt is hard-coded so passwords are reproducible across clients — this is
// intentional: anyone visiting /<address> should be able to open the inbox.
// Disposable mail is meant to be public.
const DERIVE_SALT = 'neonmail.v1:2024'

/**
 * Deterministically derive a password from an email address. Used so any
 * client can open `/any-address@domain.com` without prior state. Returns a
 * 43-char base64url string (ample entropy once you also know the salt).
 */
export async function derivePassword(address: string): Promise<string> {
  const data = new TextEncoder().encode(
    `${DERIVE_SALT}|${address.toLowerCase()}`,
  )
  const digest = await crypto.subtle.digest('SHA-256', data)
  const bytes = new Uint8Array(digest)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function normalizeAddress(input: string): string {
  return input.trim().toLowerCase()
}

export function isValidAddress(input: string): boolean {
  // mail.tm addresses must be username@domain — keep this permissive.
  return /^[a-z0-9._+-]+@[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i.test(input.trim())
}

export { MailTmError }
