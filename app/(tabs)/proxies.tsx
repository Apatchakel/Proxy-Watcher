import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  Pressable,
  RefreshControl,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";

interface Proxy {
  id: string;
  ip: string;
  port: number;
  type: string;
  country: string | null;
  countryCode: string | null;
  anonymity: string | null;
  latency: number | null;
  lastChecked: string | null;
  isAlive: boolean | null;
  secret: string | null;
}

const TYPE_COLORS: Record<string, string> = {
  http: Colors.light.http,
  https: Colors.light.https,
  socks4: Colors.light.socks4,
  socks5: Colors.light.socks5,
  mtproto: Colors.light.mtproto,
};

const FILTERS = ["all", "socks5", "mtproto", "http", "https", "socks4"] as const;

function getLatencyColor(latency: number | null): string {
  if (!latency) return Colors.light.dead;
  if (latency < 50) return Colors.light.latencyGood;
  if (latency < 100) return Colors.light.latencyMedium;
  return Colors.light.latencyBad;
}

function getCountryFlag(countryCode: string | null): string {
  if (!countryCode) return "";
  const codePoints = countryCode
    .toUpperCase()
    .split("")
    .map((c) => 127397 + c.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

function ProxyItem({ proxy }: { proxy: Proxy }) {
  const color = TYPE_COLORS[proxy.type] || Colors.light.tint;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.proxyItem,
        pressed && styles.proxyItemPressed,
      ]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        router.push({ pathname: "/proxy/[id]", params: { id: proxy.id } });
      }}
    >
      <View style={styles.proxyLeft}>
        <View style={styles.proxyTopRow}>
          <View style={[styles.typeBadge, { backgroundColor: color + "20" }]}>
            <Text style={[styles.typeBadgeText, { color }]}>
              {proxy.type.toUpperCase()}
            </Text>
          </View>
          <View
            style={[
              styles.aliveDot,
              { backgroundColor: proxy.isAlive ? Colors.light.alive : Colors.light.dead },
            ]}
          />
        </View>
        <Text style={styles.proxyAddress}>
          {proxy.ip}:{proxy.port}
        </Text>
        <View style={styles.proxyMeta}>
          {proxy.countryCode ? (
            <Text style={styles.proxyCountry}>
              {getCountryFlag(proxy.countryCode)} {proxy.country || proxy.countryCode}
            </Text>
          ) : (
            <Text style={styles.proxyCountry}>Unknown</Text>
          )}
        </View>
      </View>
      <View style={styles.proxyRight}>
        {proxy.latency !== null ? (
          <View style={styles.pingBadge}>
            <View style={styles.pingBarTrack}>
              <View
                style={[
                  styles.pingBarFill,
                  {
                    width: `${Math.max(10, 100 - (proxy.latency / 150) * 100)}%`,
                    backgroundColor: getLatencyColor(proxy.latency),
                  },
                ]}
              />
            </View>
            <Text style={[styles.latencyText, { color: getLatencyColor(proxy.latency) }]}>
              {Math.round(proxy.latency)}ms
            </Text>
          </View>
        ) : (
          <View style={styles.pingBadge}>
            <Text style={styles.noLatency}>--</Text>
          </View>
        )}
        <Ionicons name="chevron-forward" size={16} color={Colors.light.tabIconDefault} />
      </View>
    </Pressable>
  );
}

export default function ProxiesScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const queryParams = new URLSearchParams();
  if (typeFilter !== "all") queryParams.set("type", typeFilter);
  queryParams.set("alive", "true");
  queryParams.set("sort", "latency");
  queryParams.set("limit", "500");

  const queryStr = queryParams.toString();

  const { data: proxies, isLoading, refetch } = useQuery<Proxy[]>({
    queryKey: [`/api/proxies?${queryStr}`],
    refetchInterval: 60000,
  });

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const renderItem = useCallback(
    ({ item }: { item: Proxy }) => <ProxyItem proxy={item} />,
    []
  );

  return (
    <View style={styles.container}>
      <View style={[styles.headerArea, { paddingTop: insets.top + 16 + webTopInset }]}>
        <Text style={styles.title}>Proxies</Text>
        <Text style={styles.subtitle}>
          {proxies?.length ?? 0} results
        </Text>
      </View>

      <View style={styles.filtersContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={FILTERS}
          keyExtractor={(item) => item}
          contentContainerStyle={styles.filtersList}
          renderItem={({ item }) => (
            <Pressable
              style={[
                styles.filterChip,
                typeFilter === item && styles.filterChipActive,
              ]}
              onPress={() => {
                Haptics.selectionAsync();
                setTypeFilter(item);
              }}
            >
              <Text
                style={[
                  styles.filterChipText,
                  typeFilter === item && styles.filterChipTextActive,
                ]}
              >
                {item === "all" ? "All Types" : item.toUpperCase()}
              </Text>
            </Pressable>
          )}
        />
        <View style={styles.aliveIndicator}>
          <View style={[styles.aliveDotSmall, { backgroundColor: Colors.light.alive }]} />
          <Text style={styles.aliveLabel}>Live only</Text>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.light.tint} />
        </View>
      ) : (
        <FlatList
          data={proxies}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: Platform.OS === "web" ? 34 + 84 : 100,
          }}
          scrollEnabled={!!(proxies && proxies.length > 0)}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.light.tint} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="search-outline" size={48} color={Colors.light.tabIconDefault} />
              <Text style={styles.emptyText}>No proxies found</Text>
              <Text style={styles.emptySubtext}>
                Try changing filters or run a parse from the Dashboard
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  headerArea: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  title: {
    fontSize: 28,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.light.text,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.textSecondary,
    marginTop: 2,
  },
  filtersContainer: {
    paddingBottom: 8,
    gap: 6,
  },
  filtersList: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  filterChipActive: {
    backgroundColor: Colors.light.tint + "20",
    borderColor: Colors.light.tint + "40",
  },
  filterChipText: {
    fontSize: 11,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.light.textSecondary,
  },
  filterChipTextActive: {
    color: Colors.light.tint,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  proxyItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  proxyItemPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.98 }],
  },
  proxyLeft: {
    flex: 1,
    gap: 4,
  },
  proxyTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typeBadgeText: {
    fontSize: 10,
    fontFamily: "SpaceMono_700Bold",
  },
  aliveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  proxyAddress: {
    fontSize: 14,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.text,
    marginTop: 2,
  },
  proxyMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  proxyCountry: {
    fontSize: 12,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.textSecondary,
  },
  proxyRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  pingBadge: {
    alignItems: "flex-end",
    gap: 4,
    minWidth: 64,
  },
  pingBarTrack: {
    width: 56,
    height: 5,
    borderRadius: 3,
    backgroundColor: Colors.light.cardBorder,
    overflow: "hidden",
  },
  pingBarFill: {
    height: "100%",
    borderRadius: 3,
  },
  latencyText: {
    fontSize: 11,
    fontFamily: "SpaceMono_700Bold",
  },
  noLatency: {
    fontSize: 11,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.tabIconDefault,
  },
  aliveIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  aliveDotSmall: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  aliveLabel: {
    fontSize: 11,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.success,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    gap: 12,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.light.text,
  },
  emptySubtext: {
    fontSize: 13,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.textSecondary,
    textAlign: "center",
    paddingHorizontal: 40,
  },
});
