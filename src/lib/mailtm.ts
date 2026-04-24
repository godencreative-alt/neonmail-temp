// Legacy barrel — kept so existing imports (`../lib/mailtm`) keep working.
// The real API clients live under `./providers/`.
export * from './providers/types'
export {
  PROVIDERS,
  allDomainOptions,
  allLiveDomainOptions,
  resolveProviderForAddress,
  resolveProviderForDomain,
} from './providers'
export type { DomainOption } from './providers'

// ── Helpers reused by the UI ───────────────────────────────────────────────

export function normalizeAddress(input: string): string {
  return input.trim().toLowerCase()
}

export function isValidAddress(input: string): boolean {
  return /^[a-z0-9._+-]+@[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i.test(input.trim())
}

// Small pools kept diverse and kid-appropriate.
const FIRST_NAMES = [
  'alex', 'alice', 'aria', 'ava', 'bella', 'ben', 'cameron', 'chloe', 'claire',
  'daniel', 'david', 'diego', 'elena', 'eli', 'emma', 'ethan', 'evan', 'fiona',
  'grace', 'hana', 'henry', 'isla', 'ivan', 'jack', 'james', 'jamie', 'jane',
  'jason', 'jenna', 'kai', 'kate', 'kenji', 'leo', 'liam', 'lily', 'luca',
  'maya', 'mia', 'mila', 'nate', 'nina', 'noah', 'nora', 'olivia', 'owen',
  'priya', 'ravi', 'riley', 'rosa', 'sam', 'sara', 'sofia', 'taro', 'theo',
  'uma', 'victor', 'wren', 'yara', 'zane', 'zoe',
]
const LAST_NAMES = [
  'adams', 'anderson', 'brown', 'carter', 'chen', 'davis', 'evans', 'fisher',
  'garcia', 'gomez', 'green', 'hall', 'harris', 'hayes', 'hughes', 'ito',
  'jackson', 'jensen', 'jones', 'kapoor', 'kim', 'king', 'kumar', 'lee',
  'lewis', 'lopez', 'martin', 'miller', 'moore', 'morales', 'nakamura',
  'nguyen', 'oliver', 'parker', 'patel', 'perez', 'powell', 'reed', 'reyes',
  'rivera', 'rossi', 'ross', 'scott', 'shah', 'silva', 'singh', 'smith',
  'sullivan', 'suzuki', 'tanaka', 'taylor', 'torres', 'turner', 'walker',
  'watson', 'white', 'williams', 'wilson', 'wright', 'yamamoto', 'young',
]
const SEPARATORS = ['.', '_', ''] as const

function pick<T>(xs: readonly T[]): T {
  return xs[Math.floor(Math.random() * xs.length)] as T
}

/**
 * Generates a plausible human-looking mailbox local-part such as
 * `maya.patel4821`, `leo_ross57392`, or `claire.moore9034`.
 *
 * A 4-5 digit numeric suffix is always appended so the local-part is
 * effectively collision-free against other users of the same public mail
 * provider. Derived-password auth fails if a different user already holds
 * the address, so entropy matters.
 */
export function randomPersonLocalPart(): string {
  const first = pick(FIRST_NAMES)
  const last = pick(LAST_NAMES)
  const sep = pick(SEPARATORS)
  const n = Math.floor(Math.random() * 99000) + 1000 // 1000-99999
  return `${first}${sep}${last}${n}`
}
