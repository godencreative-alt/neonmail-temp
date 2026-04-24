import { useEffect, useMemo, useState } from 'react'
import {
  type MessageFull,
  deleteMessage as apiDeleteMessage,
  getMessage,
  markSeen,
} from '../lib/mailtm'

interface Props {
  token: string
  messageId: string
  onClose: () => void
  onDeleted: (id: string) => void
  onSeen: (id: string) => void
}

type View = 'rendered' | 'text'

export function MessageViewer({
  token,
  messageId,
  onClose,
  onDeleted,
  onSeen,
}: Props) {
  const [full, setFull] = useState<MessageFull | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<View>('rendered')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFull(null)
    setError(null)
    setView('rendered')
    ;(async () => {
      try {
        const msg = await getMessage(token, messageId)
        if (cancelled) return
        setFull(msg)
        if (!msg.seen) {
          try {
            await markSeen(token, messageId)
            onSeen(messageId)
          } catch {
            /* non-fatal */
          }
        }
      } catch (e) {
        if (cancelled) return
        setError(e instanceof Error ? e.message : 'Failed to load message')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [messageId, onSeen, token])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const htmlDoc = useMemo(() => {
    if (!full?.html || full.html.length === 0) return null
    const body = full.html.join('\n')
    return `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>html,body{margin:0;padding:16px;background:#fff;color:#111;font:14px/1.5 system-ui,sans-serif;}a{color:#7c3aed;}img{max-width:100%;height:auto;}</style></head><body>${body}</body></html>`
  }, [full])

  async function handleDelete() {
    if (!full) return
    setDeleting(true)
    try {
      await apiDeleteMessage(token, full.id)
      onDeleted(full.id)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete message')
      setDeleting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-stretch justify-center overflow-y-auto bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="glass neon-border relative flex w-full max-w-3xl flex-col overflow-hidden rounded-none shadow-[0_0_40px_rgba(124,58,237,0.35)] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center gap-3 border-b border-white/10 bg-gradient-to-r from-neon-violet/20 to-neon-magenta/10 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-base font-bold text-glow-magenta sm:text-lg">
              {full?.subject || (error ? 'Error' : 'Loading…')}
            </div>
            {full && (
              <div className="truncate text-xs text-white/60">
                from{' '}
                <span className="font-mono text-white/80">
                  {full.from.name
                    ? `${full.from.name} <${full.from.address}>`
                    : full.from.address}
                </span>{' '}
                · {new Date(full.createdAt).toLocaleString()}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-white/20 bg-white/5 p-1.5 text-white/80 transition hover:bg-white/10"
            aria-label="Close"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M6 6l12 12M6 18L18 6" />
            </svg>
          </button>
        </header>

        <div className="flex items-center gap-2 border-b border-white/5 px-4 py-2 text-xs">
          <div className="inline-flex overflow-hidden rounded-md border border-white/10">
            <button
              type="button"
              onClick={() => setView('rendered')}
              className={`px-3 py-1 font-semibold uppercase tracking-wider ${
                view === 'rendered'
                  ? 'bg-neon-cyan/20 text-glow-cyan'
                  : 'text-white/60 hover:bg-white/5'
              }`}
            >
              Rendered
            </button>
            <button
              type="button"
              onClick={() => setView('text')}
              className={`px-3 py-1 font-semibold uppercase tracking-wider ${
                view === 'text'
                  ? 'bg-neon-magenta/20 text-glow-magenta'
                  : 'text-white/60 hover:bg-white/5'
              }`}
            >
              Plain text
            </button>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {full?.hasAttachments && full.attachments?.length ? (
              <span className="rounded-full border border-neon-yellow/50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-neon-yellow">
                {full.attachments.length} attachment
                {full.attachments.length === 1 ? '' : 's'}
              </span>
            ) : null}
            <button
              type="button"
              onClick={handleDelete}
              disabled={!full || deleting}
              className="inline-flex items-center gap-1 rounded-md border border-[#ff3b6e]/50 bg-white/5 px-2 py-1 text-[#ff9fb5] transition hover:bg-[#ff3b6e]/10 disabled:opacity-40"
            >
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              </svg>
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </div>

        <div className="min-h-[320px] max-h-[70vh] overflow-y-auto p-4">
          {error && (
            <div className="rounded-md border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-200">
              {error}
            </div>
          )}
          {!full && !error && (
            <div className="flex h-full items-center justify-center p-8 text-sm text-white/60">
              Decrypting payload…
            </div>
          )}
          {full && view === 'rendered' && (
            <>
              {htmlDoc ? (
                <iframe
                  className="mail-body min-h-[60vh] w-full"
                  title="Email body"
                  sandbox="allow-popups allow-popups-to-escape-sandbox"
                  srcDoc={htmlDoc}
                />
              ) : (
                <pre className="whitespace-pre-wrap break-words font-mono text-sm text-white/90">
                  {full.text || '(no body)'}
                </pre>
              )}
            </>
          )}
          {full && view === 'text' && (
            <pre className="whitespace-pre-wrap break-words font-mono text-sm text-white/90">
              {full.text || '(no plain-text part)'}
            </pre>
          )}

          {full && full.attachments && full.attachments.length > 0 && (
            <div className="mt-4 rounded-lg border border-white/10 bg-white/5 p-3">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-neon-yellow">
                Attachments
              </div>
              <ul className="space-y-1 text-sm">
                {full.attachments.map((a) => (
                  <li key={a.id} className="flex items-center justify-between">
                    <span className="truncate text-white/80">
                      {a.filename}{' '}
                      <span className="text-white/40">
                        ({Math.ceil(a.size / 1024)} KB)
                      </span>
                    </span>
                    <a
                      className="ml-3 rounded border border-neon-cyan/50 px-2 py-0.5 text-xs text-glow-cyan hover:bg-neon-cyan/10"
                      href={`https://api.mail.tm${a.downloadUrl}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Download
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
