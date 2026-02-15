import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  integer,
  boolean,
  timestamp,
  real,
  index,
} from "drizzle-orm/pg-core";
import { z } from "zod";

export const proxies = pgTable(
  "proxies",
  {
    id: varchar("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    ip: text("ip").notNull(),
    port: integer("port").notNull(),
    type: text("type").notNull(),
    country: text("country"),
    countryCode: text("country_code"),
    anonymity: text("anonymity"),
    latency: real("latency"),
    lastChecked: timestamp("last_checked"),
    isAlive: boolean("is_alive").default(false),
    secret: text("secret"),
  },
  (table) => [
    index("idx_proxies_type").on(table.type),
    index("idx_proxies_is_alive").on(table.isAlive),
    index("idx_proxies_ip_port").on(table.ip, table.port),
  ]
);

export type Proxy = typeof proxies.$inferSelect;
export type InsertProxy = typeof proxies.$inferInsert;

export const proxyTypeEnum = z.enum([
  "http",
  "https",
  "socks4",
  "socks5",
  "mtproto",
]);
export type ProxyType = z.infer<typeof proxyTypeEnum>;
