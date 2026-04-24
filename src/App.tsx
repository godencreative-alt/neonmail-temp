import { useCallback, useState } from 'react'
import { AddressCard } from './components/AddressCard'
import { MessageList } from './components/MessageList'
import { MessageViewer } from './components/MessageViewer'
import { NeonBackground } from './components/NeonBackground'
import { useMailbox } from './hooks/useMailbox'

function App() {
  const {
    session,
    messages,
    status,
    error,
    lastRefreshed,
    refresh,
    destroy,
    setMessages,
  } = useMailbox()
  const [openId, setOpenId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const copyAddress = useCallback(async () => {
    if (!session) return
    try {
      await navigator.clipboard.writeText(session.account.address)
      setToast('Address copied to clipboard')
    } catch {
      setToast('Copy failed — select the address manually')
    }
    window.setTimeout(() => setToast(null), 2400)
  }, [session])

  const handleDeleted = useCallback(
    (id: string) => {
      setMessages((xs) => xs.filter((x) => x.id !== id))
      setToast('Message deleted')
      window.setTimeout(() => setToast(null), 1800)
    },
    [setMessages],
  )

  const handleSeen = useCallback(
    (id: string) => {
      setMessages((xs) =>
        xs.map((x) => (x.id === id ? { ...x, seen: true } : x)),
      )
    },
    [setMessages],
  )

  return (
    <div className="relative min-h-screen">
      <NeonBackground />

      <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-6 sm:px-6 sm:py-10">
        <Header />

        <main className="mt-8 flex flex-1 flex-col gap-6">
          <AddressCard
            address={session?.account.address ?? null}
            status={status}
            lastRefreshed={lastRefreshed}
            onCopy={copyAddress}
            onRefresh={refresh}
            onNew={destroy}
            onDelete={destroy}
          />

          {error && status === 'error' && (
            <div className="glass neon-border rounded-xl border-red-500/40 p-4 text-sm text-red-200">
              <strong className="text-red-300">Error:</strong> {error}
            </div>
          )}

          <section>
            <div className="mb-3 flex items-center gap-3">
              <h2 className="font-display text-xl font-bold tracking-wider text-glow-cyan">
                Inbox
              </h2>
              <span className="font-mono text-xs text-white/50">
                {messages.length} message{messages.length === 1 ? '' : 's'}
              </span>
              <div className="ml-auto flex items-center gap-2 text-[11px] uppercase tracking-[0.25em] text-white/40">
                <span className="inline-block h-1.5 w-1.5 animate-pulseGlow rounded-full bg-neon-green text-neon-green" />
                auto-refresh
              </div>
            </div>
            <MessageList
              messages={messages}
              loading={status === 'creating' || status === 'refreshing'}
              selectedId={openId}
              onSelect={(m) => setOpenId(m.id)}
            />
          </section>

          <FeatureStrip />
        </main>

        <Footer />
      </div>

      {openId && session && (
        <MessageViewer
          token={session.token}
          messageId={openId}
          onClose={() => setOpenId(null)}
          onDeleted={handleDeleted}
          onSeen={handleSeen}
        />
      )}

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
          <div className="glass neon-border rounded-full px-5 py-2 text-sm font-medium text-glow-cyan shadow-neon-cyan">
            {toast}
          </div>
        </div>
      )}
    </div>
  )
}

function Header() {
  return (
    <header className="flex items-center justify-between">
      <a href="/" className="group flex items-center gap-3">
        <Logo />
        <div>
          <div className="font-display text-2xl font-black tracking-[0.22em] text-glow-magenta sm:text-3xl animate-flicker">
            NEONMAIL
          </div>
          <div className="-mt-1 font-mono text-[10px] uppercase tracking-[0.35em] text-neon-cyan/80">
            disposable inbox · v1.0
          </div>
        </div>
      </a>
      <a
        href="https://github.com/"
        target="_blank"
        rel="noreferrer"
        className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/70 hover:border-neon-cyan/50 hover:text-glow-cyan sm:inline-flex"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.64-1.33-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.53 9.53 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.6 1.03 2.69 0 3.84-2.34 4.69-4.57 4.94.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2z" />
        </svg>
        source
      </a>
    </header>
  )
}

function Logo() {
  return (
    <div className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-neon-cyan/50 bg-gradient-to-br from-neon-violet/40 to-neon-magenta/30 shadow-neon-cyan">
      <svg
        className="h-6 w-6 animate-pulseGlow text-neon-cyan"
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
  )
}

function FeatureStrip() {
  const items: { title: string; body: string; color: 'cyan' | 'magenta' | 'green' }[] = [
    {
      title: 'No signup',
      body: 'A random address is generated the moment you land. Share it anywhere.',
      color: 'cyan',
    },
    {
      title: 'Real inbox',
      body: 'Receives real email over SMTP via mail.tm. Auto-polls every few seconds.',
      color: 'magenta',
    },
    {
      title: 'Self-destruct',
      body: 'Wipe the mailbox with one click. Nothing lingers on your machine.',
      color: 'green',
    },
  ]
  const glowClass = {
    cyan: 'text-glow-cyan',
    magenta: 'text-glow-magenta',
    green: 'text-glow-green',
  } as const
  return (
    <section className="mt-2 grid gap-3 sm:grid-cols-3">
      {items.map((i) => (
        <div
          key={i.title}
          className="glass neon-border rounded-xl p-4 transition hover:translate-y-[-2px]"
        >
          <div
            className={`font-display text-sm font-bold uppercase tracking-[0.2em] ${glowClass[i.color]}`}
          >
            {i.title}
          </div>
          <p className="mt-1 text-sm text-white/70">{i.body}</p>
        </div>
      ))}
    </section>
  )
}

function Footer() {
  return (
    <footer className="mt-10 border-t border-white/5 pt-5 text-center text-xs text-white/40">
      <p>
        Powered by the free{' '}
        <a
          href="https://mail.tm"
          target="_blank"
          rel="noreferrer"
          className="text-glow-cyan hover:underline"
        >
          mail.tm
        </a>{' '}
        API · Built with React, Vite &amp; Tailwind · Don&apos;t use for anything
        sensitive.
      </p>
    </footer>
  )
}

export default App
