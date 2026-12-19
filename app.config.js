const key = process.env.ANDROID_MAPS_KEY;
module.exports = {
  name: "SafeHer",
  slug: "safeher",
  scheme: "safeher",
  version: "1.0.0",
  userInterfaceStyle: "automatic",
  android: {
    package: "com.safeher.safetyapp",
    versionCode: 1,
    allowBackup: false,
    blockedPermissions: [
      "android.permission.RECORD_AUDIO",
      "android.permission.WRITE_CONTACTS",
    ],
    ...(key ? { config: { googleMaps: { apiKey: key } } } : {}),
  },
  icon: "./icon.png",
  extra: {
    eas: {
      projectId: process.env.EAS_PROJECT_ID || "5436f877-d51b-4174-bce8-a442e236d0bc",
    },
    maps: !!key,
  },
  plugins: [
    "expo-router",
    [
      "expo-splash-screen",
      { image: "./icon.png", imageWidth: 150, backgroundColor: "#6D28D9" },
    ],
    "expo-secure-store",
    "expo-notifications",
    "expo-contacts",
    [
      "expo-location",
      {
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
    ["expo-audio", { microphonePermission: false }],
  ],
  splash: { backgroundColor: "#6D28D9" },
};
