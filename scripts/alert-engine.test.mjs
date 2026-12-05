import assert from 'node:assert/strict'
import { test } from 'node:test'

import { ARGUS_THRESHOLDS, diffSnapshots } from '../src/features/argus/data-access/alert-engine.ts'

const base = { address: 'Mint111', fetchedAt: '2026-12-05T00:00:00.000Z', symbol: 'TKN' }

function snap(overrides = {}) {
  return { ...base, ...overrides }
}

test('first snapshot produces no alerts', () => {
  assert.deepEqual(diffSnapshots(undefined, snap({ mintAuthority: null })), [])
})

test('authority change fires a critical alert', () => {
  const alerts = diffSnapshots(snap({ mintAuthority: null }), snap({ mintAuthority: 'Dev111', fetchedAt: '2026-12-05T00:01:00.000Z' }))
  assert.equal(alerts.length, 1)
  assert.equal(alerts[0].rule, 'authority-change')
  assert.equal(alerts[0].severity, 'critical')
})

test('developer dump fires when the dev reduces its holding', () => {
  const alerts = diffSnapshots(
    snap({ developerHoldingPercentage: 12 }),
    snap({ developerHoldingPercentage: 3, fetchedAt: '2026-12-05T00:01:00.000Z' }),
  )
  assert.equal(alerts.some((alert) => alert.rule === 'dev-dump'), true)
})

test('holder concentration rise above threshold fires', () => {
  const alerts = diffSnapshots(
    snap({ top10HoldersPercentage: 20 }),
    snap({ top10HoldersPercentage: 20 + ARGUS_THRESHOLDS.concentrationRisePoints, fetchedAt: '2026-12-05T00:01:00.000Z' }),
  )
  assert.equal(alerts.some((alert) => alert.rule === 'holder-concentration'), true)
})

test('holder collapse fires on a large drop', () => {
  const alerts = diffSnapshots(
    snap({ holders: 1000 }),
    snap({ holders: 700, fetchedAt: '2026-12-05T00:01:00.000Z' }),
  )
  assert.equal(alerts.some((alert) => alert.rule === 'holder-collapse'), true)
})

test('liquidity draining to zero is critical', () => {
  const alerts = diffSnapshots(
    snap({ liquidityUsd: 50_000 }),
    snap({ liquidityUsd: 0, fetchedAt: '2026-12-05T00:01:00.000Z' }),
  )
  const drain = alerts.find((alert) => alert.rule === 'liquidity-drain')
  assert.ok(drain)
  assert.equal(drain.severity, 'critical')
})

test('price crossing the break threshold fires once', () => {
  const alerts = diffSnapshots(
    snap({ change24h: -10 }),
    snap({ change24h: ARGUS_THRESHOLDS.priceBreakPct - 1, fetchedAt: '2026-12-05T00:01:00.000Z' }),
  )
  assert.equal(alerts.some((alert) => alert.rule === 'price-break'), true)
})

test('small moves below thresholds produce no alerts', () => {
  const alerts = diffSnapshots(
    snap({ change24h: -2, holders: 1000, liquidityUsd: 50_000, top10HoldersPercentage: 20 }),
    snap({ change24h: -3, holders: 990, liquidityUsd: 49_000, top10HoldersPercentage: 21, fetchedAt: '2026-12-05T00:01:00.000Z' }),
  )
  assert.deepEqual(alerts, [])
})

test('custom thresholds are honoured', () => {
  const paranoid = { ...ARGUS_THRESHOLDS, priceBreakPct: -20 }
  const alerts = diffSnapshots(
    snap({ change24h: -10 }),
    snap({ change24h: -25, fetchedAt: '2026-12-05T00:01:00.000Z' }),
    paranoid,
  )
  assert.equal(alerts.some((alert) => alert.rule === 'price-break'), true)
})
