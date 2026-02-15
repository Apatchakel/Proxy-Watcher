import * as net from "net";
import * as http from "http";
import { SocksClient } from "socks";

const CHECK_TIMEOUT = 10000;
const MAX_LATENCY = 150;

interface CheckResult {
  isAlive: boolean;
  latency: number | null;
}

async function checkHttpProxy(
  ip: string,
  port: number
): Promise<CheckResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    const req = http.request(
      {
        host: ip,
        port,
        path: "http://httpbin.org/ip",
        method: "GET",
        timeout: CHECK_TIMEOUT,
        headers: {
          Host: "httpbin.org",
        },
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          const latency = Date.now() - start;
          if (latency > MAX_LATENCY) {
            resolve({ isAlive: false, latency });
          } else {
            resolve({ isAlive: res.statusCode === 200, latency });
          }
        });
      }
    );

    req.on("error", () => resolve({ isAlive: false, latency: null }));
    req.on("timeout", () => {
      req.destroy();
      resolve({ isAlive: false, latency: null });
    });
    req.end();
  });
}

async function checkSocksProxy(
  ip: string,
  port: number,
  type: 4 | 5
): Promise<CheckResult> {
  const start = Date.now();
  try {
    const info = await SocksClient.createConnection({
      proxy: { host: ip, port, type },
      command: "connect",
      destination: { host: "httpbin.org", port: 80 },
      timeout: CHECK_TIMEOUT,
    });

    const latency = Date.now() - start;
    info.socket.destroy();

    if (latency > MAX_LATENCY) {
      return { isAlive: false, latency };
    }
    return { isAlive: true, latency };
  } catch {
    return { isAlive: false, latency: null };
  }
}

async function checkMtprotoProxy(
  ip: string,
  port: number
): Promise<CheckResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    const socket = net.createConnection({ host: ip, port, timeout: CHECK_TIMEOUT }, () => {
      const latency = Date.now() - start;
      socket.destroy();
      if (latency > MAX_LATENCY) {
        resolve({ isAlive: false, latency });
      } else {
        resolve({ isAlive: true, latency });
      }
    });
    socket.on("error", () => resolve({ isAlive: false, latency: null }));
    socket.on("timeout", () => {
      socket.destroy();
      resolve({ isAlive: false, latency: null });
    });
  });
}

export async function checkProxy(
  ip: string,
  port: number,
  type: string
): Promise<CheckResult> {
  switch (type) {
    case "http":
    case "https":
      return checkHttpProxy(ip, port);
    case "socks4":
      return checkSocksProxy(ip, port, 4);
    case "socks5":
      return checkSocksProxy(ip, port, 5);
    case "mtproto":
      return checkMtprotoProxy(ip, port);
    default:
      return { isAlive: false, latency: null };
  }
}

export async function lookupCountry(
  ip: string
): Promise<{ country: string; countryCode: string } | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`http://ip-api.com/json/${ip}?fields=country,countryCode`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.country && data.countryCode) {
      return { country: data.country, countryCode: data.countryCode };
    }
    return null;
  } catch {
    return null;
  }
}

export function generateMtprotoSecret(): string {
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return "dd" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
