import { useCallback, useEffect, useState } from 'react'
import { isValidAddress, normalizeAddress } from '../lib/mailtm'

/**
 * Pulls a mailbox address out of the URL.
 *
 * Supports both pathname (`/user@domain.com`) and hash (`#/user@domain.com`)
 * styles — path is preferred when the static host performs SPA fallback;
 * hash routing always works.
 */
function readFromUrl(): string | null {
  if (typeof window === 'undefined') return null

  const { pathname, hash } = window.location

  // Hash routing (always works, even on servers without SPA fallback)
  const hashPart = hash.replace(/^#\/?/, '').split(/[?&]/)[0]
  if (hashPart && isValidAddress(hashPart)) return normalizeAddress(hashPart)

  // Path routing
  const pathPart = decodeURIComponent(pathname.replace(/^\//, '')).split('/')[0]
  if (pathPart && isValidAddress(pathPart)) return normalizeAddress(pathPart)

  return null
}

function writeToUrl(address: string | null) {
  if (typeof window === 'undefined') return
  const base = `${window.location.origin}`
  const target = address ? `${base}/${encodeURIComponent(address)}` : `${base}/`
  if (window.location.href !== target) {
    window.history.replaceState(null, '', target)
  }
}

export function useRoute() {
  const [address, setAddressState] = useState<string | null>(() => readFromUrl())

  const setAddress = useCallback((next: string | null) => {
    if (next && !isValidAddress(next)) return
    const normalized = next ? normalizeAddress(next) : null
    setAddressState(normalized)
    writeToUrl(normalized)
  }, [])

  useEffect(() => {
    function onPop() {
      setAddressState(readFromUrl())
    }
    window.addEventListener('popstate', onPop)
    window.addEventListener('hashchange', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      window.removeEventListener('hashchange', onPop)
    }
  }, [])

  return { address, setAddress }
}
