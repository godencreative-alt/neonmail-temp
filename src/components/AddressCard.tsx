import { useEffect, useState } from 'react'
import type { MailboxStatus } from '../hooks/useMailbox'

interface Props {
  address: string | null
  status: MailboxStatus
  lastRefreshed: Date | null
  onCopy: () => void
  onShare: () => void
  onRefresh: () => void
  onNew: () => void
  onDelete: () => void
}

function formatRelative(d: Date | null): string {
  if (!d) return 'never'
  const diff = (Date.now() - d.getTime()) / 1000
  if (diff < 5) return 'just now'
  if (diff < 60) return `${Math.floor(diff)}s ago`
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  return `${Math.floor(diff / 3600)}h ago`
}

export function AddressCard({
  address,
  status,
  lastRefreshed,
  onCopy,
  onShare,
  onRefresh,
  onNew,
  onDelete,
}: Props) {
  const [copied, setCopied] = useState(false)
  const [, tick] = useState(0)

  useEffect(() => {
    const i = window.setInterval(() => tick((x) => x + 1), 1000)
    return () => window.clearInterval(i)
  }, [])

  async function handleCopy() {
    onCopy()
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1400)
  }

  const loading = status === 'creating' || status === 'refreshing'

  return (
    <section className="glass neon-border relative overflow-hidden rounded-2xl p-5 sm:p-6">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-neon-cyan to-transparent opacity-80" />
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-4">
        <div className="min-w-0 md:flex-1">
          <div className="mb-1 flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-neon-cyan/80">
            <span className="inline-block h-2 w-2 animate-pulseGlow rounded-full bg-neon-green text-neon-green shadow-neon-green" />
            Your temporary address
          </div>
          <code
            className="block truncate font-mono text-sm text-glow-cyan sm:text-base md:text-lg"
            title={address ?? ''}
          >
            {address ?? (status === 'creating' ? 'generating…' : '—')}
          </code>
          <div className="mt-1 text-[11px] text-white/50">
            last sync:{' '}
            <span className="font-mono text-white/70">
              {formatRelative(lastRefreshed)}
            </span>
          </div>
        </div>

        <div className="flex flex-none flex-wrap gap-2">
          <NeonButton
            onClick={handleCopy}
            color="cyan"
            disabled={!address}
            label={copied ? 'Copied!' : 'Copy'}
            icon={
              copied ? (
                <IconCheck className="h-3.5 w-3.5" />
              ) : (
                <IconCopy className="h-3.5 w-3.5" />
              )
            }
          />
          <NeonButton
            onClick={onShare}
            color="green"
            disabled={!address}
            label="Share"
            icon={<IconShare className="h-3.5 w-3.5" />}
          />
          <NeonButton
            onClick={onRefresh}
            color="violet"
            disabled={loading || !address}
            label={status === 'refreshing' ? 'Refreshing' : 'Refresh'}
            icon={
              <IconRefresh
                className={`h-3.5 w-3.5 ${
                  status === 'refreshing' ? 'animate-spin' : ''
                }`}
              />
            }
          />
          <NeonButton
            onClick={onNew}
            color="magenta"
            disabled={loading}
            label="New address"
            icon={<IconBolt className="h-3.5 w-3.5" />}
          />
          <NeonButton
            onClick={onDelete}
            color="red"
            disabled={loading || !address}
            label="Self-destruct"
            icon={<IconTrash className="h-3.5 w-3.5" />}
          />
        </div>
      </div>
    </section>
  )
}

type ButtonColor = 'cyan' | 'magenta' | 'violet' | 'green' | 'red'

function NeonButton({
  onClick,
  color,
  disabled,
  label,
  icon,
}: {
  onClick: () => void
  color: ButtonColor
  disabled?: boolean
  label: string
  icon?: React.ReactNode
}) {
  const palette: Record<
    ButtonColor,
    { text: string; border: string; glow: string; hover: string }
  > = {
    cyan: {
      text: 'text-neon-cyan',
      border: 'border-neon-cyan/60',
      glow: 'shadow-neon-cyan',
      hover: 'hover:bg-neon-cyan/10',
    },
    magenta: {
      text: 'text-neon-magenta',
      border: 'border-neon-magenta/60',
      glow: 'shadow-neon-magenta',
      hover: 'hover:bg-neon-magenta/10',
    },
    violet: {
      text: 'text-[#c4a9ff]',
      border: 'border-neon-violet/70',
      glow: 'shadow-[0_0_12px_rgba(124,58,237,0.55),0_0_30px_rgba(124,58,237,0.25)]',
      hover: 'hover:bg-neon-violet/15',
    },
    green: {
      text: 'text-neon-green',
      border: 'border-neon-green/60',
      glow: 'shadow-neon-green',
      hover: 'hover:bg-neon-green/10',
    },
    red: {
      text: 'text-[#ff6b8a]',
      border: 'border-[#ff3b6e]/60',
      glow: 'shadow-[0_0_12px_rgba(255,59,110,0.55),0_0_30px_rgba(255,59,110,0.25)]',
      hover: 'hover:bg-[#ff3b6e]/10',
    },
  }
  const c = palette[color]
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`group inline-flex items-center gap-1.5 rounded-md border bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-40 sm:text-xs ${c.text} ${c.border} ${c.glow} ${c.hover}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}

// --- minimal inline icons (no dep) ---

function IconCopy(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15V5a2 2 0 0 1 2-2h10" />
    </svg>
  )
}
function IconCheck(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M4 12l5 5L20 6" />
    </svg>
  )
}
function IconRefresh(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M21 12a9 9 0 1 1-3-6.7" />
      <path d="M21 3v6h-6" />
    </svg>
  )
}
function IconBolt(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M13 3L4 14h7l-1 7 9-11h-7z" />
    </svg>
  )
}
function IconShare(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <circle cx="5" cy="12" r="2.2" />
      <circle cx="18" cy="6" r="2.2" />
      <circle cx="18" cy="18" r="2.2" />
      <path d="M7 11l9-4M7 13l9 4" />
    </svg>
  )
}
function IconTrash(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M3 6h18" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  )
}
