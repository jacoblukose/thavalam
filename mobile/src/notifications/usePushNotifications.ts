import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";
import { registerPushToken, unregisterPushToken } from "@/api";

const PUSH_TOKEN_KEY = "pocket_garage_expo_push_token";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function unregisterStoredPushToken(): Promise<void> {
  try {
    const token = await SecureStore.getItemAsync(PUSH_TOKEN_KEY);
    if (!token) return;
    await unregisterPushToken(token).catch(() => {});
    await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
  } catch {
    // Best-effort cleanup on sign-out.
  }
}

async function registerForPushAsync(): Promise<string | null> {
  if (Platform.OS !== "ios" && Platform.OS !== "android") return null;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Default",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== "granted") return null;

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  const response = projectId
    ? await Notifications.getExpoPushTokenAsync({ projectId })
    : await Notifications.getExpoPushTokenAsync();

  return response.data || null;
}

export function usePushNotifications(userId: string | null) {
  const router = useRouter();
  const registeredForUser = useRef<string | null>(null);

  useEffect(() => {
    if (!userId) {
      registeredForUser.current = null;
      return;
    }
    if (registeredForUser.current === userId) return;
    registeredForUser.current = userId;

    registerForPushAsync()
      .then(async (token) => {
        if (!token) return;
        await registerPushToken({
          token,
          platform: Platform.OS === "android" ? "android" : "ios",
          deviceName: Constants.deviceName ?? `${Platform.OS} device`,
        });
        await SecureStore.setItemAsync(PUSH_TOKEN_KEY, token);
      })
      .catch(() => {
        // Gracefully ignore on simulators or free Apple IDs without APNs entitlement.
      });
  }, [userId]);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as {
        vehicleId?: unknown;
      };
      if (typeof data?.vehicleId === "string" && data.vehicleId.length > 0) {
        router.push({ pathname: "/vehicle/[id]", params: { id: data.vehicleId } });
      } else {
        router.push("/(tabs)/notifications");
      }
    });
    return () => sub.remove();
  }, [router]);
}
