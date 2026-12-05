import type { IncomingMessage, ServerResponse } from 'node:http'

import { ensureReady, handleRequest } from './index'

/**
 * Vercel entry. Bundled by esbuild into a single self-contained api/handler.js.
 * vercel.json rewrites every request here with the original path in `__p`.
 */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const parsed = new URL(req.url ?? '/', 'http://localhost')
  const originalPath = parsed.searchParams.get('__p')

  if (originalPath) {
    parsed.searchParams.delete('__p')
    const qs = parsed.searchParams.toString()
    const path = originalPath.startsWith('/') ? originalPath : `/${originalPath}`
    req.url = `${path}${qs ? `?${qs}` : ''}`
  }

  await ensureReady()

  try {
    await handleRequest(req, res)
  } catch (error) {
    console.error(error)
    if (!res.headersSent) {
      res.writeHead(500, { 'access-control-allow-origin': '*', 'content-type': 'application/json' })
    }
    res.end(JSON.stringify({ error: 'request failed' }))
  }
}
