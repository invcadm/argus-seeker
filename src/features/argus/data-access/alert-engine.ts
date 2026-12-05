import type { TokenSnapshot } from '@/features/argus/data-access/token-snapshot'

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

/** Tuned conservatively by default. Sensitivity presets overwrite these. */
export interface ArgusThresholds {
  concentrationRisePoints: number
  devDropPoints: number
  holderCollapsePct: number
  liquidityDrainPct: number
  priceBreakPct: number
  priceSpikePct: number
}

export const ARGUS_THRESHOLDS: ArgusThresholds = {
  concentrationRisePoints: 8,
  devDropPoints: 1,
  holderCollapsePct: -20,
  liquidityDrainPct: -30,
  priceBreakPct: -35,
  priceSpikePct: 200,
}

function pctChange(previous: number, next: number) {
  if (previous === 0) {
    return undefined
  }
  return ((next - previous) / previous) * 100
}

function round(value: number, digits = 2) {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

/**
 * Compare two snapshots and emit alerts for the rules that fired.
 * Pure and deterministic — the server worker runs the exact same function.
 */
export function diffSnapshots(
  previous: TokenSnapshot | undefined,
  next: TokenSnapshot,
  thresholds: ArgusThresholds = ARGUS_THRESHOLDS,
): ArgusAlert[] {
  if (!previous) {
    return []
  }

  const alerts: ArgusAlert[] = []
  const base = {
    address: next.address,
    createdAt: next.fetchedAt,
    symbol: next.symbol ?? previous.symbol,
  }
  const id = (rule: AlertRuleId) => `${next.address}:${rule}:${next.fetchedAt}`

  // 1. Authority change — the sharpest single signal of control retained/regained.
  const authorityChanged =
    (previous.mintAuthority ?? null) !== (next.mintAuthority ?? null) ||
    (previous.freezeAuthority ?? null) !== (next.freezeAuthority ?? null)
  if (authorityChanged) {
    alerts.push({
      ...base,
      current: `mint ${next.mintAuthority ?? 'revoked'} · freeze ${next.freezeAuthority ?? 'revoked'}`,
      id: id('authority-change'),
      message: 'Mint or freeze authority changed since the last check. A live authority can mint or freeze at will.',
      previous: `mint ${previous.mintAuthority ?? 'revoked'} · freeze ${previous.freezeAuthority ?? 'revoked'}`,
      rule: 'authority-change',
      severity: 'critical',
      title: 'Authority changed',
    })
  }

  // 2. Developer exit.
  const prevDev = previous.developerHoldingPercentage
  const nextDev = next.developerHoldingPercentage
  if (prevDev !== undefined && nextDev !== undefined && prevDev - nextDev >= thresholds.devDropPoints) {
    alerts.push({
      ...base,
      current: nextDev,
      id: id('dev-dump'),
      message: 'The developer wallet reduced its holding since the last check.',
      previous: prevDev,
      rule: 'dev-dump',
      severity: 'critical',
      title: 'Developer sold',
    })
  }

  // 3. Holder concentration jump.
  const prevTop10 = previous.top10HoldersPercentage
  const nextTop10 = next.top10HoldersPercentage
  if (
    prevTop10 !== undefined &&
    nextTop10 !== undefined &&
    nextTop10 - prevTop10 >= thresholds.concentrationRisePoints
  ) {
    alerts.push({
      ...base,
      current: round(nextTop10),
      id: id('holder-concentration'),
      message: `Top-10 holder share rose ${round(nextTop10 - prevTop10)} points. Supply may be consolidating.`,
      previous: round(prevTop10),
      rule: 'holder-concentration',
      severity: 'warn',
      title: 'Concentration up',
    })
  }

  // 4. Holder-count collapse.
  const prevHolders = previous.holders
  const nextHolders = next.holders
  if (prevHolders !== undefined && nextHolders !== undefined && prevHolders > 0) {
    const change = pctChange(prevHolders, nextHolders)
    if (change !== undefined && change <= thresholds.holderCollapsePct) {
      alerts.push({
        ...base,
        current: nextHolders,
        id: id('holder-collapse'),
        message: `Holder count fell ${round(Math.abs(change))}% since the last check.`,
        previous: prevHolders,
        rule: 'holder-collapse',
        severity: 'warn',
        title: 'Holders leaving',
      })
    }
  }

  // 5. Liquidity drain (our proxy for an LP pull — CoinGecko has no LP-lock field).
  const prevLiq = previous.liquidityUsd
  const nextLiq = next.liquidityUsd
  if (prevLiq !== undefined && prevLiq > 0) {
    if (nextLiq === undefined || nextLiq === 0) {
      alerts.push({
        ...base,
        current: nextLiq ?? 0,
        id: id('liquidity-drain'),
        message: 'The top pool no longer reports liquidity. Treat this as a possible pull.',
        previous: prevLiq,
        rule: 'liquidity-drain',
        severity: 'critical',
        title: 'Liquidity gone',
      })
    } else {
      const change = pctChange(prevLiq, nextLiq)
      if (change !== undefined && change <= thresholds.liquidityDrainPct) {
        alerts.push({
          ...base,
          current: round(nextLiq),
          id: id('liquidity-drain'),
          message: `Top-pool liquidity fell ${round(Math.abs(change))}%.`,
          previous: round(prevLiq),
          rule: 'liquidity-drain',
          severity: 'critical',
          title: 'Liquidity draining',
        })
      }
    }
  }

  // 6 & 7. Price break / spike across the threshold.
  const prevChange = previous.change24h
  const nextChange = next.change24h
  if (prevChange !== undefined && nextChange !== undefined) {
    if (prevChange > thresholds.priceBreakPct && nextChange <= thresholds.priceBreakPct) {
      alerts.push({
        ...base,
        current: round(nextChange),
        id: id('price-break'),
        message: `24h change crossed below ${thresholds.priceBreakPct}%.`,
        previous: round(prevChange),
        rule: 'price-break',
        severity: 'warn',
        title: 'Sharp drop',
      })
    } else if (prevChange < thresholds.priceSpikePct && nextChange >= thresholds.priceSpikePct) {
      alerts.push({
        ...base,
        current: round(nextChange),
        id: id('price-spike'),
        message: `24h change crossed above ${thresholds.priceSpikePct}%.`,
        previous: round(prevChange),
        rule: 'price-spike',
        severity: 'info',
        title: 'Sharp spike',
      })
    }
  }

  return alerts
}
