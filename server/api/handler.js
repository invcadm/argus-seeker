// src/index.ts
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, join } from "node:path";

// src/alerts.ts
var THRESHOLDS = {
  concentrationRisePoints: 8,
  devDropPoints: 1,
  holderCollapsePct: -20,
  liquidityDrainPct: -30,
  priceBreakPct: -35,
  priceSpikePct: 200
};
function pct(prev, next) {
  return prev === 0 ? void 0 : (next - prev) / prev * 100;
}
function round(value, digits = 2) {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}
function diffSnapshots(previous, next) {
  if (!previous) {
    return [];
  }
  const alerts = [];
  const base = { address: next.address, createdAt: next.fetchedAt, symbol: next.symbol ?? previous.symbol };
  const id = (rule) => `${next.address}:${rule}:${next.fetchedAt}`;
  if ((previous.mintAuthority ?? null) !== (next.mintAuthority ?? null) || (previous.freezeAuthority ?? null) !== (next.freezeAuthority ?? null)) {
    alerts.push({ ...base, current: `mint ${next.mintAuthority ?? "revoked"} \xB7 freeze ${next.freezeAuthority ?? "revoked"}`, id: id("authority-change"), message: "Mint or freeze authority changed since the last check.", previous: `mint ${previous.mintAuthority ?? "revoked"} \xB7 freeze ${previous.freezeAuthority ?? "revoked"}`, rule: "authority-change", severity: "critical", title: "Authority changed" });
  }
  const pd = previous.developerHoldingPercentage;
  const nd = next.developerHoldingPercentage;
  if (pd !== void 0 && nd !== void 0 && pd - nd >= THRESHOLDS.devDropPoints) {
    alerts.push({ ...base, current: nd, id: id("dev-dump"), message: "The developer wallet reduced its holding.", previous: pd, rule: "dev-dump", severity: "critical", title: "Developer sold" });
  }
  const pt = previous.top10HoldersPercentage;
  const nt = next.top10HoldersPercentage;
  if (pt !== void 0 && nt !== void 0 && nt - pt >= THRESHOLDS.concentrationRisePoints) {
    alerts.push({ ...base, current: round(nt), id: id("holder-concentration"), message: `Top-10 share rose ${round(nt - pt)} points.`, previous: round(pt), rule: "holder-concentration", severity: "warn", title: "Concentration up" });
  }
  const ph = previous.holders;
  const nh = next.holders;
  if (ph !== void 0 && nh !== void 0 && ph > 0) {
    const change = pct(ph, nh);
    if (change !== void 0 && change <= THRESHOLDS.holderCollapsePct) {
      alerts.push({ ...base, current: nh, id: id("holder-collapse"), message: `Holder count fell ${round(Math.abs(change))}%.`, previous: ph, rule: "holder-collapse", severity: "warn", title: "Holders leaving" });
    }
  }
  const pl = previous.liquidityUsd;
  const nl = next.liquidityUsd;
  if (pl !== void 0 && pl > 0) {
    if (nl === void 0 || nl === 0) {
      alerts.push({ ...base, current: nl ?? 0, id: id("liquidity-drain"), message: "Top pool no longer reports liquidity. Possible pull.", previous: pl, rule: "liquidity-drain", severity: "critical", title: "Liquidity gone" });
    } else {
      const change = pct(pl, nl);
      if (change !== void 0 && change <= THRESHOLDS.liquidityDrainPct) {
        alerts.push({ ...base, current: round(nl), id: id("liquidity-drain"), message: `Top-pool liquidity fell ${round(Math.abs(change))}%.`, previous: round(pl), rule: "liquidity-drain", severity: "critical", title: "Liquidity draining" });
      }
    }
  }
  const pc = previous.change24h;
  const nc = next.change24h;
  if (pc !== void 0 && nc !== void 0) {
    if (pc > THRESHOLDS.priceBreakPct && nc <= THRESHOLDS.priceBreakPct) {
      alerts.push({ ...base, current: round(nc), id: id("price-break"), message: `24h change crossed below ${THRESHOLDS.priceBreakPct}%.`, previous: round(pc), rule: "price-break", severity: "warn", title: "Sharp drop" });
    } else if (pc < THRESHOLDS.priceSpikePct && nc >= THRESHOLDS.priceSpikePct) {
      alerts.push({ ...base, current: round(nc), id: id("price-spike"), message: `24h change crossed above ${THRESHOLDS.priceSpikePct}%.`, previous: round(pc), rule: "price-spike", severity: "info", title: "Sharp spike" });
    }
  }
  return alerts;
}

// src/gecko.ts
var BASE = "https://pro-api.coingecko.com/api/v3";
var NETWORK = "solana";
function num(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : void 0;
  }
  return void 0;
}
async function fetchSnapshot(env2, address) {
  const base = (env2.COINGECKO_BASE ?? BASE).replace(/\/+$/, "");
  const headers = { accept: "application/json", "x-cg-pro-api-key": env2.COINGECKO_API_KEY };
  const get = async (path) => {
    const response = await fetch(`${base}${path}`, { headers });
    if (!response.ok) {
      throw new Error(`CoinGecko ${response.status} for ${path}`);
    }
    return await response.json();
  };
  const [info, market, price, holders] = await Promise.all([
    get(`/onchain/networks/${NETWORK}/tokens/${address}/info`).catch(() => null),
    get(`/onchain/networks/${NETWORK}/tokens/${address}?include=top_pools`).catch(() => null),
    get(`/onchain/simple/networks/${NETWORK}/token_price/${address}`).catch(() => null),
    get(`/onchain/networks/${NETWORK}/tokens/${address}/top_holders`).catch(() => null)
  ]);
  const attrs = info?.data?.attributes ?? {};
  const marketAttrs = market?.data?.attributes ?? {};
  const pools = (market?.included ?? []).filter((item) => item?.type === "pool");
  const topPool = pools.reduce(
    (best, pool) => {
      const reserve = num(pool?.attributes?.reserve_in_usd);
      return reserve !== void 0 && (!best || reserve > (num(best?.attributes?.reserve_in_usd) ?? 0)) ? pool : best;
    },
    null
  );
  const holderList = holders?.data?.attributes?.holders ?? [];
  const top10 = num(holders?.data?.attributes?.top_10_holders_percentage) ?? (holderList.length ? holderList.slice(0, 10).reduce((sum, h) => sum + (num(h?.percentage) ?? 0), 0) || void 0 : void 0);
  return {
    address,
    change24h: num(marketAttrs?.price_change_percentage?.h24),
    developerHoldingPercentage: num(attrs?.developer_holding_percentage),
    fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
    freezeAuthority: attrs?.freeze_authority ?? null,
    gtScore: num(attrs?.gt_score),
    gtVerified: attrs?.gt_verified,
    holders: num(attrs?.holders),
    liquidityUsd: num(marketAttrs?.total_reserve_in_usd) ?? num(topPool?.attributes?.reserve_in_usd),
    mintAuthority: attrs?.mint_authority ?? null,
    name: attrs?.name,
    priceUsd: num(price?.data?.attributes?.token_prices?.[address]) ?? num(marketAttrs?.price_usd),
    symbol: attrs?.symbol,
    top10HoldersPercentage: top10
  };
}

// src/index.ts
var EMPTY = { alerts: [], snapshots: {}, subscribers: [], watched: [] };
var MAX_ALERTS = 200;
var COINGECKO_BASE = "https://pro-api.coingecko.com/api/v3";
function env() {
  return {
    COINGECKO_API_KEY: process.env.COINGECKO_API_KEY ?? "",
    COINGECKO_BASE: process.env.COINGECKO_BASE,
    DATA_DIR: process.env.DATA_DIR ?? (process.env.VERCEL ? "/tmp/argus" : "./data"),
    FCM_SERVER_KEY: process.env.FCM_SERVER_KEY,
    POLL_INTERVAL_MS: Number(process.env.POLL_INTERVAL_MS ?? 5 * 60 * 1e3),
    PORT: Number(process.env.PORT ?? 8080)
  };
}
var state = { ...EMPTY };
var stateFile = "";
async function loadState() {
  const config = env();
  stateFile = join(config.DATA_DIR, "state.json");
  try {
    const parsed = JSON.parse(await readFile(stateFile, "utf8"));
    state = {
      alerts: parsed.alerts ?? [],
      snapshots: parsed.snapshots ?? {},
      subscribers: parsed.subscribers ?? [],
      watched: parsed.watched ?? []
    };
  } catch {
    state = { ...EMPTY };
  }
}
async function saveState() {
  if (!stateFile) {
    return;
  }
  try {
    await mkdir(dirname(stateFile), { recursive: true });
    const tmp = `${stateFile}.tmp`;
    await writeFile(tmp, JSON.stringify(state));
    await rename(tmp, stateFile);
  } catch (error) {
    console.error("could not persist state", error);
  }
}
function cors() {
  return {
    "access-control-allow-headers": "content-type",
    "access-control-allow-methods": "GET,POST,DELETE,OPTIONS",
    "access-control-allow-origin": "*"
  };
}
function json(res, body, status = 200) {
  res.writeHead(status, { "content-type": "application/json", ...cors() });
  res.end(JSON.stringify(body));
}
async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}
async function readJson(req) {
  const body = await readBody(req);
  if (body.length === 0) {
    return null;
  }
  try {
    return JSON.parse(body.toString("utf8"));
  } catch {
    return null;
  }
}
async function proxy(req, res, url) {
  const config = env();
  const base = (config.COINGECKO_BASE ?? COINGECKO_BASE).replace(/\/+$/, "");
  const method = req.method ?? "GET";
  const headers = {
    accept: "application/json",
    "x-cg-pro-api-key": config.COINGECKO_API_KEY
  };
  if (req.headers["content-type"]) {
    headers["content-type"] = String(req.headers["content-type"]);
  }
  const body = method === "GET" || method === "HEAD" ? void 0 : await readBody(req);
  const upstream = await fetch(`${base}${url.pathname}${url.search}`, {
    body: body ? body : void 0,
    headers,
    method
  });
  const text = await upstream.text();
  res.writeHead(upstream.status, {
    "content-type": upstream.headers.get("content-type") ?? "application/json",
    ...cors()
  });
  res.end(text);
}
async function handleControl(req, res, url) {
  const route = url.pathname.replace(/^\/argus/, "") || "/";
  if (route === "/health") {
    return json(res, { ok: true, pollMs: env().POLL_INTERVAL_MS, watched: state.watched.length });
  }
  if (route === "/watch" && req.method === "GET") {
    return json(res, { watched: state.watched });
  }
  if (route === "/watch" && req.method === "POST") {
    const body = await readJson(req);
    const address = typeof body?.address === "string" ? body.address.trim() : "";
    if (!address) {
      return json(res, { error: "address required" }, 400);
    }
    if (!state.watched.includes(address)) {
      state.watched = [address, ...state.watched].slice(0, 100);
      await saveState();
    }
    return json(res, { watched: state.watched });
  }
  if (route.startsWith("/watch/") && req.method === "DELETE") {
    const address = decodeURIComponent(route.slice("/watch/".length));
    state.watched = state.watched.filter((item) => item !== address);
    delete state.snapshots[address];
    state.alerts = state.alerts.filter((alert) => alert.address !== address);
    await saveState();
    return json(res, { watched: state.watched });
  }
  if (route === "/alerts" && req.method === "GET") {
    return json(res, { alerts: state.alerts });
  }
  if (route === "/vigil") {
    await runVigil();
    return json(res, { alerts: state.alerts.length, watched: state.watched.length });
  }
  if (route === "/subscribe" && req.method === "POST") {
    const body = await readJson(req);
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    if (token && !state.subscribers.includes(token)) {
      state.subscribers = [token, ...state.subscribers].slice(0, 500);
      await saveState();
    }
    return json(res, { subscribers: state.subscribers.length });
  }
  return json(res, { error: "not found" }, 404);
}
var vigilRunning = false;
async function runVigil() {
  if (vigilRunning || state.watched.length === 0) {
    return;
  }
  vigilRunning = true;
  try {
    const config = env();
    const fresh = [];
    for (const address of state.watched) {
      try {
        const snapshot = await fetchSnapshot(config, address);
        fresh.push(...diffSnapshots(state.snapshots[address], snapshot));
        state.snapshots[address] = snapshot;
      } catch (error) {
        console.error(`vigil failed for ${address}`, error);
      }
    }
    if (fresh.length > 0) {
      state.alerts = [...fresh, ...state.alerts].slice(0, MAX_ALERTS);
      await sendPush(fresh);
    }
    await saveState();
  } finally {
    vigilRunning = false;
  }
}
async function sendPush(alerts) {
  const config = env();
  if (!config.FCM_SERVER_KEY || state.subscribers.length === 0) {
    return;
  }
  const top = alerts[0];
  await Promise.all(
    state.subscribers.map(
      (token) => fetch("https://fcm.googleapis.com/fcm/send", {
        body: JSON.stringify({
          data: { address: top.address, count: alerts.length },
          notification: { body: top.message, title: `${top.symbol ?? "Token"} \xB7 ${top.title}` },
          to: token
        }),
        headers: { authorization: `key=${config.FCM_SERVER_KEY}`, "content-type": "application/json" },
        method: "POST"
      }).catch((error) => console.error("push failed", error))
    )
  );
}
var ready = null;
function ensureReady() {
  if (!ready) {
    ready = loadState();
  }
  return ready;
}
async function handleRequest(req, res) {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  if (req.method === "OPTIONS") {
    res.writeHead(204, cors());
    res.end();
    return;
  }
  if (url.pathname.startsWith("/argus")) {
    await handleControl(req, res, url);
    return;
  }
  await proxy(req, res, url);
}
async function main() {
  await ensureReady();
  const config = env();
  if (!config.COINGECKO_API_KEY) {
    console.warn("COINGECKO_API_KEY is not set \u2014 proxy and vigil will fail until it is.");
  }
  const server = createServer((req, res) => {
    handleRequest(req, res).catch((error) => {
      console.error(error);
      json(res, { error: "request failed" }, 500);
    });
  });
  server.listen(config.PORT, "0.0.0.0", () => {
    console.log(`Argus server listening on :${config.PORT} (poll ${config.POLL_INTERVAL_MS}ms)`);
  });
  setInterval(() => {
    void runVigil();
  }, config.POLL_INTERVAL_MS);
}
if (!process.env.VERCEL) {
  void main();
}

// src/vercel-entry.ts
async function handler(req, res) {
  const parsed = new URL(req.url ?? "/", "http://localhost");
  const originalPath = parsed.searchParams.get("__p");
  if (originalPath) {
    parsed.searchParams.delete("__p");
    const qs = parsed.searchParams.toString();
    const path = originalPath.startsWith("/") ? originalPath : `/${originalPath}`;
    req.url = `${path}${qs ? `?${qs}` : ""}`;
  }
  await ensureReady();
  try {
    await handleRequest(req, res);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) {
      res.writeHead(500, { "access-control-allow-origin": "*", "content-type": "application/json" });
    }
    res.end(JSON.stringify({ error: "request failed" }));
  }
}
export {
  handler as default
};
