import type { ProxyType } from "@shared/schema";

interface RawProxy {
  ip: string;
  port: number;
  type: ProxyType;
}

async function fetchText(url: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timeout);
  }
}

function parseIpPort(line: string): { ip: string; port: number } | null {
  const match = line.trim().match(/^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}):(\d{1,5})$/);
  if (!match) return null;
  return { ip: match[1], port: parseInt(match[2], 10) };
}

async function fetchProxyList(url: string, type: ProxyType): Promise<RawProxy[]> {
  try {
    const text = await fetchText(url);
    const lines = text.split("\n");
    const results: RawProxy[] = [];
    for (const line of lines) {
      const parsed = parseIpPort(line);
      if (parsed) {
        results.push({ ...parsed, type });
      }
    }
    return results;
  } catch (err) {
    console.error(`[Parser] Failed to fetch ${type} from ${url}:`, err);
    return [];
  }
}

const SOURCES: { url: string; type: ProxyType }[] = [
  {
    url: "https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/http.txt",
    type: "http",
  },
  {
    url: "https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/socks4.txt",
    type: "socks4",
  },
  {
    url: "https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/socks5.txt",
    type: "socks5",
  },
  {
    url: "https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/http.txt",
    type: "http",
  },
  {
    url: "https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/socks4.txt",
    type: "socks4",
  },
  {
    url: "https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/socks5.txt",
    type: "socks5",
  },
  {
    url: "https://raw.githubusercontent.com/hookzof/socks5_list/master/proxy.txt",
    type: "socks5",
  },
];

export async function parseAllSources(): Promise<RawProxy[]> {
  console.log("[Parser] Starting proxy parsing from all sources...");
  const allResults = await Promise.allSettled(
    SOURCES.map((s) => fetchProxyList(s.url, s.type))
  );

  const proxies: RawProxy[] = [];
  const seen = new Set<string>();

  for (const result of allResults) {
    if (result.status === "fulfilled") {
      for (const proxy of result.value) {
        const key = `${proxy.ip}:${proxy.port}`;
        if (!seen.has(key)) {
          seen.add(key);
          proxies.push(proxy);
        }
      }
    }
  }

  console.log(`[Parser] Parsed ${proxies.length} unique proxies`);
  return proxies;
}
