import type { TokenSnapshot } from './gecko'

export type AlertRuleId =
  | 'authority-change'
  | 'dev-dump'
  | 'holder-concentration'
  | 'holder-collapse'
  | 'liquidity-drain'
  | 'price-break'
  | 'price-spike'

export type AlertSeverity = 'info' | 'warn' | 'critical'

export interface ArgusAlert {
  id: string
  address: string
  symbol?: string
  rule: AlertRuleId
  severity: AlertSeverity
  title: string
  message: string
  previous?: number | string | null
  current?: number | string | null
  createdAt: string
}

/** Mirrors the app's alert engine so edge and device agree. Keep the two in sync. */
export const THRESHOLDS = {
  concentrationRisePoints: 8,
  devDropPoints: 1,
  holderCollapsePct: -20,
  liquidityDrainPct: -30,
  priceBreakPct: -35,
  priceSpikePct: 200,
}

function pct(prev: number, next: number) {
  return prev === 0 ? undefined : ((next - prev) / prev) * 100
}

function round(value: number, digits = 2) {
  const f = 10 ** digits
  return Math.round(value * f) / f
}

export function diffSnapshots(previous: TokenSnapshot | undefined, next: TokenSnapshot): ArgusAlert[] {
  if (!previous) {
    return []
  }
  const alerts: ArgusAlert[] = []
  const base = { address: next.address, createdAt: next.fetchedAt, symbol: next.symbol ?? previous.symbol }
  const id = (rule: AlertRuleId) => `${next.address}:${rule}:${next.fetchedAt}`

  if ((previous.mintAuthority ?? null) !== (next.mintAuthority ?? null) || (previous.freezeAuthority ?? null) !== (next.freezeAuthority ?? null)) {
    alerts.push({ ...base, current: `mint ${next.mintAuthority ?? 'revoked'} · freeze ${next.freezeAuthority ?? 'revoked'}`, id: id('authority-change'), message: 'Mint or freeze authority changed since the last check.', previous: `mint ${previous.mintAuthority ?? 'revoked'} · freeze ${previous.freezeAuthority ?? 'revoked'}`, rule: 'authority-change', severity: 'critical', title: 'Authority changed' })
  }

  const pd = previous.developerHoldingPercentage
  const nd = next.developerHoldingPercentage
  if (pd !== undefined && nd !== undefined && pd - nd >= THRESHOLDS.devDropPoints) {
    alerts.push({ ...base, current: nd, id: id('dev-dump'), message: 'The developer wallet reduced its holding.', previous: pd, rule: 'dev-dump', severity: 'critical', title: 'Developer sold' })
  }

  const pt = previous.top10HoldersPercentage
  const nt = next.top10HoldersPercentage
  if (pt !== undefined && nt !== undefined && nt - pt >= THRESHOLDS.concentrationRisePoints) {
    alerts.push({ ...base, current: round(nt), id: id('holder-concentration'), message: `Top-10 share rose ${round(nt - pt)} points.`, previous: round(pt), rule: 'holder-concentration', severity: 'warn', title: 'Concentration up' })
  }

  const ph = previous.holders
  const nh = next.holders
  if (ph !== undefined && nh !== undefined && ph > 0) {
    const change = pct(ph, nh)
    if (change !== undefined && change <= THRESHOLDS.holderCollapsePct) {
      alerts.push({ ...base, current: nh, id: id('holder-collapse'), message: `Holder count fell ${round(Math.abs(change))}%.`, previous: ph, rule: 'holder-collapse', severity: 'warn', title: 'Holders leaving' })
    }
  }

  const pl = previous.liquidityUsd
  const nl = next.liquidityUsd
  if (pl !== undefined && pl > 0) {
    if (nl === undefined || nl === 0) {
      alerts.push({ ...base, current: nl ?? 0, id: id('liquidity-drain'), message: 'Top pool no longer reports liquidity. Possible pull.', previous: pl, rule: 'liquidity-drain', severity: 'critical', title: 'Liquidity gone' })
    } else {
      const change = pct(pl, nl)
      if (change !== undefined && change <= THRESHOLDS.liquidityDrainPct) {
        alerts.push({ ...base, current: round(nl), id: id('liquidity-drain'), message: `Top-pool liquidity fell ${round(Math.abs(change))}%.`, previous: round(pl), rule: 'liquidity-drain', severity: 'critical', title: 'Liquidity draining' })
      }
    }
  }

  const pc = previous.change24h
  const nc = next.change24h
  if (pc !== undefined && nc !== undefined) {
    if (pc > THRESHOLDS.priceBreakPct && nc <= THRESHOLDS.priceBreakPct) {
      alerts.push({ ...base, current: round(nc), id: id('price-break'), message: `24h change crossed below ${THRESHOLDS.priceBreakPct}%.`, previous: round(pc), rule: 'price-break', severity: 'warn', title: 'Sharp drop' })
    } else if (pc < THRESHOLDS.priceSpikePct && nc >= THRESHOLDS.priceSpikePct) {
      alerts.push({ ...base, current: round(nc), id: id('price-spike'), message: `24h change crossed above ${THRESHOLDS.priceSpikePct}%.`, previous: round(pc), rule: 'price-spike', severity: 'info', title: 'Sharp spike' })
    }
  }

  return alerts
}
