import React, { useState, useEffect } from "react";
import { Stack } from "expo-router";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator, StatusBar } from "react-native";
import * as Secure from "expo-secure-store";
import { useData, enter, auth } from "../src/data";
import { run, palette, purple } from "../src/ui";
import "../src/location";
export default function Layout() {
  const { uid, d } = useData(),
    [ready, set] = useState(false);
  useEffect(() => {
    void run(async () => {
      try {
        await auth?.authStateReady();
        if (auth?.currentUser) await enter(auth.currentUser.uid);
        else if (await Secure.getItemAsync("local.active"))
          await enter("local", "Device user");
      } finally {
        set(true);
      }
    });
  }, []);
  const c = palette(d.prefs.dark);
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <StatusBar barStyle={d.prefs.dark ? "light-content" : "dark-content"} />
        {!ready ? (
          <ActivityIndicator color={purple} />
        ) : (
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: c.bg },
            }}
          >
            <Stack.Protected guard={!uid}>
              <Stack.Screen name="index" />
            </Stack.Protected>
            <Stack.Protected guard={!!uid}>
              <Stack.Screen name="dashboard" />
            </Stack.Protected>
          </Stack>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
