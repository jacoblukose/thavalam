# Pocket Garage — Mobile App (Expo + React Native)

iOS-first mobile client for Pocket Garage (`https://pocketgarage.club/api`), built with Expo SDK 58, React Native 0.88, TypeScript, and Expo Router.

## Directory Layout (Separation of Concerns)

```text
mobile/
├── ios/                 # Generated Xcode project (gitignored — recreated via `npm run prebuild:ios`)
├── android/             # Future Android project (gitignored)
├── app/                 # Expo Router file-based screens (thin navigation/data wiring only)
│   ├── _layout.tsx      # Root providers + auth redirect guard
│   ├── auth.tsx         # Sign in with Apple + Google + legal links
│   ├── (tabs)/          # Bottom tabs: Garage, Alerts, Profile
│   └── vehicle/[id].tsx # Vehicle Detail with segmented tabs
└── src/
    ├── config.ts        # Env config (API base URL, public OAuth client IDs)
    ├── api/             # HTTP client, Bearer injection, 401 handling, typed endpoints
    ├── auth/            # Keychain token store, AuthProvider, native Apple/Google hooks
    ├── theme/           # Dark/light tokens & ThemeProvider (`useTheme`)
    ├── utils/           # Money, distance, fuel efficiency, expiry & service calculations
    ├── components/      # Shared UI primitives (Card, Button, Badge, TextField, ModalSheet)
    └── features/        # Domain modules (garage/, vehicle/)
```

> Types are imported from `@shared/schema` using `import type` only so server packages (`drizzle-orm`) are never bundled into React Native.

## Local Development (iOS & Android)

```bash
npm install
npm run prebuild:ios      # Generates ios/ Xcode project (gitignored)
npm run prebuild:android  # Generates android/ Gradle project (gitignored)
npm run typecheck         # Runs tsc --noEmit
npm start                 # Starts Metro bundler
```

### Android Requirements
- **Local build:** JDK 17+, Android Studio / Android SDK (`ANDROID_HOME`), and `npm run android`.
- **Cloud build (recommended for Play Store):** `eas build --platform android` via EAS Build.
- **Google Sign-In:** Requires `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` plus an Android OAuth client ID in Google Cloud Console (`club.pocketgarage.app` + SHA-1 fingerprints for debug, upload, and Play App Signing keys).
- **Push notifications:** Requires a Firebase project + `google-services.json` (FCM v1) configured for Android.
