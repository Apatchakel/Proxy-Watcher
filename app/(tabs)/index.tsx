import React from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  RefreshControl,
  Platform,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/query-client";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";

interface Stats {
  total: number;
  alive: number;
  dead: number;
  byType: Record<string, { total: number; alive: number }>;
  avgLatency: number | null;
  countries: number;
  isParsing: boolean;
  isChecking: boolean;
}

const TYPE_COLORS: Record<string, string> = {
  http: Colors.light.http,
  https: Colors.light.https,
  socks4: Colors.light.socks4,
  socks5: Colors.light.socks5,
  mtproto: Colors.light.mtproto,
};

function StatCard({
  icon,
  label,
  value,
  color,
  subtitle,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string | number;
  color: string;
  subtitle?: string;
}) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIconContainer, { backgroundColor: color + "20" }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      {subtitle ? <Text style={styles.statSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

function TypeBar({
  type,
  total,
  alive,
  maxTotal,
}: {
  type: string;
  total: number;
  alive: number;
  maxTotal: number;
}) {
  const color = TYPE_COLORS[type] || Colors.light.tint;
  const width = maxTotal > 0 ? (total / maxTotal) * 100 : 0;
  const aliveWidth = total > 0 ? (alive / total) * 100 : 0;

  return (
    <View style={styles.typeRow}>
      <View style={styles.typeInfo}>
        <View style={[styles.typeDot, { backgroundColor: color }]} />
        <Text style={styles.typeLabel}>{type.toUpperCase()}</Text>
      </View>
      <View style={styles.typeBarContainer}>
        <View style={[styles.typeBarBg, { width: `${width}%` }]}>
          <View
            style={[
              styles.typeBarFill,
              { width: `${aliveWidth}%`, backgroundColor: color },
            ]}
          />
        </View>
      </View>
      <Text style={styles.typeCount}>
        {alive}/{total}
      </Text>
    </View>
  );
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const { data: stats, isLoading, refetch } = useQuery<Stats>({
    queryKey: ["/api/proxies/stats"],
    refetchInterval: 30000,
  });

  const parseMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/parse"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/proxies/stats"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
  });

  const checkMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/check"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/proxies/stats"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
  });

  const [refreshing, setRefreshing] = React.useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const maxTypeTotal = stats
    ? Math.max(...Object.values(stats.byType).map((t) => t.total), 1)
    : 1;

  const alivePercent = stats && stats.total > 0
    ? Math.round((stats.alive / stats.total) * 100)
    : 0;

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + 16 + webTopInset,
            paddingBottom: Platform.OS === "web" ? 34 + 84 : 100,
          },
        ]}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.light.tint} />
        }
      >
        <View style={styles.header}>
          <Text style={styles.title}>Proxy Watcher</Text>
          <View style={styles.statusRow}>
            {stats?.isParsing ? (
              <View style={styles.statusBadge}>
                <ActivityIndicator size="small" color={Colors.light.warning} />
                <Text style={styles.statusText}>Parsing</Text>
              </View>
            ) : null}
            {stats?.isChecking ? (
              <View style={styles.statusBadge}>
                <ActivityIndicator size="small" color={Colors.light.tint} />
                <Text style={styles.statusText}>Checking</Text>
              </View>
            ) : null}
          </View>
        </View>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.light.tint} />
            <Text style={styles.loadingText}>Loading stats...</Text>
          </View>
        ) : stats ? (
          <>
            <View style={styles.statsGrid}>
              <StatCard
                icon="globe-outline"
                label="Total"
                value={stats.total}
                color={Colors.light.tint}
              />
              <StatCard
                icon="checkmark-circle-outline"
                label="Alive"
                value={stats.alive}
                color={Colors.light.success}
                subtitle={`${alivePercent}%`}
              />
              <StatCard
                icon="close-circle-outline"
                label="Dead"
                value={stats.dead}
                color={Colors.light.danger}
              />
              <StatCard
                icon="speedometer-outline"
                label="Avg Latency"
                value={stats.avgLatency ? `${stats.avgLatency}ms` : "N/A"}
                color={Colors.light.warning}
              />
              <StatCard
                icon="flag-outline"
                label="Countries"
                value={stats.countries}
                color={Colors.light.tintSecondary}
              />
              <StatCard
                icon="layers-outline"
                label="Types"
                value={Object.keys(stats.byType).length}
                color={Colors.light.http}
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Distribution by Type</Text>
              <View style={styles.typeCard}>
                {Object.entries(stats.byType).map(([type, data]) => (
                  <TypeBar
                    key={type}
                    type={type}
                    total={data.total}
                    alive={data.alive}
                    maxTotal={maxTypeTotal}
                  />
                ))}
                {Object.keys(stats.byType).length === 0 ? (
                  <Text style={styles.emptyText}>No proxies yet</Text>
                ) : null}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Actions</Text>
              <View style={styles.actionsRow}>
                <Pressable
                  style={({ pressed }) => [
                    styles.actionButton,
                    pressed && styles.actionButtonPressed,
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    parseMutation.mutate();
                  }}
                  disabled={parseMutation.isPending || !!stats.isParsing}
                >
                  {parseMutation.isPending ? (
                    <ActivityIndicator size="small" color={Colors.light.tint} />
                  ) : (
                    <Ionicons name="download-outline" size={20} color={Colors.light.tint} />
                  )}
                  <Text style={styles.actionText}>Parse Sources</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [
                    styles.actionButton,
                    pressed && styles.actionButtonPressed,
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    checkMutation.mutate();
                  }}
                  disabled={checkMutation.isPending || !!stats.isChecking}
                >
                  {checkMutation.isPending ? (
                    <ActivityIndicator size="small" color={Colors.light.success} />
                  ) : (
                    <Ionicons name="shield-checkmark-outline" size={20} color={Colors.light.success} />
                  )}
                  <Text style={styles.actionText}>Check Proxies</Text>
                </Pressable>
              </View>
            </View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.light.text,
  },
  statusRow: {
    flexDirection: "row",
    gap: 8,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.light.card,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.textSecondary,
  },
  loadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    gap: 16,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.textSecondary,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    minWidth: "28%",
    backgroundColor: Colors.light.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
  },
  statIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  statValue: {
    fontSize: 22,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.light.text,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.textSecondary,
  },
  statSubtitle: {
    fontSize: 10,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.success,
    marginTop: 2,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.light.text,
    marginBottom: 12,
  },
  typeCard: {
    backgroundColor: Colors.light.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
    gap: 14,
  },
  typeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  typeInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    width: 80,
  },
  typeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  typeLabel: {
    fontSize: 11,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.light.textSecondary,
  },
  typeBarContainer: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.light.cardBorder,
    overflow: "hidden",
  },
  typeBarBg: {
    height: "100%",
    borderRadius: 4,
    backgroundColor: Colors.light.cardBorder,
    overflow: "hidden",
  },
  typeBarFill: {
    height: "100%",
    borderRadius: 4,
  },
  typeCount: {
    fontSize: 11,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.textSecondary,
    width: 55,
    textAlign: "right",
  },
  emptyText: {
    fontSize: 13,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.textSecondary,
    textAlign: "center",
    paddingVertical: 12,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    flex: 1,
    backgroundColor: Colors.light.card,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  actionButtonPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.97 }],
  },
  actionText: {
    fontSize: 12,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.light.text,
  },
});
