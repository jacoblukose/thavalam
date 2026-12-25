export const APP_CONFIG = {
  apiBaseUrl: (process.env.EXPO_PUBLIC_API_URL || "https://pocketgarage.club/api").replace(/\/+$/, ""),
  googleIosClientId:
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ||
    "563955314513-8r2tgmg0ao4veot73hmflofc60120iqi.apps.googleusercontent.com",
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || "",
  bundleIdentifier: "club.pocketgarage.app",
  privacyUrl: "https://pocketgarage.club/privacy",
  termsUrl: "https://pocketgarage.club/terms",
} as const;
