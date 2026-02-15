import React from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Platform,
  Alert,
  ActivityIndicator,
  Linking,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as Clipboard from "expo-clipboard";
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

function getCountryFlag(countryCode: string | null): string {
  if (!countryCode) return "";
  const codePoints = countryCode
    .toUpperCase()
    .split("")
    .map((c) => 127397 + c.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

function getLatencyColor(latency: number | null): string {
  if (!latency) return Colors.light.dead;
  if (latency < 50) return Colors.light.latencyGood;
  if (latency < 100) return Colors.light.latencyMedium;
  return Colors.light.latencyBad;
}

function getTelegramLink(proxy: Proxy): string | null {
  if (proxy.type === "socks5") return null;
  if (proxy.type === "mtproto") {
    const secret = proxy.secret || "";
    return `tg://proxy?server=${proxy.ip}&port=${proxy.port}&secret=${secret}`;
  }
  if (proxy.type === "http" || proxy.type === "https") {
    return `tg://proxy?server=${proxy.ip}&port=${proxy.port}`;
  }
  if (proxy.type === "socks4") {
    return null;
  }
  return null;
}

function InfoRow({
  icon,
  label,
  value,
  color,
  mono,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  color?: string;
  mono?: boolean;
}) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoLeft}>
        <Ionicons name={icon} size={16} color={Colors.light.textSecondary} />
        <Text style={styles.infoLabel}>{label}</Text>
      </View>
      <Text
        style={[
          styles.infoValue,
          color ? { color } : null,
          mono ? { fontFamily: "SpaceMono_400Regular" } : null,
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

export default function ProxyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const { data: proxy, isLoading } = useQuery<Proxy>({
    queryKey: [`/api/proxies/${id}`],
  });

  const copyToClipboard = async (text: string) => {
    await Clipboard.setStringAsync(text);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert("Copied", "Copied to clipboard");
  };

  const openTelegramLink = (link: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Linking.openURL(link).catch(() => {
      Alert.alert("Error", "Could not open Telegram link");
    });
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.light.tint} />
      </View>
    );
  }

  if (!proxy) {
    return (
      <View style={styles.loadingContainer}>
        <Ionicons name="alert-circle-outline" size={48} color={Colors.light.danger} />
        <Text style={styles.errorText}>Proxy not found</Text>
      </View>
    );
  }

  const typeColor = TYPE_COLORS[proxy.type] || Colors.light.tint;
  const tgLink = getTelegramLink(proxy);

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Platform.OS === "web" ? 34 : 40 },
        ]}
      >
        <View style={styles.heroSection}>
          <View style={[styles.statusIndicator, { backgroundColor: proxy.isAlive ? Colors.light.alive : Colors.light.dead }]} />
          <View style={[styles.typeBadgeLarge, { backgroundColor: typeColor + "20" }]}>
            <Text style={[styles.typeBadgeLargeText, { color: typeColor }]}>
              {proxy.type.toUpperCase()}
            </Text>
          </View>
          <Pressable
            onPress={() => copyToClipboard(`${proxy.ip}:${proxy.port}`)}
            style={({ pressed }) => [pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.addressText}>
              {proxy.ip}:{proxy.port}
            </Text>
          </Pressable>
          <Text style={styles.statusText}>
            {proxy.isAlive ? "Online" : "Offline"}
          </Text>
        </View>

        <View style={styles.card}>
          <InfoRow
            icon="globe-outline"
            label="IP Address"
            value={proxy.ip}
            mono
          />
          <View style={styles.divider} />
          <InfoRow
            icon="cellular-outline"
            label="Port"
            value={String(proxy.port)}
            mono
          />
          <View style={styles.divider} />
          <InfoRow
            icon="layers-outline"
            label="Type"
            value={proxy.type.toUpperCase()}
            color={typeColor}
          />
          <View style={styles.divider} />
          <InfoRow
            icon="flag-outline"
            label="Country"
            value={
              proxy.country
                ? `${getCountryFlag(proxy.countryCode)} ${proxy.country}`
                : "Unknown"
            }
          />
          <View style={styles.divider} />
          <InfoRow
            icon="speedometer-outline"
            label="Latency"
            value={proxy.latency ? `${Math.round(proxy.latency)}ms` : "N/A"}
            color={getLatencyColor(proxy.latency)}
          />
          <View style={styles.divider} />
          <InfoRow
            icon="time-outline"
            label="Last Checked"
            value={
              proxy.lastChecked
                ? new Date(proxy.lastChecked).toLocaleString()
                : "Never"
            }
          />
          {proxy.secret ? (
            <>
              <View style={styles.divider} />
              <InfoRow
                icon="key-outline"
                label="Secret"
                value={proxy.secret.substring(0, 20) + "..."}
                mono
              />
            </>
          ) : null}
        </View>

        <View style={styles.actionsSection}>
          <Pressable
            style={({ pressed }) => [
              styles.actionButton,
              pressed && styles.actionButtonPressed,
            ]}
            onPress={() => copyToClipboard(`${proxy.ip}:${proxy.port}`)}
          >
            <Ionicons name="copy-outline" size={20} color={Colors.light.tint} />
            <Text style={styles.actionButtonText}>Copy Address</Text>
          </Pressable>

          {proxy.secret ? (
            <Pressable
              style={({ pressed }) => [
                styles.actionButton,
                pressed && styles.actionButtonPressed,
              ]}
              onPress={() => copyToClipboard(proxy.secret!)}
            >
              <Ionicons name="key-outline" size={20} color={Colors.light.tintSecondary} />
              <Text style={styles.actionButtonText}>Copy Secret</Text>
            </Pressable>
          ) : null}

          {tgLink ? (
            <Pressable
              style={({ pressed }) => [
                styles.telegramButton,
                pressed && styles.actionButtonPressed,
              ]}
              onPress={() => openTelegramLink(tgLink)}
            >
              <Ionicons name="paper-plane-outline" size={20} color="#fff" />
              <Text style={styles.telegramButtonText}>Install in Telegram</Text>
            </Pressable>
          ) : proxy.type === "socks5" ? (
            <View style={styles.infoNote}>
              <Ionicons name="information-circle-outline" size={16} color={Colors.light.textSecondary} />
              <Text style={styles.infoNoteText}>
                SOCKS5 proxies cannot be installed via tg:// link. Use the address above to configure manually.
              </Text>
            </View>
          ) : null}
        </View>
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
    paddingTop: 16,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.light.background,
    gap: 12,
  },
  errorText: {
    fontSize: 16,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.light.text,
  },
  heroSection: {
    alignItems: "center",
    paddingVertical: 24,
    gap: 10,
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginBottom: 4,
  },
  typeBadgeLarge: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 12,
  },
  typeBadgeLargeText: {
    fontSize: 14,
    fontFamily: "SpaceMono_700Bold",
  },
  addressText: {
    fontSize: 20,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.light.text,
  },
  statusText: {
    fontSize: 13,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.textSecondary,
  },
  card: {
    backgroundColor: Colors.light.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
    marginBottom: 20,
    overflow: "hidden",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  infoLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  infoLabel: {
    fontSize: 14,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.textSecondary,
  },
  infoValue: {
    fontSize: 14,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.light.text,
    maxWidth: "50%",
    textAlign: "right",
  },
  divider: {
    height: 1,
    backgroundColor: Colors.light.cardBorder,
    marginLeft: 42,
  },
  actionsSection: {
    gap: 12,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
    gap: 10,
  },
  actionButtonPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.98 }],
  },
  actionButtonText: {
    fontSize: 14,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.light.text,
  },
  telegramButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2AABEE",
    borderRadius: 14,
    paddingVertical: 14,
    gap: 10,
  },
  telegramButtonText: {
    fontSize: 14,
    fontFamily: "SpaceMono_700Bold",
    color: "#fff",
  },
  infoNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: Colors.light.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
    gap: 10,
  },
  infoNoteText: {
    flex: 1,
    fontSize: 12,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.textSecondary,
    lineHeight: 18,
  },
});
