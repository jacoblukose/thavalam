import { ActionSheetIOS, Alert, Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import type { UploadFileAsset } from "@/api/types";

export const MAX_RECEIPT_MB = 50;
export const MAX_RECEIPT_BYTES = MAX_RECEIPT_MB * 1024 * 1024; // 50 MB max upload

function assertWithinLimit(fileSize: number | undefined | null): void {
  if (typeof fileSize === "number" && fileSize > MAX_RECEIPT_BYTES) {
    throw new Error(`Receipt file exceeds the ${MAX_RECEIPT_MB} MB limit. Try a smaller file.`);
  }
}

export async function pickReceiptFromCamera(): Promise<UploadFileAsset | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) {
    throw new Error("Camera permission is required to scan receipts.");
  }
  const result = await ImagePicker.launchCameraAsync({
    quality: 0.7, // keeps receipts crisp while reducing upload size
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  assertWithinLimit(asset.fileSize);
  return {
    uri: asset.uri,
    name: asset.fileName || `receipt-${Date.now()}.jpg`,
    mimeType: asset.mimeType || "image/jpeg",
  };
}

export async function pickReceiptFromLibrary(): Promise<UploadFileAsset | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    throw new Error("Photo Library permission is required to pick a receipt.");
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 0.7,
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  assertWithinLimit(asset.fileSize);
  return {
    uri: asset.uri,
    name: asset.fileName || `receipt-${Date.now()}.jpg`,
    mimeType: asset.mimeType || "image/jpeg",
  };
}

export async function pickReceiptFile(): Promise<UploadFileAsset | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  assertWithinLimit(asset.size);
  return {
    uri: asset.uri,
    name: asset.name,
    mimeType: asset.mimeType || "application/pdf",
  };
}

export type ReceiptSource = "camera" | "photos" | "file";

export async function pickReceiptFromSource(source: ReceiptSource): Promise<UploadFileAsset | null> {
  if (source === "camera") return pickReceiptFromCamera();
  if (source === "photos") return pickReceiptFromLibrary();
  return pickReceiptFile();
}

export function promptReceiptSource(
  onPicked: (source: ReceiptSource) => void,
  title = `Scan Fuel Receipt (max ${MAX_RECEIPT_MB} MB)`,
): void {
  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: ["Take Photo", "Choose from Photos", "Pick PDF / File", "Cancel"],
        cancelButtonIndex: 3,
      },
      (idx) => {
        if (idx === 0) onPicked("camera");
        else if (idx === 1) onPicked("photos");
        else if (idx === 2) onPicked("file");
      },
    );
  } else {
    Alert.alert(title, "Choose a source", [
      { text: "Take Photo", onPress: () => onPicked("camera") },
      { text: "Photos", onPress: () => onPicked("photos") },
      { text: "PDF / File", onPress: () => onPicked("file") },
      { text: "Cancel", style: "cancel" },
    ]);
  }
}
