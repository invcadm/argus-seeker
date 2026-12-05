import assert from 'node:assert/strict'
import { test } from 'node:test'

import { parseSolanaAddress } from '../src/features/argus/util/parse-solana-address.ts'

const MINT = 'So11111111111111111111111111111111111111112'

test('parses a bare mint', () => {
  assert.equal(parseSolanaAddress(MINT), MINT)
})

test('parses a Solana Pay URI', () => {
  assert.equal(parseSolanaAddress(`solana:${MINT}?amount=1`), MINT)
})

test('extracts a mint from a link', () => {
  assert.equal(parseSolanaAddress(`https://example.com/token/${MINT}`), MINT)
})

test('rejects input with no address', () => {
  assert.equal(parseSolanaAddress('hello world'), null)
})

test('rejects an invalid base58 address', () => {
  assert.equal(parseSolanaAddress('0OIl'.repeat(10)), null)
})
