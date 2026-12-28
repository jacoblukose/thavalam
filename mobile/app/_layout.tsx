import React, { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import { AuthProvider, useAuth } from "@/auth/AuthProvider";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { usePushNotifications } from "@/notifications/usePushNotifications";
import { ExpiryWindowProvider } from "@/settings/ExpiryWindowProvider";
import { ReceiptSourceHost } from "@/utils/receiptPicker";
import { fonts } from "@/theme/fonts";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function RootNavigator() {
  const { user, isLoading } = useAuth();
  const { colors } = useTheme();
  const segments = useSegments();
  const router = useRouter();
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular: require("../assets/fonts/PlusJakartaSans_400Regular.ttf"),
    PlusJakartaSans_500Medium: require("../assets/fonts/PlusJakartaSans_500Medium.ttf"),
    PlusJakartaSans_600SemiBold: require("../assets/fonts/PlusJakartaSans_600SemiBold.ttf"),
    PlusJakartaSans_700Bold: require("../assets/fonts/PlusJakartaSans_700Bold.ttf"),
    JetBrainsMono_400Regular: require("../assets/fonts/JetBrainsMono_400Regular.ttf"),
    JetBrainsMono_500Medium: require("../assets/fonts/JetBrainsMono_500Medium.ttf"),
  });
  const fontsReady = fontsLoaded || Boolean(fontError);

  usePushNotifications(user?.id ?? null);

  useEffect(() => {
    if (isLoading || !fontsReady) return;
    const onAuthScreen = segments[0] === "auth";
    if (!user && !onAuthScreen) {
      router.replace("/auth");
    } else if (user && onAuthScreen) {
      router.replace("/(tabs)");
    }
  }, [user, isLoading, fontsReady, segments, router]);

  if (isLoading || !fontsReady) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.headerBg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <StatusBar style="light" />
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.headerBg },
          headerTintColor: colors.headerInk,
          headerShadowVisible: false,
          headerTitleStyle: {
            fontFamily: fonts.displaySemiBold,
            fontSize: 18,
          },
          headerBackTitleStyle: {
            fontFamily: fonts.sans,
          },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="auth" options={{ headerShown: false }} />
        <Stack.Screen
          name="(tabs)"
          options={{
            headerShown: false,
            title: "Garage",
            headerBackTitle: "Garage",
          }}
        />
        <Stack.Screen
          name="vehicle/[id]"
          options={{
            headerShown: false,
            title: "Vehicle",
            headerBackTitle: "Garage",
          }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <ExpiryWindowProvider>
              <AuthProvider>
                <RootNavigator />
                <ReceiptSourceHost />
              </AuthProvider>
            </ExpiryWindowProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
