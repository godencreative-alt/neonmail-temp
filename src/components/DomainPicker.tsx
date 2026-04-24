import { useMemo } from 'react'
import type { DomainOption } from '../lib/providers'

interface Props {
  options: DomainOption[]
  value: string | null
  onChange: (domain: string) => void
}

export function DomainPicker({ options, value, onChange }: Props) {
  // Group by provider for grouped `<optgroup>` display.
  const grouped = useMemo(() => {
    const byProvider = new Map<string, { label: string; domains: string[] }>()
    for (const o of options) {
      const bucket = byProvider.get(o.providerName) ?? {
        label: o.providerLabel,
        domains: [],
      }
      if (!bucket.domains.includes(o.domain)) bucket.domains.push(o.domain)
      byProvider.set(o.providerName, bucket)
    }
    return Array.from(byProvider.entries())
  }, [options])

  const current = value ?? options[0]?.domain ?? ''

  return (
    <label className="glass neon-border flex flex-col gap-1 rounded-xl px-3 py-2 text-[10px] uppercase tracking-[0.2em] text-neon-cyan/80 sm:flex-row sm:items-center sm:gap-3">
      <span className="flex items-center gap-2">
        <svg
          className="h-4 w-4 text-neon-cyan"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </svg>
        Domain
      </span>
      <select
        value={current}
        onChange={(e) => onChange(e.target.value)}
        className="min-w-0 flex-1 cursor-pointer rounded-md border border-neon-cyan/30 bg-black/50 px-2 py-1.5 font-mono text-sm normal-case tracking-normal text-glow-cyan focus:border-neon-cyan/60 focus:outline-none focus:ring-1 focus:ring-neon-cyan/40"
      >
        {grouped.map(([providerName, bucket]) => (
          <optgroup
            key={providerName}
            label={`${bucket.label} — ${bucket.domains.length} domain${bucket.domains.length === 1 ? '' : 's'}`}
          >
            {bucket.domains.map((d) => (
              <option key={d} value={d}>
                @{d}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <span className="hidden text-[10px] text-white/40 sm:inline">
        affects new addresses
      </span>
    </label>
  )
}
