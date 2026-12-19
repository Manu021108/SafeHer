import React from "react";
import {
  Text,
  View,
  Pressable,
  TextInput,
  Alert,
  Linking,
  StyleSheet,
} from "react-native";
import { useData } from "./data";
export const red = "#DC2626",
  purple = "#6D28D9";
export function palette(dark: boolean) {
  return dark
    ? {
        bg: "#0F172A",
        card: "#1E293B",
        ink: "#F8FAFC",
        muted: "#CBD5E1",
        accent: "#C4B5FD",
        line: "#37435B",
      }
    : {
        bg: "#F8FAFC",
        card: "#FFFFFF",
        ink: "#191631",
        muted: "#565B74",
        accent: purple,
        line: "#E3E5EF",
      };
}
const colors = () => palette(useData.getState().d.prefs.dark);
export const run = (f: () => unknown) =>
  Promise.resolve()
    .then(f)
    .catch((e) =>
      Alert.alert(
        "SafeHer",
        e.message || "Action unavailable. Please try again.",
      ),
    );
export const open = (url: string) => Linking.openURL(url);
export function confirm(title: string, body: string, f: () => unknown) {
  Alert.alert(title, body, [
    { text: "Back" },
    { text: "Continue", onPress: () => void run(f) },
  ]);
}
export const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  center: { alignItems: "center", justifyContent: "center" },
  panel: { padding: 16, borderRadius: 21, gap: 11, borderWidth: 1 },
  page: { padding: 18, gap: 14, paddingBottom: 42 },
});
export function T({
  children,
  size = 15,
  color,
  bold = false,
}: {
  children: React.ReactNode;
  size?: number;
  color?: string;
  bold?: boolean;
}) {
  return (
    <Text
      style={{
        fontSize: size,
        lineHeight: Math.ceil(size * 1.35),
        fontWeight: bold ? "700" : "400",
        color: color || (bold ? colors().ink : colors().muted),
      }}
    >
      {children}
    </Text>
  );
}
export function Card({ children }: { children: React.ReactNode }) {
  return (
    <View
      style={[
        s.panel,
        { backgroundColor: colors().card, borderColor: colors().line },
      ]}
    >
      {children}
    </View>
  );
}
export function B({
  label,
  on,
  tone = "",
  disabled = false,
}: {
  label: string;
  on: () => unknown;
  tone?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => void run(on)}
      style={({ pressed }) => [
        s.center,
        {
          backgroundColor: tone || colors().card,
          borderWidth: 1,
          borderColor: tone || colors().line,
          paddingHorizontal: 13,
          paddingVertical: 10,
          minHeight: 48,
          borderRadius: 14,
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <T bold color={tone ? "white" : colors().accent}>
        {label}
      </T>
    </Pressable>
  );
}
export function F({
  label,
  value,
  set,
  secret = false,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
  secret?: boolean;
}) {
  return (
    <TextInput
      accessibilityLabel={label}
      placeholder={label}
      placeholderTextColor={colors().muted}
      autoCapitalize="none"
      secureTextEntry={secret}
      value={value}
      onChangeText={set}
      style={{
        fontSize: 16,
        color: colors().ink,
        borderColor: colors().line,
        borderWidth: 1,
        padding: 13,
        borderRadius: 12,
        minHeight: 50,
      }}
    />
  );
}
