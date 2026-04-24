import { useCallback, useEffect, useRef, useState } from 'react'
import {
  type DomainOption,
  type MailboxContext,
  type MessageListItem,
  type Provider,
  allLiveDomainOptions,
  PROVIDERS,
  resolveProviderForAddress,
} from '../lib/providers'
import {
  normalizeAddress,
  randomPersonLocalPart,
} from '../lib/mailtm'

const STORAGE_PREFIX = 'neonmail.box.v3:'
const POLL_INTERVAL_MS = 8000
const ACCOUNT_MAX_AGE_MS = 30 * 24 * 3600 * 1000 // 30 days
const MESSAGE_MAX_AGE_MS = 15 * 24 * 3600 * 1000 // 15 days

export interface MailboxSession {
  provider: Provider
  ctx: MailboxContext
  address: string
}

interface StoredSession {
  providerName: Provider['info']['name']
  accountId: string
  address: string
  token: string
  createdAt: string
}

function storageKeyFor(address: string) {
  return STORAGE_PREFIX + address
}

function loadStored(address: string): StoredSession | null {
  try {
    const raw = localStorage.getItem(storageKeyFor(address))
    if (!raw) return null
    return JSON.parse(raw) as StoredSession
  } catch {
    return null
  }
}

function saveStored(s: StoredSession) {
  localStorage.setItem(storageKeyFor(s.address), JSON.stringify(s))
}

function clearStored(address: string) {
  localStorage.removeItem(storageKeyFor(address))
}

export type MailboxStatus =
  | 'idle'
  | 'creating'
  | 'ready'
  | 'refreshing'
  | 'error'

interface UseMailboxOpts {
  /** If provided, the hook opens this specific address (auto-create on 401). */
  address: string | null
  /** Called when the hook creates or switches to a new random address. */
  onAddressResolved: (address: string) => void
}

export function useMailbox({ address, onAddressResolved }: UseMailboxOpts) {
  const [session, setSession] = useState<MailboxSession | null>(null)
  const [messages, setMessages] = useState<MessageListItem[]>([])
  const [status, setStatus] = useState<MailboxStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null)
  const [domainOptions, setDomainOptions] = useState<DomainOption[]>([])
  const [preferredDomain, setPreferredDomain] = useState<string | null>(() => {
    return localStorage.getItem('neonmail.preferredDomain')
  })
  const pollRef = useRef<number | null>(null)
  const currentSessionRef = useRef<MailboxSession | null>(null)

  useEffect(() => {
    currentSessionRef.current = session
  }, [session])

  // Load domain options on mount.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const opts = await allLiveDomainOptions()
      if (cancelled) return
      setDomainOptions(opts)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const pickNewAddress = useCallback((): string | null => {
    const opts = domainOptions.length > 0 ? domainOptions : staticOptionsFallback()
    if (opts.length === 0) return null
    const chosen = preferredDomain
      ? (opts.find((o) => o.domain === preferredDomain) ?? opts[0])
      : opts[0]
    return `${randomPersonLocalPart()}@${chosen.domain}`
  }, [domainOptions, preferredDomain])

  const pruneOldMessages = useCallback(
    async (
      provider: Provider,
      ctx: MailboxContext,
      items: MessageListItem[],
    ): Promise<MessageListItem[]> => {
      const cutoff = Date.now() - MESSAGE_MAX_AGE_MS
      const stale: MessageListItem[] = []
      const fresh: MessageListItem[] = []
      for (const m of items) {
        const t = new Date(m.createdAt).getTime()
        if (!Number.isNaN(t) && t < cutoff) stale.push(m)
        else fresh.push(m)
      }
      if (stale.length > 0) {
        await Promise.allSettled(
          stale.map((m) => provider.deleteMessage(ctx, m.id)),
        )
      }
      return fresh
    },
    [],
  )

  const refresh = useCallback(
    async (s: MailboxSession): Promise<void> => {
      setStatus((current) => (current === 'ready' ? 'refreshing' : current))
      try {
        const items = await s.provider.listMessages(s.ctx)
        const fresh = await pruneOldMessages(s.provider, s.ctx, items)
        const live = currentSessionRef.current
        if (live && live.address !== s.address) return
        setMessages(fresh)
        setLastRefreshed(new Date())
        setStatus('ready')
        setError(null)

        // Account-lifetime rotation
        const created = new Date(s.ctx.account.createdAt).getTime()
        if (
          !Number.isNaN(created) &&
          Date.now() - created > ACCOUNT_MAX_AGE_MS
        ) {
          try {
            await s.provider.deleteAccount(s.ctx)
          } catch {
            /* non-fatal */
          }
          clearStored(s.address)
          const next = pickNewAddress()
          if (next) onAddressResolved(next)
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to fetch mail')
        setStatus('error')
      }
    },
    [onAddressResolved, pickNewAddress, pruneOldMessages],
  )

  const openAtAddress = useCallback(
    async (rawAddress: string) => {
      const addr = normalizeAddress(rawAddress)
      const provider = resolveProviderForAddress(addr)
      if (!provider) {
        setStatus('error')
        setError(
          `No provider supports the domain "${addr.split('@')[1] ?? ''}"`,
        )
        return
      }

      setStatus('creating')
      setError(null)
      setMessages([])
      setSession(null)

      try {
        // Try fast-path: resume stored session.
        const stored = loadStored(addr)
        let ctx: MailboxContext | null = null
        if (stored && stored.providerName === provider.info.name) {
          try {
            ctx = {
              account: {
                id: stored.accountId,
                address: stored.address,
                createdAt: stored.createdAt,
              },
              token: stored.token,
            }
            await provider.listMessages(ctx) // validate
          } catch {
            ctx = null
          }
        }
        if (!ctx) {
          ctx = await provider.open(addr)
        }

        // Provider may canonicalize the address (e.g. mail.tm strips dots).
        // If it did, sync the route so bookmarks/URLs match reality.
        const canonical = ctx.account.address
        if (canonical !== addr) {
          onAddressResolved(canonical)
        }

        const s: MailboxSession = { provider, ctx, address: canonical }
        saveStored({
          providerName: provider.info.name,
          accountId: ctx.account.id,
          address: ctx.account.address,
          token: ctx.token,
          createdAt: ctx.account.createdAt,
        })
        setSession(s)
        setStatus('ready')
        await refresh(s)
      } catch (e) {
        // If this address is already registered (by us or a stranger) with a
        // different password, auto-roll the local-part instead of surfacing
        // a dead-end error — but only if the current route still points at
        // the same address (i.e. the user hasn't navigated away).
        const takenByOther =
          e instanceof Error && /already registered/i.test(e.message)
        if (takenByOther) {
          const next = pickNewAddress()
          if (next && next !== addr) {
            onAddressResolved(next)
            return
          }
        }
        setError(e instanceof Error ? e.message : 'Failed to open mailbox')
        setStatus('error')
      }
    },
    [onAddressResolved, pickNewAddress, refresh],
  )

  const generateRandom = useCallback(async () => {
    setStatus('creating')
    setError(null)
    const addr = pickNewAddress()
    if (!addr) {
      setError('No mail provider is available right now')
      setStatus('error')
      return
    }
    onAddressResolved(addr)
  }, [onAddressResolved, pickNewAddress])

  const destroy = useCallback(async () => {
    const s = currentSessionRef.current
    if (!s) {
      await generateRandom()
      return
    }
    try {
      await s.provider.deleteAccount(s.ctx)
    } catch {
      /* non-fatal */
    }
    clearStored(s.address)
    setSession(null)
    setMessages([])
    await generateRandom()
  }, [generateRandom])

  const manualRefresh = useCallback(async () => {
    const s = currentSessionRef.current
    if (!s) return
    await refresh(s)
  }, [refresh])

  const setPreferredDomainPersisted = useCallback((domain: string) => {
    localStorage.setItem('neonmail.preferredDomain', domain)
    setPreferredDomain(domain)
  }, [])

  // React to address prop changes.
  useEffect(() => {
    if (!address) {
      if (!currentSessionRef.current && status !== 'creating') {
        void generateRandom()
      }
      return
    }
    if (currentSessionRef.current?.address === address) return
    void openAtAddress(address)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address])

  // Polling.
  useEffect(() => {
    if (!session) return
    if (pollRef.current) window.clearInterval(pollRef.current)
    pollRef.current = window.setInterval(() => {
      void refresh(session)
    }, POLL_INTERVAL_MS)
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current)
      pollRef.current = null
    }
  }, [refresh, session])

  return {
    session,
    messages,
    status,
    error,
    lastRefreshed,
    refresh: manualRefresh,
    destroy,
    openAtAddress,
    generateRandom,
    setMessages,
    domainOptions,
    preferredDomain,
    setPreferredDomain: setPreferredDomainPersisted,
  }
}

function staticOptionsFallback(): DomainOption[] {
  return PROVIDERS.flatMap((p) =>
    p.info.domains.map((d) => ({
      domain: d,
      providerName: p.info.name,
      providerLabel: p.info.label,
    })),
  )
}
