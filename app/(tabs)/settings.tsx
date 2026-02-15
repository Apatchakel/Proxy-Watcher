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
} from "react-native";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/query-client";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";

interface WorkerStatus {
  isParsing: boolean;
  isChecking: boolean;
}

function SettingItem({
  icon,
  label,
  subtitle,
  onPress,
  loading,
  color,
  rightText,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  subtitle?: string;
  onPress?: () => void;
  loading?: boolean;
  color?: string;
  rightText?: string;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.settingItem,
        pressed && onPress && styles.settingItemPressed,
      ]}
      onPress={onPress}
      disabled={!onPress || loading}
    >
      <View style={[styles.settingIcon, { backgroundColor: (color || Colors.light.tint) + "20" }]}>
        <Ionicons name={icon} size={18} color={color || Colors.light.tint} />
      </View>
      <View style={styles.settingContent}>
        <Text style={styles.settingLabel}>{label}</Text>
        {subtitle ? <Text style={styles.settingSubtitle}>{subtitle}</Text> : null}
      </View>
      {loading ? (
        <ActivityIndicator size="small" color={Colors.light.tint} />
      ) : rightText ? (
        <Text style={styles.settingRight}>{rightText}</Text>
      ) : onPress ? (
        <Ionicons name="chevron-forward" size={16} color={Colors.light.tabIconDefault} />
      ) : null}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const { data: status } = useQuery<WorkerStatus>({
    queryKey: ["/api/worker/status"],
    refetchInterval: 10000,
  });

  const parseMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/parse"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/proxies/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/worker/status"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Parsing Complete", "Proxy sources have been parsed successfully.");
    },
    onError: () => {
      Alert.alert("Error", "Failed to parse proxy sources.");
    },
  });

  const checkMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/check"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/proxies/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/worker/status"] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Check Complete", "Proxy checking batch completed.");
    },
    onError: () => {
      Alert.alert("Error", "Failed to check proxies.");
    },
  });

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
      >
        <Text style={styles.title}>Settings</Text>

        <Text style={styles.sectionHeader}>Worker Status</Text>
        <View style={styles.card}>
          <SettingItem
            icon="cloud-download-outline"
            label="Parser Status"
            subtitle={status?.isParsing ? "Currently parsing sources..." : "Idle"}
            color={status?.isParsing ? Colors.light.warning : Colors.light.success}
            rightText={status?.isParsing ? "Running" : "Idle"}
          />
          <View style={styles.divider} />
          <SettingItem
            icon="shield-checkmark-outline"
            label="Checker Status"
            subtitle={status?.isChecking ? "Checking proxies..." : "Idle"}
            color={status?.isChecking ? Colors.light.warning : Colors.light.success}
            rightText={status?.isChecking ? "Running" : "Idle"}
          />
        </View>

        <Text style={styles.sectionHeader}>Manual Actions</Text>
        <View style={styles.card}>
          <SettingItem
            icon="download-outline"
            label="Parse All Sources"
            subtitle="Fetch proxies from all configured sources"
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              parseMutation.mutate();
            }}
            loading={parseMutation.isPending}
            color={Colors.light.tint}
          />
          <View style={styles.divider} />
          <SettingItem
            icon="checkmark-done-outline"
            label="Check Proxy Batch"
            subtitle="Verify a batch of unchecked proxies"
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              checkMutation.mutate();
            }}
            loading={checkMutation.isPending}
            color={Colors.light.success}
          />
        </View>

        <Text style={styles.sectionHeader}>Background Schedule</Text>
        <View style={styles.card}>
          <SettingItem
            icon="timer-outline"
            label="Parse Interval"
            subtitle="Automatic proxy source parsing"
            color={Colors.light.tintSecondary}
            rightText="45 min"
          />
          <View style={styles.divider} />
          <SettingItem
            icon="repeat-outline"
            label="Check Interval"
            subtitle="Re-check alive proxies"
            color={Colors.light.tintSecondary}
            rightText="15 min"
          />
          <View style={styles.divider} />
          <SettingItem
            icon="speedometer-outline"
            label="Max Latency"
            subtitle="Proxies above this are filtered out"
            color={Colors.light.warning}
            rightText="150ms"
          />
        </View>

        <Text style={styles.sectionHeader}>Proxy Sources</Text>
        <View style={styles.card}>
          <SettingItem
            icon="logo-github"
            label="TheSpeedX/PROXY-List"
            subtitle="HTTP, SOCKS4, SOCKS5"
            color="#E8ECF4"
          />
          <View style={styles.divider} />
          <SettingItem
            icon="logo-github"
            label="monosans/proxy-list"
            subtitle="HTTP, SOCKS4, SOCKS5"
            color="#E8ECF4"
          />
          <View style={styles.divider} />
          <SettingItem
            icon="logo-github"
            label="hookzof/socks5_list"
            subtitle="SOCKS5"
            color="#E8ECF4"
          />
        </View>

        <Text style={styles.sectionHeader}>About</Text>
        <View style={styles.card}>
          <SettingItem
            icon="information-circle-outline"
            label="Version"
            color={Colors.light.textSecondary}
            rightText="1.0.0"
          />
          <View style={styles.divider} />
          <SettingItem
            icon="hardware-chip-outline"
            label="Check Batch Size"
            color={Colors.light.textSecondary}
            rightText="50"
          />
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
  },
  title: {
    fontSize: 28,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.light.text,
    marginBottom: 24,
  },
  sectionHeader: {
    fontSize: 12,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.light.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 8,
    marginTop: 8,
    paddingLeft: 4,
  },
  card: {
    backgroundColor: Colors.light.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.light.cardBorder,
    marginBottom: 16,
    overflow: "hidden",
  },
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  settingItemPressed: {
    opacity: 0.7,
    backgroundColor: Colors.light.cardBorder,
  },
  settingIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  settingContent: {
    flex: 1,
    gap: 2,
  },
  settingLabel: {
    fontSize: 14,
    fontFamily: "SpaceMono_700Bold",
    color: Colors.light.text,
  },
  settingSubtitle: {
    fontSize: 11,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.textSecondary,
  },
  settingRight: {
    fontSize: 12,
    fontFamily: "SpaceMono_400Regular",
    color: Colors.light.textSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.light.cardBorder,
    marginLeft: 60,
  },
});
