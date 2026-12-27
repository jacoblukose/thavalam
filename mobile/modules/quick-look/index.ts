import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo-modules-core";

interface NativeQuickLookModule {
  previewFileAsync(uri: string, title?: string, mimeType?: string): Promise<void>;
}

const nativeModule = requireOptionalNativeModule<NativeQuickLookModule>("PGQuickLook");

/**
 * Opens a local cached document directly in the platform's native viewer:
 * - iOS: full-screen QLPreviewController (Swift)
 * - Android: native ACTION_VIEW via scoped FileProvider (Kotlin)
 * Returns false if native preview is unavailable on the current platform/build.
 */
export async function previewFileAsync(
  uri: string,
  title?: string,
  mimeType?: string,
): Promise<boolean> {
  if (!nativeModule) return false;
  if (Platform.OS === "android") {
    await nativeModule.previewFileAsync(uri, title, mimeType);
    return true;
  }
  await nativeModule.previewFileAsync(uri, title);
  return true;
}
