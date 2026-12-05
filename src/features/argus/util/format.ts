export function formatUsd(value: number | undefined) {
  if (value === undefined) {
    return '—'
  }
  if (value === 0) {
    return '$0'
  }
  if (Math.abs(value) < 0.01) {
    return `$${value.toPrecision(3)}`
  }
  if (Math.abs(value) >= 1_000_000_000) {
    return `$${(value / 1_000_000_000).toFixed(2)}B`
  }
  if (Math.abs(value) >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(2)}M`
  }
  if (Math.abs(value) >= 1_000) {
    return `$${(value / 1_000).toFixed(1)}K`
  }
  return `$${value.toFixed(2)}`
}

export function formatPct(value: number | undefined) {
  if (value === undefined) {
    return '—'
  }
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(1)}%`
}

export function formatCount(value: number | undefined) {
  if (value === undefined) {
    return '—'
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}K`
  }
  return `${value}`
}

export function shortenAddress(value: string, length = 4) {
  return value.length > length * 2 ? `${value.slice(0, length)}…${value.slice(-length)}` : value
}

export function relativeTime(iso: string) {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) {
    return ''
  }
  const seconds = Math.round((Date.now() - then) / 1000)
  if (seconds < 60) {
    return `${Math.max(seconds, 0)}s ago`
  }
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) {
    return `${minutes}m ago`
  }
  const hours = Math.round(minutes / 60)
  if (hours < 24) {
    return `${hours}h ago`
  }
  return `${Math.round(hours / 24)}d ago`
}
