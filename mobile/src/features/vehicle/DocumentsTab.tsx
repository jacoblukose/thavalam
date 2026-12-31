import React, { useState } from "react";
import { ActionSheetIOS, Alert, Platform, StyleSheet, Text, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import {
  createDocument,
  deleteDocument,
  fetchDocumentFileBytes,
  parseReceiptEntry,
  updateDocument,
} from "@/api";
import type { DocumentType, UploadFileAsset, VehicleDocument } from "@/api/types";
import { DateField } from "@/components/DateField";
import { ReceiptAutoFillBanner, type AutoFillSummary } from "@/components/ReceiptAutoFillBanner";
import {
  ActionSheetModal,
  AttachmentPill,
  Badge,
  Button,
  Card,
  ChipSelector,
  EmptyState,
  ErrorBanner,
  ModalSheet,
  MoreMenuButton,
  TextField,
  triggerSuccessHaptic,
} from "@/components/ui";
import { useExpiryWindow } from "@/settings/ExpiryWindowProvider";
import { fonts, tabularNums } from "@/theme/fonts";
import { useTheme } from "@/theme/ThemeProvider";
import { getDocExpiryStatus, todayIsoDate } from "@/utils/format";
import { previewFileAsync } from "../../../modules/quick-look";
import {
  pickDocumentWithLock,
  pickReceiptFromSource,
  promptReceiptSource,
  type ReceiptSource,
} from "@/utils/receiptPicker";

const DOC_TYPES: Array<{ value: DocumentType; label: string }> = [
  { value: "insurance", label: "Insurance" },
  { value: "puc", label: "PUC" },
  { value: "warranty", label: "Warranty" },
];

function docDisplayLabel(type: string): string {
  if (type === "insurance") return "Insurance";
  if (type === "puc") return "PUC Certificate";
  if (type === "warranty") return "Warranty";
  return type;
}

export function DocumentsTab({
  vehicleId,
  documents,
  isOwner,
  isElectric = false,
}: {
  vehicleId: string;
  documents: VehicleDocument[];
  isOwner: boolean;
  isElectric?: boolean;
}) {
  const { colors } = useTheme();
  const { windowDays } = useExpiryWindow();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VehicleDocument | null>(null);
  const visibleDocTypes =
    isElectric && editing?.type !== "puc"
      ? DOC_TYPES.filter((opt) => opt.value !== "puc")
      : DOC_TYPES;
  const [docType, setDocType] = useState<DocumentType>("insurance");
  const [label, setLabel] = useState("");
  const [expiryDate, setExpiryDate] = useState(todayIsoDate());
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<UploadFileAsset | null>(null);
  const [removeExistingFile, setRemoveExistingFile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanTypePickerOpen, setScanTypePickerOpen] = useState(false);
  const [autoFillInfo, setAutoFillInfo] = useState<AutoFillSummary | null>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["documents", vehicleId] });
    void queryClient.invalidateQueries({ queryKey: ["allDocuments"] });
  };

  const saveMut = useMutation({
    mutationFn: () => {
      if (editing) {
        return updateDocument(vehicleId, editing.id, {
          type: docType,
          label: label.trim(),
          expiryDate: expiryDate.trim(),
          notes: notes.trim(),
          file: file ?? undefined,
          removeFile: removeExistingFile && !file,
        });
      }
      return createDocument(vehicleId, {
        type: docType,
        label: label.trim() || undefined,
        expiryDate: expiryDate.trim(),
        notes: notes.trim() || undefined,
        file: file ?? undefined,
      });
    },
    onSuccess: () => {
      triggerSuccessHaptic();
      invalidate();
      setModalOpen(false);
    },
  });

  const deleteMut = useMutation({
    mutationFn: (docId: string) => deleteDocument(vehicleId, docId),
    onSuccess: () => {
      triggerSuccessHaptic();
      invalidate();
    },
  });

  const openAdd = () => {
    setEditing(null);
    setDocType("insurance");
    setLabel("");
    setExpiryDate(todayIsoDate());
    setNotes("");
    setFile(null);
    setRemoveExistingFile(false);
    setError(null);
    setAutoFillInfo(null);
    setModalOpen(true);
  };

  const openEdit = (doc: VehicleDocument) => {
    setEditing(doc);
    setDocType(
      doc.type === "puc" ? "puc" : doc.type === "warranty" ? "warranty" : "insurance",
    );
    setLabel(doc.label ?? "");
    setExpiryDate(doc.expiryDate);
    setNotes(doc.notes ?? "");
    setFile(null);
    setRemoveExistingFile(false);
    setError(null);
    setAutoFillInfo(null);
    setModalOpen(true);
  };

  const handleScanDocument = async (targetType: DocumentType, source: ReceiptSource) => {
    setError(null);
    setAutoFillInfo(null);
    try {
      const asset = await pickReceiptFromSource(source);
      if (!asset) return;

      if (!modalOpen) {
        setEditing(null);
        setDocType(targetType);
        setLabel("");
        setExpiryDate("");
        setNotes("");
        setRemoveExistingFile(false);
        setModalOpen(true);
      }

      // Only attach the scanned asset after confirming it contains usable details.
      setScanning(true);

      const category =
        targetType === "puc"
          ? "pollution"
          : targetType === "warranty"
            ? "warranty"
            : "insurance";
      const parsed = await parseReceiptEntry(category, asset);
      const hasUseful = Boolean(
        parsed.fields.label || parsed.fields.expiryDate || parsed.fields.notes,
      );
      if (!hasUseful) {
        setFile(null);
        const msg =
          parsed.warnings.length > 0
            ? `No usable document details were found, so this file wasn't attached. (${parsed.warnings[0]})`
            : "No usable document details were found in this file, so it wasn't attached. Try a clearer photo or PDF, or attach manually.";
        setError(msg);
        return;
      }
      setFile(asset);
      setRemoveExistingFile(false);
      const filled: string[] = [];

      setLabel(parsed.fields.label ?? "");
      if (parsed.fields.label) filled.push("label");

      setExpiryDate(parsed.fields.expiryDate ?? "");
      if (parsed.fields.expiryDate) filled.push("expiry date");

      setNotes(parsed.fields.notes ?? "");
      if (parsed.fields.notes) filled.push("notes");

      triggerSuccessHaptic();
      setAutoFillInfo({ fields: filled, warnings: parsed.warnings });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not scan document.";
      setError(msg);
      if (!modalOpen) Alert.alert("Could not scan document", msg);
    } finally {
      setScanning(false);
    }
  };

  const pickScanSource = (targetType: DocumentType) => {
    const title =
      targetType === "puc"
        ? "Scan PUC Certificate (max 10 MB)"
        : targetType === "warranty"
          ? "Scan Warranty Certificate (max 10 MB)"
          : "Scan Insurance Policy (max 10 MB)";
    promptReceiptSource((src) => void handleScanDocument(targetType, src), title);
  };

  const promptScanDocumentType = () => {
    const scanTargets: Array<{ type: DocumentType; label: string }> = isElectric
      ? [
          { type: "insurance", label: "Insurance Policy" },
          { type: "warranty", label: "Warranty Certificate" },
        ]
      : [
          { type: "insurance", label: "Insurance Policy" },
          { type: "puc", label: "PUC Certificate" },
          { type: "warranty", label: "Warranty Certificate" },
        ];
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: "Scan Document to Auto-fill",
          message: "Select document type",
          options: [...scanTargets.map((t) => t.label), "Cancel"],
          cancelButtonIndex: scanTargets.length,
        },
        (buttonIndex) => {
          const target = scanTargets[buttonIndex]?.type ?? null;
          if (!target) return;
          window.setTimeout(() => pickScanSource(target), 260);
        },
      );
      return;
    }
    setScanTypePickerOpen(true);
  };

  const pickFromCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setError("Camera permission is required to scan documents.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setFile({
        uri: asset.uri,
        name: asset.fileName || `scan-${Date.now()}.jpg`,
        mimeType: asset.mimeType || "image/jpeg",
      });
      setError(null);
    }
  };

  const pickFromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError("Photo Library permission is required to pick documents.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setFile({
        uri: asset.uri,
        name: asset.fileName || `photo-${Date.now()}.jpg`,
        mimeType: asset.mimeType || "image/jpeg",
      });
      setError(null);
    }
  };

  const pickPdf = async () => {
    const result = await pickDocumentWithLock({
      type: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
      copyToCacheDirectory: true,
    });
    if (result && !result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setFile({
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType || "application/pdf",
      });
      setError(null);
    }
  };

  const handleOpenFile = async (doc: VehicleDocument) => {
    setOpeningId(doc.id);
    let tempFile: File | null = null;
    try {
      const { bytes, mimeType } = await fetchDocumentFileBytes(vehicleId, doc.id);
      const safeName = (doc.fileName || `document-${doc.id}.pdf`)
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .slice(0, 100);
      tempFile = new File(Paths.cache, `preview-${Date.now()}-${safeName}`);
      await tempFile.write(bytes);

      const title = doc.fileName || "Vehicle Document";
      const previewed = await previewFileAsync(tempFile.uri, title, mimeType);
      if (!previewed) {
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(tempFile.uri, {
            mimeType,
            dialogTitle: title,
          });
        } else {
          Alert.alert("Preview unavailable", "Document preview is not available on this device.");
        }
      }
    } catch (err) {
      Alert.alert("Could not open document", err instanceof Error ? err.message : "Try again.");
    } finally {
      // On Android, external ACTION_VIEW viewers may read the content:// URI asynchronously;
      // PGQuickLookModule cleans up prior preview-* cache files on next create/preview.
      if (tempFile && Platform.OS !== "android") {
        try {
          if (tempFile.exists) tempFile.delete();
        } catch {
          // ignore cache cleanup errors
        }
      }
      setOpeningId(null);
    }
  };

  const handleSave = async () => {
    if (!expiryDate.trim()) {
      setError("Expiry date is required (YYYY-MM-DD).");
      return;
    }
    setError(null);
    try {
      await saveMut.mutateAsync();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save document.");
    }
  };

  return (
    <View style={styles.container}>
      {isOwner ? (
        <View style={styles.topActions}>
          <Button label="+ Upload Doc" onPress={openAdd} style={{ flex: 1 }} />
          <Button
            label="Scan Doc"
            variant="secondary"
            loading={scanning}
            onPress={promptScanDocumentType}
            style={{ flex: 1 }}
          />
        </View>
      ) : null}

      {documents.length === 0 ? (
        <EmptyState
          illustration="docs"
          title="No documents yet"
          message={
            isOwner
              ? isElectric
                ? "Scan or upload insurance policies and warranty certificates."
                : "Scan or upload insurance policies, PUC, and warranty certificates."
              : "No documents attached."
          }
          actionLabel={isOwner ? "Upload first document" : undefined}
          onAction={isOwner ? openAdd : undefined}
        />
      ) : (
        documents.map((doc) => {
          const status = getDocExpiryStatus(doc.expiryDate, windowDays);
          return (
            <Card key={doc.id}>
              <View style={styles.row}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.title, { color: colors.text }]}>
                    {docDisplayLabel(doc.type)}
                    {doc.label ? ` • ${doc.label}` : ""}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>
                    Expires {doc.expiryDate}
                  </Text>
                </View>
                <View style={styles.rightGroup}>
                  <Badge label={status.label} tone={status.tone} />
                  {isOwner ? (
                    <MoreMenuButton
                      title={doc.label || docDisplayLabel(doc.type)}
                      options={[
                        ...(doc.fileUrl
                          ? [{ label: "View Document", onPress: () => void handleOpenFile(doc) }]
                          : []),
                        { label: "Edit Document", onPress: () => openEdit(doc) },
                        {
                          label: "Delete Document",
                          destructive: true,
                          onPress: () =>
                            Alert.alert("Delete document?", doc.label || doc.type.toUpperCase(), [
                              { text: "Cancel", style: "cancel" },
                              { text: "Delete", style: "destructive", onPress: () => deleteMut.mutate(doc.id) },
                            ]),
                        },
                      ]}
                    />
                  ) : null}
                </View>
              </View>
              {doc.notes ? <Text style={[styles.notes, { color: colors.text }]}>{doc.notes}</Text> : null}
              {doc.fileUrl ? (
                <AttachmentPill
                  label={`File: ${doc.fileName || "View attachment"}`}
                  loading={openingId === doc.id}
                  loadingLabel="Opening document..."
                  onPress={() => void handleOpenFile(doc)}
                />
              ) : null}
            </Card>
          );
        })
      )}

      <ModalSheet
        visible={modalOpen}
        title={editing ? "Edit Document" : "Add Document"}
        onClose={() => setModalOpen(false)}
      >
        <ErrorBanner message={error} />
        <ChipSelector label="Type" options={visibleDocTypes} value={docType} onChange={setDocType} />
        {!editing ? (
          <Button
            label={
              scanning
                ? "Reading document..."
                : `Auto-fill from ${docDisplayLabel(docType)} (max 10 MB)`
            }
            variant="secondary"
            loading={scanning}
            disabled={scanning}
            onPress={() => pickScanSource(docType)}
          />
        ) : null}
        <ReceiptAutoFillBanner info={autoFillInfo} />
        <TextField label="Label" value={label} onChangeText={setLabel} placeholder="e.g. Policy #12345" />
        <DateField label="Expiry Date *" value={expiryDate} onChangeText={setExpiryDate} presets="expiry" />
        <TextField label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Optional" />

        <Text style={[styles.attachLabel, { color: colors.textMuted }]}>
          {editing ? "Replace Attachment (optional)" : "Attachment (optional)"}
        </Text>
        <View style={styles.pickerRow}>
          <Button label="Camera" variant="secondary" onPress={() => { setRemoveExistingFile(false); void pickFromCamera(); }} style={styles.pickerBtn} />
          <Button label="Photos" variant="secondary" onPress={() => { setRemoveExistingFile(false); void pickFromLibrary(); }} style={styles.pickerBtn} />
          <Button label="PDF/File" variant="secondary" onPress={() => { setRemoveExistingFile(false); void pickPdf(); }} style={styles.pickerBtn} />
        </View>
        {file ? (
          <Card>
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>{file.name}</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>{file.mimeType}</Text>
          </Card>
        ) : editing?.fileUrl && !removeExistingFile ? (
          <Card style={{ gap: 8 }}>
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
              Current: {editing.fileName || "Attached file"}
            </Text>
            <Button
              label="Remove Attachment"
              variant="danger"
              onPress={() => setRemoveExistingFile(true)}
              style={{ minHeight: 36, paddingVertical: 6 }}
            />
          </Card>
        ) : removeExistingFile ? (
          <Text style={{ color: colors.textMuted, fontSize: 12 }}>
            Current attachment will be removed on save.
          </Text>
        ) : null}

        <Button
          label={editing ? "Save Changes" : "Save Document"}
          onPress={() => void handleSave()}
          loading={saveMut.isPending}
        />
      </ModalSheet>

      <ActionSheetModal
        visible={scanTypePickerOpen}
        title="Scan Document to Auto-fill"
        subtitle="Select document type"
        onClose={() => setScanTypePickerOpen(false)}
        options={[
          {
            label: "Insurance Policy",
            onPress: () => pickScanSource("insurance"),
          },
          ...(!isElectric
            ? [
                {
                  label: "PUC Certificate",
                  onPress: () => pickScanSource("puc"),
                },
              ]
            : []),
          {
            label: "Warranty Certificate",
            onPress: () => pickScanSource("warranty"),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  topActions: { flexDirection: "row", gap: 8 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 },
  rightGroup: { flexDirection: "row", alignItems: "center", gap: 4 },
  title: { fontSize: 16, fontFamily: fonts.sansSemiBold },
  meta: { fontSize: 12, fontFamily: fonts.mono, ...tabularNums },
  notes: { fontSize: 13, fontFamily: fonts.sans },
  attachLabel: { fontSize: 11, fontFamily: fonts.sansSemiBold, textTransform: "uppercase", letterSpacing: 0.5 },
  pickerRow: { flexDirection: "row", gap: 8 },
  pickerBtn: { flex: 1, minHeight: 40, paddingVertical: 8, paddingHorizontal: 8 },
});
