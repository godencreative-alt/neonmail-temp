import type { Provider } from './types'
import { guerrillaProvider } from './guerrilla'
import { mailtmProvider } from './mailtm'

export * from './types'

export const PROVIDERS: Provider[] = [mailtmProvider, guerrillaProvider]

/** Resolve the provider that owns a given domain. Returns null if unknown. */
export function resolveProviderForDomain(domain: string): Provider | null {
  const d = domain.toLowerCase()
  return PROVIDERS.find((p) => p.info.ownsDomain(d)) ?? null
}

/** Resolve provider from a full email address. */
export function resolveProviderForAddress(address: string): Provider | null {
  const parts = address.split('@')
  if (parts.length !== 2) return null
  return resolveProviderForDomain(parts[1])
}

/** Union of static domain lists across providers, each tagged with provider. */
export interface DomainOption {
  domain: string
  providerName: Provider['info']['name']
  providerLabel: string
}

export function allDomainOptions(): DomainOption[] {
  return PROVIDERS.flatMap((p) =>
    p.info.domains.map((d) => ({
      domain: d,
      providerName: p.info.name,
      providerLabel: p.info.label,
    })),
  )
}

/**
 * Try to get live domains from each provider in parallel, merging with the
 * static list so the picker always has something to show even if a provider
 * is temporarily degraded.
 */
export async function allLiveDomainOptions(): Promise<DomainOption[]> {
  const results = await Promise.all(
    PROVIDERS.map(async (p) => {
      try {
        const live = await p.liveDomains()
        const merged = Array.from(new Set([...p.info.domains, ...live]))
        return merged.map((d) => ({
          domain: d,
          providerName: p.info.name,
          providerLabel: p.info.label,
        }))
      } catch {
        return p.info.domains.map((d) => ({
          domain: d,
          providerName: p.info.name,
          providerLabel: p.info.label,
        }))
      }
    }),
  )
  return results.flat()
}
