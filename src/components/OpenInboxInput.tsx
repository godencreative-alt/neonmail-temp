import { useState } from 'react'
import { isValidAddress } from '../lib/mailtm'

interface Props {
  onOpen: (address: string) => void
  disabled?: boolean
}

export function OpenInboxInput({ onOpen, disabled }: Props) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const valid = value.length === 0 || isValidAddress(value)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!isValidAddress(value)) {
      setError('Enter a full email address, e.g. name@domain.com')
      return
    }
    setError(null)
    onOpen(value.trim().toLowerCase())
    setValue('')
  }

  return (
    <form
      onSubmit={submit}
      className="glass neon-border flex flex-col gap-2 rounded-xl p-3 sm:flex-row sm:items-center"
    >
      <label className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-neon-magenta sm:shrink-0">
        <svg
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 21l-4.35-4.35" />
          <circle cx="11" cy="11" r="7" />
        </svg>
        Open any inbox
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          if (error) setError(null)
        }}
        placeholder="name@deltajohnsons.com"
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        disabled={disabled}
        className={`min-w-0 flex-1 rounded-md border bg-black/30 px-3 py-1.5 font-mono text-sm text-glow-cyan placeholder:text-white/25 focus:outline-none focus:ring-1 ${
          !valid
            ? 'border-red-500/60 focus:ring-red-500/60'
            : 'border-neon-cyan/30 focus:border-neon-cyan/60 focus:ring-neon-cyan/40'
        }`}
      />
      <button
        type="submit"
        disabled={disabled}
        className="inline-flex items-center justify-center gap-1.5 rounded-md border border-neon-magenta/60 bg-white/5 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-neon-magenta shadow-neon-magenta transition hover:bg-neon-magenta/10 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-40"
      >
        Open
        <svg
          className="h-3.5 w-3.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </button>
      {error && (
        <div className="text-xs text-red-300 sm:w-full">{error}</div>
      )}
    </form>
  )
}
