import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Check, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DatePickerField } from "@/components/ui/date-picker";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateVehicle } from "@/lib/api";
import type { ServiceRecord, Vehicle } from "@shared/schema";
import {
  buildServiceSchedule,
  parseScheduleOverrides,
  serializeScheduleOverrides,
  type ServiceScheduleOverride,
  type ServiceScheduleSlot,
} from "@shared/service-schedule";

const STATUS_STYLES: Record<
  ServiceScheduleSlot["status"],
  { label: string; className: string }
> = {
  completed: {
    label: "Completed",
    className: "border-[#CFD9B5] bg-[#EDF1E1] text-[#55692A]",
  },
  prior: {
    label: "Prior",
    className: "border-border bg-secondary/60 text-muted-foreground",
  },
  overdue: {
    label: "Overdue",
    className: "border-[#D23026]/40 bg-[#D23026]/12 text-[#A9261E]",
  },
  due_soon: {
    label: "Due soon",
    className: "border-[#FEC868]/70 bg-[#FFF4DC] text-[#8A5A00]",
  },
  upcoming: {
    label: "Upcoming",
    className: "border-border bg-background text-muted-foreground",
  },
  skipped: {
    label: "Skipped",
    className: "border-border bg-secondary/40 text-muted-foreground line-through",
  },
};

function km(n: number) {
  return `${Math.round(n).toLocaleString("en-IN")} km`;
}

export function ServiceScheduleTab({
  vehicle,
  records,
  isOwner,
}: {
  vehicle: Vehicle;
  records: ServiceRecord[];
  isOwner: boolean;
}) {
  const queryClient = useQueryClient();
  const schedule = useMemo(
    () => buildServiceSchedule(vehicle, records),
    [vehicle, records],
  );

  const [editingSlot, setEditingSlot] = useState<ServiceScheduleSlot | null>(null);
  const [addingExtra, setAddingExtra] = useState(false);
  const [label, setLabel] = useState("");
  const [targetKm, setTargetKm] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [slotMode, setSlotMode] = useState<"active" | "completed" | "skipped">("active");
  // "__auto__" -> undefined (auto-match), "__none__" -> null (unlinked), else record ID
  const [linkedChoice, setLinkedChoice] = useState<string>("__auto__");
  const [regDateInput, setRegDateInput] = useState(vehicle.purchaseDate ?? "");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [intervalKmInput, setIntervalKmInput] = useState(String(schedule.intervalKm));
  const [intervalMonthsInput, setIntervalMonthsInput] = useState(String(schedule.intervalMonths));
  const [settingsDateInput, setSettingsDateInput] = useState(vehicle.purchaseDate ?? "");

  const saveSettingsMut = useMutation({
    mutationFn: (payload: {
      purchaseDate: string;
      serviceIntervalKm: number;
      serviceIntervalMonths: number;
    }) => updateVehicle(vehicle.id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      setSettingsOpen(false);
    },
  });

  function openSettings() {
    setSettingsDateInput(vehicle.purchaseDate ?? "");
    setIntervalKmInput(String(schedule.intervalKm));
    setIntervalMonthsInput(String(schedule.intervalMonths));
    setSettingsOpen(true);
  }

  function submitSettings(dateIso: string, kmStr: string, monthsStr: string) {
    if (!dateIso) return;
    const kmVal = Math.max(500, Math.round(Number(kmStr) || schedule.intervalKm));
    const monthsVal = Math.max(1, Math.round(Number(monthsStr) || schedule.intervalMonths));
    saveSettingsMut.mutate({
      purchaseDate: dateIso,
      serviceIntervalKm: kmVal,
      serviceIntervalMonths: monthsVal,
    });
  }

  const saveMut = useMutation({
    mutationFn: (nextOverrides: ServiceScheduleOverride[]) =>
      updateVehicle(vehicle.id, {
        serviceScheduleOverrides: serializeScheduleOverrides(nextOverrides),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      setEditingSlot(null);
      setAddingExtra(false);
    },
  });

  function openEdit(slot: ServiceScheduleSlot) {
    setAddingExtra(false);
    setEditingSlot(slot);
    setLabel(slot.label);
    setTargetKm(String(slot.targetKm));
    setDueDate(slot.dueDate);
    setNotes(slot.notes);
    setSlotMode(slot.skipped ? "skipped" : slot.manuallyCompleted ? "completed" : "active");
    setLinkedChoice(
      slot.linkedRecordOverride === null
        ? "__none__"
        : typeof slot.linkedRecordOverride === "string"
          ? slot.linkedRecordOverride
          : "__auto__",
    );
  }

  function openAddExtra() {
    setEditingSlot(null);
    setAddingExtra(true);
    setLabel("");
    setTargetKm(String((schedule.nextService?.targetKm ?? vehicle.odoKm) + schedule.intervalKm));
    setDueDate(schedule.nextService?.dueDate ?? new Date().toISOString().slice(0, 10));
    setNotes("");
    setSlotMode("active");
    setLinkedChoice("__auto__");
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const current = parseScheduleOverrides(vehicle.serviceScheduleOverrides);
    const parsedKm = Math.max(0, parseInt(targetKm, 10) || 0);
    const linkedRecordId =
      linkedChoice === "__auto__"
        ? undefined
        : linkedChoice === "__none__"
          ? null
          : linkedChoice;

    if (addingExtra) {
      const id = `custom-${Date.now().toString(36)}`;
      saveMut.mutate([
        ...current,
        {
          id,
          label: label.trim() || "Custom service",
          targetKm: parsedKm,
          dueDate: dueDate || undefined,
          notes: notes.trim() || undefined,
          skipped: slotMode === "skipped",
          completed: slotMode === "completed",
          isExtra: true,
          ...(linkedRecordId !== undefined ? { linkedRecordId } : {}),
        },
      ]);
      return;
    }

    if (!editingSlot) return;
    const filtered = current.filter((ov) => ov.id !== editingSlot.id);
    const nextEntry: ServiceScheduleOverride = {
      id: editingSlot.id,
      ...(editingSlot.isExtra ? { isExtra: true } : {}),
      label: label.trim() || undefined,
      targetKm: parsedKm,
      dueDate: dueDate || undefined,
      notes: notes.trim() || undefined,
      skipped: slotMode === "skipped",
      completed: slotMode === "completed",
      ...(linkedRecordId !== undefined ? { linkedRecordId } : {}),
    };
    saveMut.mutate([...filtered, nextEntry]);
  }

  function handleResetSlot(slot: ServiceScheduleSlot) {
    const current = parseScheduleOverrides(vehicle.serviceScheduleOverrides);
    saveMut.mutate(current.filter((ov) => ov.id !== slot.id));
  }

  if (schedule.needsPurchaseDate) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-background px-6 py-10 text-center">
        <div className="grid size-12 place-items-center rounded-xl bg-[#EDF1E1] text-[#55692A]">
          <CalendarClock className="size-5" strokeWidth={1.7} />
        </div>
        <div className="max-w-sm">
          <h3 className="rg-title text-base font-semibold text-foreground">
            Add registration / purchase date
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            We don&apos;t guess due dates from model year alone. Enter your vehicle&apos;s real registration or purchase date to activate the service schedule.
          </p>
        </div>
        {isOwner ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitSettings(regDateInput, intervalKmInput, intervalMonthsInput);
            }}
            className="mt-3 grid w-full max-w-lg gap-3 text-left sm:grid-cols-3"
          >
            <div className="grid gap-1 sm:col-span-3">
              <Label className="text-xs text-muted-foreground">
                Registration / purchase date
              </Label>
              <DatePickerField
                value={regDateInput}
                onChange={setRegDateInput}
                placeholder="Pick registration date"
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="gate-interval-km" className="text-xs text-muted-foreground">
                Interval (km)
              </Label>
              <Input
                id="gate-interval-km"
                type="number"
                min={500}
                step={500}
                value={intervalKmInput}
                onChange={(e) => setIntervalKmInput(e.target.value)}
                className="h-10 rounded-xl pg-num"
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="gate-interval-months" className="text-xs text-muted-foreground">
                Interval (months)
              </Label>
              <Input
                id="gate-interval-months"
                type="number"
                min={1}
                max={60}
                value={intervalMonthsInput}
                onChange={(e) => setIntervalMonthsInput(e.target.value)}
                className="h-10 rounded-xl pg-num"
              />
            </div>
            <div className="flex items-end">
              <Button
                type="submit"
                disabled={!regDateInput || saveSettingsMut.isPending}
                className="h-10 w-full rounded-md bg-[#FEC868] px-4 text-xs font-medium text-[#473C33] shadow-none hover:bg-[#fbd180] cursor-pointer"
              >
                <Check className="mr-1.5 size-3.5" strokeWidth={1.8} />
                {saveSettingsMut.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        ) : (
          <p className="mt-1 text-xs text-muted-foreground">
            Ask the vehicle owner to add the registration date.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-secondary/35 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-muted-foreground">
          <CalendarClock className="size-4 text-[#55692A]" strokeWidth={1.65} />
          <span>
            Anchored from{" "}
            <strong className="font-medium text-foreground pg-num">
              {schedule.anchorDate}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Every <strong className="font-medium text-foreground pg-num">{km(schedule.intervalKm)}</strong> or{" "}
            <strong className="font-medium text-foreground pg-num">{schedule.intervalMonths} mo</strong> (whichever comes first)
          </span>
          {schedule.overdueCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#A9261E]">
                {schedule.overdueCount} overdue
              </span>
            </>
          )}
        </div>

        {isOwner && (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="h-8 rounded-md bg-background px-3 text-xs font-medium cursor-pointer"
              onClick={openSettings}
            >
              <Pencil className="mr-1.5 size-3" strokeWidth={1.75} />
              Edit settings
            </Button>
            <Button
              size="sm"
              className="h-8 rounded-md bg-[#FEC868] px-3 text-xs font-medium text-[#473C33] shadow-none hover:bg-[#fbd180] cursor-pointer"
              onClick={openAddExtra}
            >
              <Plus className="mr-1 size-3.5" strokeWidth={1.8} />
              Add milestone
            </Button>
          </div>
        )}
      </div>

      {schedule.needsLastService && (
        <div className="rounded-xl border border-[#E4DDD0] bg-[#FAF7F2] px-4 py-2.5 text-xs text-muted-foreground">
          No service history yet — log your last service or mark your latest completed milestone below to set the next reminder.
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-secondary/35 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              <th className="px-4 py-3">Service</th>
              <th className="px-4 py-3">Target km</th>
              <th className="px-4 py-3">Due date</th>
              <th className="px-4 py-3">Status</th>
              {isOwner && <th className="px-4 py-3 text-right">Edit</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {schedule.slots.map((slot) => {
              const badge = STATUS_STYLES[slot.status];
              return (
                <tr
                  key={slot.id}
                  className={
                    slot.status === "overdue"
                      ? "bg-[#D23026]/[0.06]"
                      : slot.status === "skipped"
                        ? "opacity-65"
                        : ""
                  }
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground">{slot.label}</span>
                      {slot.isCustom && (
                        <span className="rounded border border-border bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {slot.isExtra ? "Custom" : "Edited"}
                        </span>
                      )}
                    </div>
                    {slot.matchedRecordTitle ? (
                      <div className="mt-0.5 text-xs text-[#55692A]">
                        Done at <span className="pg-num">{km(slot.matchedRecordKm ?? 0)}</span> ·{" "}
                        <span className="pg-num">{slot.matchedRecordDate}</span> — {slot.matchedRecordTitle}
                      </div>
                    ) : slot.manuallyCompleted ? (
                      <div className="mt-0.5 text-xs text-[#55692A]">
                        Marked completed{slot.notes ? ` · ${slot.notes}` : " (no bill linked)"}
                      </div>
                    ) : slot.notes ? (
                      <div className="mt-0.5 text-xs text-muted-foreground">{slot.notes}</div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 pg-num whitespace-nowrap text-foreground">
                    {km(slot.targetKm)}
                  </td>
                  <td className="px-4 py-3 pg-num whitespace-nowrap text-muted-foreground">
                    {slot.dueDate}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                    {slot.status === "overdue" && (
                      <div className="mt-0.5 pg-num text-[11px] text-[#A9261E]">
                        {slot.overdueReason === "both"
                          ? `${km(Math.abs(slot.remainingKm))} & ${Math.abs(slot.daysUntilDue)}d past`
                          : slot.overdueReason === "date"
                            ? `${Math.abs(slot.daysUntilDue)}d past due`
                            : `${km(Math.abs(slot.remainingKm))} past due`}
                      </div>
                    )}
                    {slot.status === "due_soon" && (
                      <div className="mt-0.5 pg-num text-[11px] text-muted-foreground">
                        {slot.daysUntilDue <= 30
                          ? `${slot.daysUntilDue}d left`
                          : `${km(slot.remainingKm)} left`}
                      </div>
                    )}
                  </td>
                  {isOwner && (
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
                        aria-label={`Edit ${slot.label}`}
                        onClick={() => openEdit(slot)}
                      >
                        <Pencil className="size-3.5" strokeWidth={1.65} />
                      </Button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Dialog
        open={Boolean(editingSlot) || addingExtra}
        onOpenChange={(open) => {
          if (!open) {
            setEditingSlot(null);
            setAddingExtra(false);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-background p-5 sm:max-w-md sm:p-6">
          <DialogHeader>
            <DialogTitle className="rg-title text-lg font-semibold">
              {addingExtra ? "Add service milestone" : `Edit ${editingSlot?.label ?? "service"}`}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Override the default km/date window (for example after warranty ends) without changing your repeating interval.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="grid gap-3.5 pt-1">
            <div className="grid gap-1.5">
              <Label htmlFor="sched-label">Label</Label>
              <Input
                id="sched-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Major post-warranty service"
                className="rounded-xl"
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="sched-km">Target km</Label>
                <Input
                  id="sched-km"
                  type="number"
                  min={0}
                  value={targetKm}
                  onChange={(e) => setTargetKm(e.target.value)}
                  className="rounded-xl pg-num"
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="sched-date">Due date</Label>
                <DatePickerField
                  id="sched-date"
                  value={dueDate}
                  onChange={setDueDate}
                  placeholder="Pick due date"
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="sched-notes">Notes</Label>
              <Input
                id="sched-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional checklist or parts note"
                className="rounded-xl"
              />
            </div>

            {records.length > 0 && (
              <div className="grid gap-1.5">
                <Label htmlFor="sched-link">Linked service record</Label>
                <Select value={linkedChoice} onValueChange={setLinkedChoice}>
                  <SelectTrigger id="sched-link" className="rounded-xl text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__auto__">Auto-match by odometer</SelectItem>
                    <SelectItem value="__none__">None (leave unmatched)</SelectItem>
                    {records.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.title} · {r.date} · {km(r.odometerKm)}
                        {r.resetsInterval === false ? " (Misc)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid gap-1.5">
              <Label>Status</Label>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { value: "active", label: "Active" },
                    { value: "completed", label: "Completed" },
                    { value: "skipped", label: "Skipped" },
                  ] as const
                ).map((opt) => {
                  const active = slotMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSlotMode(opt.value)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "border-[#55692A] bg-[#EDF1E1] text-[#55692A]"
                          : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {slotMode === "completed" && linkedChoice === "__none__" && (
                <p className="text-[11px] text-muted-foreground">
                  Marks this service done without needing a bill.
                </p>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
              {editingSlot?.isCustom ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded-md text-xs cursor-pointer"
                  disabled={saveMut.isPending}
                  onClick={() => handleResetSlot(editingSlot)}
                >
                  {editingSlot.isExtra ? (
                    <>
                      <Trash2 className="mr-1.5 size-3.5" strokeWidth={1.65} />
                      Remove
                    </>
                  ) : (
                    <>
                      <RotateCcw className="mr-1.5 size-3.5" strokeWidth={1.65} />
                      Reset default
                    </>
                  )}
                </Button>
              ) : (
                <span />
              )}

              <Button
                type="submit"
                className="h-9 rounded-md bg-[#FEC868] px-4 text-xs font-medium text-[#473C33] hover:bg-[#fbd180] cursor-pointer"
                disabled={saveMut.isPending}
              >
                <Check className="mr-1.5 size-3.5" strokeWidth={1.8} />
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-background p-5 sm:max-w-md sm:p-6">
          <DialogHeader>
            <DialogTitle className="rg-title text-lg font-medium">
              Schedule settings
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Update your registration / purchase date and default service intervals.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitSettings(settingsDateInput, intervalKmInput, intervalMonthsInput);
            }}
            className="grid gap-4 pt-2"
          >
            <div className="grid gap-1.5">
              <Label>Registration / purchase date</Label>
              <DatePickerField
                value={settingsDateInput}
                onChange={setSettingsDateInput}
                placeholder="Pick registration date"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="sched-interval-km">Service interval (km)</Label>
                <Input
                  id="sched-interval-km"
                  type="number"
                  min={500}
                  step={500}
                  value={intervalKmInput}
                  onChange={(e) => setIntervalKmInput(e.target.value)}
                  className="rounded-xl pg-num"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="sched-interval-months">Service interval (months)</Label>
                <Input
                  id="sched-interval-months"
                  type="number"
                  min={1}
                  max={60}
                  value={intervalMonthsInput}
                  onChange={(e) => setIntervalMonthsInput(e.target.value)}
                  className="rounded-xl pg-num"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={!settingsDateInput || saveSettingsMut.isPending}
                className="h-9 rounded-md bg-[#FEC868] px-4 text-xs font-medium text-[#473C33] hover:bg-[#fbd180] cursor-pointer"
              >
                <Check className="mr-1.5 size-3.5" strokeWidth={1.8} />
                {saveSettingsMut.isPending ? "Saving..." : "Save settings"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
