import type { Express } from "express";
import { createServer, type Server } from "node:http";
import {
  getAllProxies,
  getProxyById,
  getProxyStats,
  getTopCountries,
} from "./storage";
import { runParsing, runChecking, getWorkerStatus, startBackgroundTasks } from "./worker";

export async function registerRoutes(app: Express): Promise<Server> {
  app.get("/api/proxies", async (req, res) => {
    try {
      const { type, alive, country, sort, limit, offset } = req.query;
      const proxies = await getAllProxies({
        type: type as string | undefined,
        isAlive: alive === "true" ? true : alive === "false" ? false : undefined,
        country: country as string | undefined,
        sortBy: sort as string | undefined,
        limit: limit ? parseInt(limit as string, 10) : 100,
        offset: offset ? parseInt(offset as string, 10) : 0,
      });
      res.json(proxies);
    } catch (err) {
      console.error("[API] Error fetching proxies:", err);
      res.status(500).json({ error: "Failed to fetch proxies" });
    }
  });

  app.get("/api/proxies/stats", async (_req, res) => {
    try {
      const stats = await getProxyStats();
      const workerStatus = getWorkerStatus();
      res.json({ ...stats, ...workerStatus });
    } catch (err) {
      console.error("[API] Error fetching stats:", err);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  app.get("/api/proxies/countries", async (_req, res) => {
    try {
      const countries = await getTopCountries();
      res.json(countries);
    } catch (err) {
      console.error("[API] Error fetching countries:", err);
      res.status(500).json({ error: "Failed to fetch countries" });
    }
  });

  app.get("/api/proxies/:id", async (req, res) => {
    try {
      const proxy = await getProxyById(req.params.id);
      if (!proxy) return res.status(404).json({ error: "Proxy not found" });
      res.json(proxy);
    } catch (err) {
      console.error("[API] Error fetching proxy:", err);
      res.status(500).json({ error: "Failed to fetch proxy" });
    }
  });

  app.post("/api/parse", async (_req, res) => {
    try {
      const count = await runParsing();
      res.json({ success: true, count });
    } catch (err) {
      console.error("[API] Error parsing:", err);
      res.status(500).json({ error: "Failed to parse proxies" });
    }
  });

  app.post("/api/check", async (_req, res) => {
    try {
      const result = await runChecking();
      res.json({ success: true, ...result });
    } catch (err) {
      console.error("[API] Error checking:", err);
      res.status(500).json({ error: "Failed to check proxies" });
    }
  });

  app.get("/api/worker/status", (_req, res) => {
    res.json(getWorkerStatus());
  });

  startBackgroundTasks();

  const httpServer = createServer(app);
  return httpServer;
}
