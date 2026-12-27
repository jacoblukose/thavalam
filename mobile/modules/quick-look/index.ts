import { requireOptionalNativeModule } from "expo-modules-core";

interface NativeQuickLookModule {
  previewFileAsync(uri: string, title?: string): Promise<void>;
}

const nativeModule = requireOptionalNativeModule<NativeQuickLookModule>("PGQuickLook");

/**
 * Opens a local file directly in iOS native Quick Look (full-screen PDF/image viewer).
 * Returns false if native Quick Look is unavailable on the current platform/build.
 */
export async function previewFileAsync(uri: string, title?: string): Promise<boolean> {
  if (!nativeModule) return false;
  await nativeModule.previewFileAsync(uri, title);
  return true;
}
