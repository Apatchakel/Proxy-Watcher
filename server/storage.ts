import { db } from "./db";
import { proxies, type Proxy, type InsertProxy } from "@shared/schema";
import { eq, and, sql, desc, asc, count } from "drizzle-orm";

export async function upsertProxy(data: InsertProxy): Promise<void> {
  const existing = await db
    .select()
    .from(proxies)
    .where(and(eq(proxies.ip, data.ip), eq(proxies.port, data.port!)))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(proxies)
      .set({
        type: data.type,
        country: data.country ?? existing[0].country,
        countryCode: data.countryCode ?? existing[0].countryCode,
        anonymity: data.anonymity ?? existing[0].anonymity,
        latency: data.latency ?? existing[0].latency,
        lastChecked: data.lastChecked ?? existing[0].lastChecked,
        isAlive: data.isAlive ?? existing[0].isAlive,
        secret: data.secret ?? existing[0].secret,
      })
      .where(and(eq(proxies.ip, data.ip), eq(proxies.port, data.port!)));
  } else {
    await db.insert(proxies).values(data);
  }
}

export async function updateProxyCheck(
  id: string,
  isAlive: boolean,
  latency: number | null,
  country?: string | null,
  countryCode?: string | null
): Promise<void> {
  const updateData: Record<string, unknown> = {
    isAlive,
    latency,
    lastChecked: new Date(),
  };
  if (country) updateData.country = country;
  if (countryCode) updateData.countryCode = countryCode;

  await db.update(proxies).set(updateData).where(eq(proxies.id, id));
}

export async function getAllProxies(filters?: {
  type?: string;
  isAlive?: boolean;
  country?: string;
  sortBy?: string;
  limit?: number;
  offset?: number;
}): Promise<Proxy[]> {
  const conditions = [];
  if (filters?.type) conditions.push(eq(proxies.type, filters.type));
  if (filters?.isAlive !== undefined) conditions.push(eq(proxies.isAlive, filters.isAlive));
  if (filters?.country) conditions.push(eq(proxies.countryCode, filters.country));

  let query = db.select().from(proxies);

  if (conditions.length > 0) {
    query = query.where(and(...conditions)) as typeof query;
  }

  if (filters?.sortBy === "latency") {
    query = query.orderBy(
      sql`CASE WHEN ${proxies.type} IN ('socks5','mtproto') THEN 0 ELSE 1 END`,
      asc(proxies.latency)
    ) as typeof query;
  } else {
    query = query.orderBy(
      sql`CASE WHEN ${proxies.type} IN ('socks5','mtproto') THEN 0 ELSE 1 END`,
      desc(proxies.lastChecked)
    ) as typeof query;
  }

  if (filters?.limit) {
    query = query.limit(filters.limit) as typeof query;
  }
  if (filters?.offset) {
    query = query.offset(filters.offset) as typeof query;
  }

  return query;
}

export async function getProxyById(id: string): Promise<Proxy | undefined> {
  const result = await db.select().from(proxies).where(eq(proxies.id, id)).limit(1);
  return result[0];
}

export async function getProxyStats(): Promise<{
  total: number;
  alive: number;
  dead: number;
  byType: Record<string, { total: number; alive: number }>;
  avgLatency: number | null;
  countries: number;
}> {
  const [totalResult] = await db.select({ count: count() }).from(proxies);
  const [aliveResult] = await db
    .select({ count: count() })
    .from(proxies)
    .where(eq(proxies.isAlive, true));

  const typeStats = await db
    .select({
      type: proxies.type,
      total: count(),
      alive: sql<number>`count(*) filter (where ${proxies.isAlive} = true)`,
    })
    .from(proxies)
    .groupBy(proxies.type);

  const [latencyResult] = await db
    .select({
      avg: sql<number>`avg(${proxies.latency})`,
    })
    .from(proxies)
    .where(and(eq(proxies.isAlive, true), sql`${proxies.latency} is not null`));

  const [countryResult] = await db
    .select({
      count: sql<number>`count(distinct ${proxies.countryCode})`,
    })
    .from(proxies)
    .where(sql`${proxies.countryCode} is not null`);

  const byType: Record<string, { total: number; alive: number }> = {};
  for (const stat of typeStats) {
    byType[stat.type] = { total: Number(stat.total), alive: Number(stat.alive) };
  }

  return {
    total: Number(totalResult.count),
    alive: Number(aliveResult.count),
    dead: Number(totalResult.count) - Number(aliveResult.count),
    byType,
    avgLatency: latencyResult.avg ? Math.round(Number(latencyResult.avg)) : null,
    countries: Number(countryResult.count),
  };
}

export async function getUncheckedProxies(limit: number): Promise<Proxy[]> {
  return db
    .select()
    .from(proxies)
    .where(sql`${proxies.lastChecked} is null`)
    .limit(limit);
}

export async function getAliveProxies(limit: number): Promise<Proxy[]> {
  return db
    .select()
    .from(proxies)
    .where(eq(proxies.isAlive, true))
    .orderBy(asc(proxies.lastChecked))
    .limit(limit);
}

export async function deleteDeadProxies(): Promise<number> {
  const result = await db
    .delete(proxies)
    .where(
      and(
        eq(proxies.isAlive, false),
        sql`${proxies.lastChecked} is not null`,
        sql`${proxies.lastChecked} < now() - interval '24 hours'`
      )
    );
  return 0;
}

export async function getTopCountries(): Promise<{ country: string; countryCode: string; count: number }[]> {
  return db
    .select({
      country: proxies.country,
      countryCode: proxies.countryCode,
      count: count(),
    })
    .from(proxies)
    .where(and(sql`${proxies.country} is not null`, eq(proxies.isAlive, true)))
    .groupBy(proxies.country, proxies.countryCode)
    .orderBy(desc(count()))
    .limit(10) as any;
}
