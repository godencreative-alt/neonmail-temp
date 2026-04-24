import type { MessageListItem } from '../lib/mailtm'

interface Props {
  messages: MessageListItem[]
  loading: boolean
  selectedId: string | null
  onSelect: (m: MessageListItem) => void
}

function timeAgo(iso: string): string {
  const d = new Date(iso)
  const diff = (Date.now() - d.getTime()) / 1000
  if (diff < 60) return `${Math.max(1, Math.floor(diff))}s`
  if (diff < 3600) return `${Math.floor(diff / 60)}m`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`
  return `${Math.floor(diff / 86400)}d`
}

export function MessageList({ messages, loading, selectedId, onSelect }: Props) {
  if (messages.length === 0) {
    return (
      <div className="glass neon-border relative flex min-h-[360px] flex-col items-center justify-center overflow-hidden rounded-2xl p-8 text-center">
        <div className="absolute inset-0 grid-bg opacity-30" />
        <div className="relative">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-neon-cyan/40 text-neon-cyan shadow-neon-cyan">
            <svg
              className="h-8 w-8 animate-pulseGlow"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="M3 7l9 7 9-7" />
            </svg>
          </div>
          <h3 className="font-display text-xl font-bold text-glow-magenta">
            Waiting for signal…
          </h3>
          <p className="mt-2 max-w-sm text-sm text-white/60">
            {loading
              ? 'Scanning inbox. Hold tight.'
              : 'Your inbox is empty. Send a test email to your neon address — it refreshes automatically every few seconds.'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <ul className="glass neon-border divide-y divide-white/5 overflow-hidden rounded-2xl">
      {messages.map((m) => {
        const active = m.id === selectedId
        return (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => onSelect(m)}
              className={`flex w-full items-start gap-4 px-4 py-3 text-left transition hover:bg-white/5 sm:px-5 sm:py-4 ${
                active ? 'bg-neon-violet/10' : ''
              }`}
            >
              <div className="mt-1 flex h-9 w-9 flex-none items-center justify-center rounded-full bg-gradient-to-br from-neon-violet/70 to-neon-magenta/70 font-display text-sm font-bold text-white shadow-neon-magenta">
                {(m.from.name || m.from.address).slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {!m.seen && (
                    <span
                      aria-label="unread"
                      className="h-2 w-2 flex-none animate-pulseGlow rounded-full bg-neon-cyan text-neon-cyan shadow-neon-cyan"
                    />
                  )}
                  <span
                    className={`truncate text-sm ${
                      m.seen
                        ? 'text-white/70'
                        : 'text-glow-cyan font-semibold'
                    }`}
                  >
                    {m.from.name || m.from.address}
                  </span>
                  <span className="ml-auto flex-none font-mono text-xs text-white/40">
                    {timeAgo(m.createdAt)}
                  </span>
                </div>
                <div
                  className={`truncate text-sm ${
                    m.seen ? 'text-white/60' : 'text-white/90'
                  }`}
                >
                  {m.subject || '(no subject)'}
                </div>
                <div className="truncate text-xs text-white/40">{m.intro}</div>
              </div>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
