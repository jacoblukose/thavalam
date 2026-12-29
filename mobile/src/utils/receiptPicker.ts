import React, { useEffect, useState } from "react";
import { ActionSheetIOS, Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File } from "expo-file-system";
import type { UploadFileAsset } from "@/api/types";
import { ActionSheetModal } from "@/components/ui";

export const MAX_RECEIPT_MB = 10;
export const MAX_RECEIPT_BYTES = MAX_RECEIPT_MB * 1024 * 1024; // 10 MB max upload (after on-device compression)
const MAX_IMAGE_DIMENSION = 1600; // crisp for receipts/docs while keeping JPEGs ~250-600 KB
const JPEG_COMPRESS_QUALITY = 0.72;

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|heic|heif)$/i;

function assertWithinLimit(fileSize: number | undefined | null): void {
  if (typeof fileSize === "number" && fileSize > MAX_RECEIPT_BYTES) {
    throw new Error(`File exceeds the ${MAX_RECEIPT_MB} MB limit. Try a smaller file or lower-resolution scan.`);
  }
}

function isImageAsset(mimeType: string | undefined, name: string): boolean {
  if (mimeType?.startsWith("image/")) return true;
  return IMAGE_EXT_RE.test(name);
}

function toJpegFileName(originalName: string): string {
  const base = originalName.replace(/\.[^/.]+$/, "") || `receipt-${Date.now()}`;
  return `${base}.jpg`;
}

/**
 * Downsamples (while decoding to avoid OOM on 48 MP photos) and re-encodes
 * any picked image — including iOS HEIC/HEIF — to a compact JPEG.
 */
async function compressImageForUpload(
  uri: string,
  originalName: string,
): Promise<UploadFileAsset> {
  const context = ImageManipulator.manipulate(uri, {
    maxWidth: MAX_IMAGE_DIMENSION,
    maxHeight: MAX_IMAGE_DIMENSION,
  });
  let rendered: Awaited<ReturnType<typeof context.renderAsync>> | null = null;
  try {
    rendered = await context.renderAsync();
    const saved = await rendered.saveAsync({
      format: SaveFormat.JPEG,
      compress: JPEG_COMPRESS_QUALITY,
    });
    const size = new File(saved.uri).size;
    assertWithinLimit(size);
    return {
      uri: saved.uri,
      name: toJpegFileName(originalName),
      mimeType: "image/jpeg",
    };
  } finally {
    rendered?.release?.();
    context.release?.();
  }
}

export async function pickReceiptFromCamera(): Promise<UploadFileAsset | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) {
    throw new Error("Camera permission is required to scan receipts.");
  }
  const result = await ImagePicker.launchCameraAsync({
    quality: 0.9, // on-device manipulator performs uniform downsampling & JPEG compression
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  return compressImageForUpload(
    asset.uri,
    asset.fileName || `receipt-${Date.now()}.jpg`,
  );
}

export async function pickReceiptFromLibrary(): Promise<UploadFileAsset | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    throw new Error("Photo Library permission is required to pick a receipt.");
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.9,
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  return compressImageForUpload(
    asset.uri,
    asset.fileName || `receipt-${Date.now()}.jpg`,
  );
}

let documentPickInFlight = false;

/**
 * Guards expo-document-picker against concurrent presentations on iOS
 * ("Different document picking in progress"), retrying once briefly if a
 * modal dismissal or prior picker is still winding down.
 */
export async function pickDocumentWithLock(
  options: DocumentPicker.DocumentPickerOptions,
): Promise<DocumentPicker.DocumentPickerResult | null> {
  if (documentPickInFlight) return null;
  documentPickInFlight = true;
  try {
    try {
      return await DocumentPicker.getDocumentAsync(options);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/different document picking in progress/i.test(msg)) {
        await new Promise((r) => setTimeout(r, 350));
        try {
          return await DocumentPicker.getDocumentAsync(options);
        } catch (retryErr) {
          const retryMsg = retryErr instanceof Error ? retryErr.message : String(retryErr);
          if (/different document picking in progress/i.test(retryMsg)) {
            return null;
          }
          throw retryErr;
        }
      }
      throw err;
    }
  } finally {
    documentPickInFlight = false;
  }
}

export async function pickReceiptFile(): Promise<UploadFileAsset | null> {
  const result = await pickDocumentWithLock({
    type: [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/heic",
      "image/heif",
    ],
    copyToCacheDirectory: true,
  });
  if (!result || result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  if (isImageAsset(asset.mimeType, asset.name)) {
    return compressImageForUpload(asset.uri, asset.name);
  }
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

interface PendingReceiptPrompt {
  title: string;
  onPicked: (source: ReceiptSource) => void;
}

let receiptPromptListener: ((prompt: PendingReceiptPrompt | null) => void) | null = null;

export function promptReceiptSource(
  onPicked: (source: ReceiptSource) => void,
  title = `Scan Fuel Receipt (max ${MAX_RECEIPT_MB} MB)`,
): void {
  if (Platform.OS === "ios") {
    // Use native UIAlertController on iOS so presenting a source picker from
    // inside an open React Native <ModalSheet> never deadlocks modal presentation.
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        message: "Choose a source",
        options: ["Take Photo", "Choose from Photos", "Pick PDF / File", "Cancel"],
        cancelButtonIndex: 3,
      },
      (buttonIndex) => {
        const source: ReceiptSource | null =
          buttonIndex === 0
            ? "camera"
            : buttonIndex === 1
              ? "photos"
              : buttonIndex === 2
                ? "file"
                : null;
        if (!source) return;
        // Let UIKit finish dismissing the action sheet before presenting camera/photos/document picker.
        window.setTimeout(() => onPicked(source), 260);
      },
    );
    return;
  }
  if (receiptPromptListener) {
    receiptPromptListener({ title, onPicked });
  }
}

export function ReceiptSourceHost(): React.ReactElement {
  const [prompt, setPrompt] = useState<PendingReceiptPrompt | null>(null);

  useEffect(() => {
    receiptPromptListener = setPrompt;
    return () => {
      if (receiptPromptListener === setPrompt) {
        receiptPromptListener = null;
      }
    };
  }, []);

  return React.createElement(ActionSheetModal, {
    visible: Boolean(prompt),
    title: prompt?.title ?? "Scan Receipt",
    subtitle: "Choose a source",
    onClose: () => setPrompt(null),
    options: [
      {
        label: "Take Photo",
        onPress: () => prompt?.onPicked("camera"),
      },
      {
        label: "Choose from Photos",
        onPress: () => prompt?.onPicked("photos"),
      },
      {
        label: "Pick PDF / File",
        onPress: () => prompt?.onPicked("file"),
      },
    ],
  });
}
