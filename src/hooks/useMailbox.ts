import { useCallback, useEffect, useRef, useState } from 'react'
import {
  type Account,
  type MessageListItem,
  MailTmError,
  createAccount,
  deleteAccount as apiDeleteAccount,
  deleteMessage as apiDeleteMessage,
  derivePassword,
  getMe,
  getToken,
  listDomains,
  listMessages,
  normalizeAddress,
  randomPersonLocalPart,
} from '../lib/mailtm'

const STORAGE_PREFIX = 'neonmail.box.v2:'
const POLL_INTERVAL_MS = 8000
const ACCOUNT_MAX_AGE_MS = 30 * 24 * 3600 * 1000 // 30 days
const MESSAGE_MAX_AGE_MS = 15 * 24 * 3600 * 1000 // 15 days

export interface MailboxSession {
  account: Account
  token: string
  address: string
}

interface StoredSession {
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
  const pollRef = useRef<number | null>(null)
  const currentSessionRef = useRef<MailboxSession | null>(null)

  useEffect(() => {
    currentSessionRef.current = session
  }, [session])

  /** Delete messages older than MESSAGE_MAX_AGE_MS; returns the filtered list. */
  const pruneOldMessages = useCallback(
    async (token: string, items: MessageListItem[]): Promise<MessageListItem[]> => {
      const cutoff = Date.now() - MESSAGE_MAX_AGE_MS
      const { stale, fresh } = items.reduce<{
        stale: MessageListItem[]
        fresh: MessageListItem[]
      }>(
        (acc, m) => {
          const t = new Date(m.createdAt).getTime()
          if (!Number.isNaN(t) && t < cutoff) acc.stale.push(m)
          else acc.fresh.push(m)
          return acc
        },
        { stale: [], fresh: [] },
      )
      if (stale.length === 0) return fresh
      await Promise.allSettled(
        stale.map((m) => apiDeleteMessage(token, m.id)),
      )
      return fresh
    },
    [],
  )

  const refresh = useCallback(
    async (s: MailboxSession): Promise<void> => {
      setStatus((current) => (current === 'ready' ? 'refreshing' : current))
      try {
        const { items } = await listMessages(s.token)
        const fresh = await pruneOldMessages(s.token, items)
        // Drop the result if we have since switched to a different session.
        const live = currentSessionRef.current
        if (live && live.account.id !== s.account.id) return
        setMessages(fresh)
        setLastRefreshed(new Date())
        setStatus('ready')
        setError(null)

        // Account-lifetime rotation
        const created = new Date(s.account.createdAt).getTime()
        if (
          !Number.isNaN(created) &&
          Date.now() - created > ACCOUNT_MAX_AGE_MS
        ) {
          // Delete the expired mailbox and generate a new random one.
          try {
            await apiDeleteAccount(s.token, s.account.id)
          } catch {
            /* non-fatal */
          }
          clearStored(s.address)
          // Trigger creation of a new random mailbox via the caller.
          const domains = await listDomains()
          const active =
            domains.find((d) => d.isActive && !d.isPrivate) ?? domains[0]
          if (active) {
            const newAddr = `${randomPersonLocalPart()}@${active.domain}`
            onAddressResolved(newAddr)
          }
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Failed to fetch mail'
        setError(msg)
        setStatus('error')
      }
    },
    [onAddressResolved, pruneOldMessages],
  )

  /** Open (or create) a mailbox at a specific address using a derived password. */
  const openAtAddress = useCallback(
    async (rawAddress: string) => {
      const addr = normalizeAddress(rawAddress)
      setStatus('creating')
      setError(null)
      setMessages([])
      setSession(null)

      try {
        const password = await derivePassword(addr)

        // Try stored token first (fast path, avoids /token call)
        const stored = loadStored(addr)
        let account: Account | null = null
        let token: string | null = null

        if (stored) {
          try {
            const t = stored.token
            await listMessages(t) // validate
            token = t
            account = {
              id: stored.accountId,
              address: stored.address,
              quota: 0,
              used: 0,
              isDisabled: false,
              isDeleted: false,
              createdAt: stored.createdAt,
              updatedAt: stored.createdAt,
            }
          } catch {
            // fall through to fresh auth
          }
        }

        if (!token) {
          // Try login; on 401/404 attempt to create the account, then retry.
          try {
            const t = await getToken(addr, password)
            token = t.token
            account = await getMe(token)
          } catch (e) {
            if (
              e instanceof MailTmError &&
              (e.status === 401 || e.status === 404)
            ) {
              try {
                await createAccount(addr, password)
              } catch (createErr) {
                // 422 "already used" is OK here — the address exists, maybe
                // created concurrently; we'll try to login below.
                const isExists =
                  createErr instanceof MailTmError &&
                  createErr.status === 422
                if (!isExists) throw createErr
              }
              const t = await getToken(addr, password)
              token = t.token
              account = await getMe(token)
            } else {
              throw e
            }
          }
        }

        if (!account || !token) throw new Error('Unable to open mailbox')

        const s: MailboxSession = { account, token, address: addr }
        saveStored({
          accountId: account.id,
          address: account.address,
          token,
          createdAt: account.createdAt,
        })
        setSession(s)
        setStatus('ready')
        await refresh(s)
      } catch (e) {
        let msg = e instanceof Error ? e.message : 'Failed to open mailbox'
        if (
          e instanceof MailTmError &&
          e.status === 422 &&
          /already (used|taken|exists)/i.test(msg)
        ) {
          msg =
            'That address exists but was created with a different password — can\'t open it here.'
        }
        setError(msg)
        setStatus('error')
      }
    },
    [refresh],
  )

  /** Generate a random new address and open it. */
  const generateRandom = useCallback(async () => {
    setStatus('creating')
    setError(null)
    try {
      const domains = await listDomains()
      const active =
        domains.find((d) => d.isActive && !d.isPrivate) ?? domains[0]
      if (!active) throw new Error('No mail.tm domain available')
      const newAddr = normalizeAddress(
        `${randomPersonLocalPart()}@${active.domain}`,
      )
      onAddressResolved(newAddr)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create mailbox')
      setStatus('error')
    }
  }, [onAddressResolved])

  /** Destroy the current mailbox and generate a new random one. */
  const destroy = useCallback(async () => {
    const s = currentSessionRef.current
    if (!s) {
      await generateRandom()
      return
    }
    try {
      await apiDeleteAccount(s.token, s.account.id)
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

  // React to the requested address
  useEffect(() => {
    if (!address) {
      // Bootstrap: generate a random address if we don't have one yet.
      if (!currentSessionRef.current && status !== 'creating') {
        void generateRandom()
      }
      return
    }
    if (currentSessionRef.current?.address === address) return
    void openAtAddress(address)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address])

  // Polling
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
  }
}
