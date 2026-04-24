import { useCallback, useEffect, useRef, useState } from 'react'
import {
  type Account,
  type MessageListItem,
  createAccount,
  deleteAccount as apiDeleteAccount,
  getToken,
  listDomains,
  listMessages,
  randomPassword,
  randomString,
} from '../lib/mailtm'

const STORAGE_KEY = 'neonmail.session.v1'
const POLL_INTERVAL_MS = 8000

export interface MailboxSession {
  account: Account
  token: string
  password: string
}

interface StoredSession {
  accountId: string
  address: string
  token: string
  password: string
  createdAt: string
}

function loadStored(): StoredSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredSession
    if (!parsed?.token || !parsed?.address) return null
    return parsed
  } catch {
    return null
  }
}

function saveStored(s: StoredSession) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
}

function clearStored() {
  localStorage.removeItem(STORAGE_KEY)
}

export type MailboxStatus =
  | 'idle'
  | 'creating'
  | 'ready'
  | 'refreshing'
  | 'error'

export function useMailbox() {
  const [session, setSession] = useState<MailboxSession | null>(null)
  const [messages, setMessages] = useState<MessageListItem[]>([])
  const [status, setStatus] = useState<MailboxStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null)
  const pollRef = useRef<number | null>(null)

  const refresh = useCallback(async (token: string) => {
    setStatus((s) => (s === 'ready' ? 'refreshing' : s))
    try {
      const { items } = await listMessages(token)
      setMessages(items)
      setLastRefreshed(new Date())
      setStatus('ready')
      setError(null)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to fetch mail'
      setError(msg)
      setStatus('error')
    }
  }, [])

  const createMailbox = useCallback(async () => {
    setStatus('creating')
    setError(null)
    setMessages([])
    try {
      const domains = await listDomains()
      const active = domains.find((d) => d.isActive && !d.isPrivate) ?? domains[0]
      if (!active) throw new Error('No mail.tm domain available')
      const address = `${randomString(10)}@${active.domain}`
      const password = randomPassword()
      const account = await createAccount(address, password)
      const { token } = await getToken(address, password)
      const stored: StoredSession = {
        accountId: account.id,
        address: account.address,
        token,
        password,
        createdAt: account.createdAt,
      }
      saveStored(stored)
      setSession({ account, token, password })
      setStatus('ready')
      await refresh(token)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to create mailbox'
      setError(msg)
      setStatus('error')
    }
  }, [refresh])

  const resumeMailbox = useCallback(async () => {
    const stored = loadStored()
    if (!stored) {
      await createMailbox()
      return
    }
    setStatus('refreshing')
    try {
      // Validate token by fetching messages; if unauthorized, re-auth with stored password.
      let token = stored.token
      try {
        await listMessages(token)
      } catch {
        const fresh = await getToken(stored.address, stored.password)
        token = fresh.token
        saveStored({ ...stored, token })
      }
      const account: Account = {
        id: stored.accountId,
        address: stored.address,
        quota: 0,
        used: 0,
        isDisabled: false,
        isDeleted: false,
        createdAt: stored.createdAt,
        updatedAt: stored.createdAt,
      }
      setSession({ account, token, password: stored.password })
      await refresh(token)
    } catch (e) {
      // stored session unusable; start fresh
      clearStored()
      setError(e instanceof Error ? e.message : 'Session expired')
      await createMailbox()
    }
  }, [createMailbox, refresh])

  const destroyMailbox = useCallback(async () => {
    if (!session) return
    try {
      await apiDeleteAccount(session.token, session.account.id)
    } catch {
      // ignore — may already be gone
    }
    clearStored()
    setSession(null)
    setMessages([])
    await createMailbox()
  }, [createMailbox, session])

  const manualRefresh = useCallback(async () => {
    if (!session) return
    await refresh(session.token)
  }, [refresh, session])

  // Initial load
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void resumeMailbox()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Polling
  useEffect(() => {
    if (!session) return
    if (pollRef.current) window.clearInterval(pollRef.current)
    pollRef.current = window.setInterval(() => {
      void refresh(session.token)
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
    destroy: destroyMailbox,
    createNew: destroyMailbox,
    setMessages,
  }
}
