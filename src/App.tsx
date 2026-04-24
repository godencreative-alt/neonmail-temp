import { useCallback, useState } from 'react'
import { AddressCard } from './components/AddressCard'
import { DomainPicker } from './components/DomainPicker'
import { MessageList } from './components/MessageList'
import { MessageViewer } from './components/MessageViewer'
import { NeonBackground } from './components/NeonBackground'
import { OpenInboxInput } from './components/OpenInboxInput'
import { useMailbox } from './hooks/useMailbox'
import { useRoute } from './hooks/useRoute'

function App() {
  const { address: routeAddress, setAddress } = useRoute()
  const {
    session,
    messages,
    status,
    error,
    lastRefreshed,
    refresh,
    destroy,
    setMessages,
    domainOptions,
    preferredDomain,
    setPreferredDomain,
  } = useMailbox({
    address: routeAddress,
    onAddressResolved: (addr) => setAddress(addr),
  })

  const [openId, setOpenId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const flashToast = useCallback((msg: string, ms = 2200) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), ms)
  }, [])

  const copyAddress = useCallback(async () => {
    if (!session) return
    try {
      await navigator.clipboard.writeText(session.ctx.account.address)
      flashToast('Address copied to clipboard')
    } catch {
      flashToast('Copy failed — select the address manually')
    }
  }, [flashToast, session])

  const handleDeleted = useCallback(
    (id: string) => {
      setMessages((xs) => xs.filter((x) => x.id !== id))
      flashToast('Message deleted')
    },
    [flashToast, setMessages],
  )

  const handleSeen = useCallback(
    (id: string) => {
      setMessages((xs) =>
        xs.map((x) => (x.id === id ? { ...x, seen: true } : x)),
      )
    },
    [setMessages],
  )

  const openOther = useCallback(
    (addr: string) => {
      setAddress(addr)
    },
    [setAddress],
  )

  return (
    <div className="relative min-h-screen">
      <NeonBackground />

      <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-6 sm:px-6 sm:py-10">
        <Header />

        <main className="mt-8 flex flex-1 flex-col gap-5">
          <AddressCard
            address={session?.ctx.account.address ?? null}
            providerLabel={session?.provider.info.label ?? null}
            status={status}
            lastRefreshed={lastRefreshed}
            onCopy={copyAddress}
            onRefresh={refresh}
            onNew={destroy}
            onDelete={destroy}
          />

          <div className="flex flex-col gap-3 md:flex-row md:items-stretch">
            <div className="md:w-64">
              <DomainPicker
                options={domainOptions}
                value={preferredDomain}
                onChange={setPreferredDomain}
              />
            </div>
            <div className="flex-1">
              <OpenInboxInput
                onOpen={openOther}
                disabled={status === 'creating'}
              />
            </div>
          </div>

          {error && status === 'error' && (
            <div className="glass rounded-xl border border-red-500/50 p-4 text-sm text-red-200">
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
                auto-refresh · 15d retention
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
          provider={session.provider}
          ctx={session.ctx}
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
          <div className="animate-flicker font-display text-2xl font-black tracking-[0.22em] text-glow-magenta sm:text-3xl">
            NEONMAIL
          </div>
          <div className="-mt-1 font-mono text-[10px] uppercase tracking-[0.35em] text-neon-cyan/80">
            disposable inbox · v1.1
          </div>
        </div>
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
  const items: {
    title: string
    body: string
    color: 'cyan' | 'magenta' | 'green'
  }[] = [
    {
      title: 'Sharable',
      body: 'Every inbox has a permanent URL — anyone visiting it reads the same mailbox.',
      color: 'cyan',
    },
    {
      title: '15-day retention',
      body: 'Messages older than 15 days are deleted automatically on every refresh.',
      color: 'magenta',
    },
    {
      title: '30-day rotation',
      body: 'Auto-generated mailboxes self-destruct after 30 days and roll to a new address.',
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
        API · Built with React, Vite &amp; Tailwind · Inboxes are public —
        don&apos;t use for anything sensitive.
      </p>
    </footer>
  )
}

export default App
