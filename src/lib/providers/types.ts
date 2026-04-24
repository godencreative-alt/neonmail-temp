export interface MessageContact {
  address: string
  name?: string
}

export interface MessageListItem {
  id: string
  from: MessageContact
  to: MessageContact[]
  subject: string
  intro: string
  seen: boolean
  createdAt: string
}

export interface MessageFull extends MessageListItem {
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

export interface MailboxAccount {
  id: string
  address: string
  createdAt: string
}

/**
 * `token` is an opaque provider-specific session identifier:
 * - mail.tm: JWT bearer token
 * - guerrilla: sid_token
 */
export interface MailboxContext {
  account: MailboxAccount
  token: string
}

export interface ProviderInfo {
  name: 'mailtm' | 'guerrilla'
  label: string
  /** Static domain list the provider is known to support. */
  domains: string[]
  ownsDomain(d: string): boolean
}

export interface Provider {
  info: ProviderInfo
  /** Fetch currently-active domains (may differ from static list for mail.tm). */
  liveDomains(): Promise<string[]>
  /** Open (or create) a mailbox at `address`. Must be idempotent. */
  open(address: string): Promise<MailboxContext>
  listMessages(ctx: MailboxContext): Promise<MessageListItem[]>
  getMessage(ctx: MailboxContext, id: string): Promise<MessageFull>
  deleteMessage(ctx: MailboxContext, id: string): Promise<void>
  /** Best-effort cleanup when the user self-destructs the mailbox. */
  deleteAccount(ctx: MailboxContext): Promise<void>
}

export class ProviderError extends Error {
  readonly status?: number
  readonly provider?: string
  constructor(message: string, status?: number, provider?: string) {
    super(message)
    this.name = 'ProviderError'
    this.status = status
    this.provider = provider
  }
}
