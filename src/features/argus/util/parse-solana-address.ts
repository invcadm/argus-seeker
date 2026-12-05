import { address as toAddress } from '@solana/kit'

// Solana base58 alphabet (no 0, O, I, l). Addresses are 32–44 chars.
const BASE58_CANDIDATE = /[1-9A-HJ-NP-Za-km-z]{32,44}/g

/**
 * Pull a valid Solana address out of arbitrary input: a bare mint, a Solana Pay
 * URL (`solana:<addr>?amount=...`), a scanner QR payload, or a pasted link.
 * Returns the first candidate that validates, or null.
 */
export function parseSolanaAddress(input: string): string | null {
  const candidates = input.trim().match(BASE58_CANDIDATE)
  if (!candidates) {
    return null
  }
  for (const candidate of candidates) {
    try {
      toAddress(candidate)
      return candidate
    } catch {
      // Not a valid address; keep scanning the remaining candidates.
    }
  }
  return null
}
