import { parseAllSources } from "./parser";
import { checkProxy, lookupCountry, generateMtprotoSecret } from "./checker";
import {
  upsertProxy,
  updateProxyCheck,
  getUncheckedProxies,
  getAliveProxies,
  deleteDeadProxies,
} from "./storage";

let isParsingRunning = false;
let isCheckingRunning = false;
let parseInterval: ReturnType<typeof setInterval> | null = null;
let checkInterval: ReturnType<typeof setInterval> | null = null;

const BATCH_SIZE = 100;
const COUNTRY_BATCH = 10;

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function runParsing(): Promise<number> {
  if (isParsingRunning) {
    console.log("[Worker] Parsing already running, skipping");
    return 0;
  }
  isParsingRunning = true;
  try {
    const rawProxies = await parseAllSources();
    let count = 0;
    for (const proxy of rawProxies) {
      try {
        await upsertProxy({
          ip: proxy.ip,
          port: proxy.port,
          type: proxy.type,
          isAlive: false,
          secret: proxy.type === "mtproto" ? generateMtprotoSecret() : null,
        });
        count++;
      } catch (err) {
        // skip duplicate errors
      }
    }
    console.log(`[Worker] Upserted ${count} proxies`);
    return count;
  } finally {
    isParsingRunning = false;
  }
}

export async function runChecking(): Promise<{ checked: number; alive: number }> {
  if (isCheckingRunning) {
    console.log("[Worker] Checking already running, skipping");
    return { checked: 0, alive: 0 };
  }
  isCheckingRunning = true;
  let totalChecked = 0;
  let totalAlive = 0;

  try {
    const unchecked = await getUncheckedProxies(BATCH_SIZE);
    const aliveOld = await getAliveProxies(BATCH_SIZE);
    const toCheck = [...unchecked, ...aliveOld];

    if (toCheck.length === 0) {
      console.log("[Worker] No proxies to check");
      return { checked: 0, alive: 0 };
    }

    console.log(`[Worker] Checking ${toCheck.length} proxies...`);

    const chunks: typeof toCheck[] = [];
    for (let i = 0; i < toCheck.length; i += 10) {
      chunks.push(toCheck.slice(i, i + 10));
    }

    for (const chunk of chunks) {
      const results = await Promise.allSettled(
        chunk.map(async (proxy) => {
          const result = await checkProxy(proxy.ip, proxy.port, proxy.type);
          let country = proxy.country;
          let countryCode = proxy.countryCode;

          if (!country && result.isAlive) {
            const geo = await lookupCountry(proxy.ip);
            if (geo) {
              country = geo.country;
              countryCode = geo.countryCode;
            }
            await sleep(200);
          }

          await updateProxyCheck(
            proxy.id,
            result.isAlive,
            result.latency,
            country,
            countryCode
          );

          totalChecked++;
          if (result.isAlive) totalAlive++;
        })
      );
    }

    console.log(`[Worker] Checked ${totalChecked}, alive: ${totalAlive}`);
    return { checked: totalChecked, alive: totalAlive };
  } finally {
    isCheckingRunning = false;
  }
}

export function startBackgroundTasks() {
  console.log("[Worker] Starting background tasks...");

  setTimeout(async () => {
    try {
      await runParsing();
      await runChecking();
    } catch (err) {
      console.error("[Worker] Initial run error:", err);
    }
  }, 5000);

  parseInterval = setInterval(async () => {
    try {
      await runParsing();
    } catch (err) {
      console.error("[Worker] Parse interval error:", err);
    }
  }, 45 * 60 * 1000);

  checkInterval = setInterval(async () => {
    try {
      await runChecking();
    } catch (err) {
      console.error("[Worker] Check interval error:", err);
    }
  }, 15 * 60 * 1000);

  setInterval(async () => {
    try {
      await deleteDeadProxies();
    } catch (err) {
      console.error("[Worker] Cleanup error:", err);
    }
  }, 60 * 60 * 1000);
}

export function getWorkerStatus() {
  return {
    isParsing: isParsingRunning,
    isChecking: isCheckingRunning,
  };
}
