"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  formatBeijingDate,
  formatBeijingTime,
  getScheduleDays,
  getSlotTimesForDay,
  slotKey,
} from "@/lib/time/slots";
import type { AvailabilityDraft, Booking } from "@/types";

interface AvailabilityGridProps {
  availability: Record<string, boolean>;
  bookings: Booking[];
  readOnly?: boolean;
  onSave?: (draft: AvailabilityDraft) => Promise<void>;
  days?: Date[];
}

type DragMode = "open" | "close";

export function AvailabilityGrid({
  availability,
  bookings,
  readOnly = false,
  onSave,
  days: customDays,
}: AvailabilityGridProps) {
  const days = useMemo(() => customDays ?? getScheduleDays(14), [customDays]);
  const timeLabels = useMemo(() => getSlotTimesForDay(days[0]), [days]);

  const [draft, setDraft] = useState<AvailabilityDraft>({});
  const [isDragging, setIsDragging] = useState(false);
  const [dragMode, setDragMode] = useState<DragMode>("open");
  const [pendingConfirm, setPendingConfirm] = useState<AvailabilityDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const dragApplied = useRef<Set<string>>(new Set());

  const bookingsBySlot = useMemo(() => {
    const map: Record<string, Booking> = {};
    bookings.forEach((booking) => {
      if (booking.status === "confirmed") {
        map[booking.slot_start] = booking;
      }
    });
    return map;
  }, [bookings]);

  const getSlotState = useCallback(
    (slotStart: Date): "closed" | "open" | "booked" => {
      const key = slotKey(slotStart);
      if (bookingsBySlot[key]) return "booked";
      if (key in draft) return draft[key] ? "open" : "closed";
      return availability[key] ? "open" : "closed";
    },
    [availability, bookingsBySlot, draft]
  );

  const applyDrag = useCallback(
    (slotStart: Date, mode: DragMode) => {
      const key = slotKey(slotStart);
      if (bookingsBySlot[key]) return;

      setDraft((prev) => ({
        ...prev,
        [key]: mode === "open",
      }));
    },
    [bookingsBySlot]
  );

  function handleMouseDown(slotStart: Date, current: "closed" | "open" | "booked") {
    if (readOnly || current === "booked") return;

    const mode: DragMode = current === "open" ? "close" : "open";
    setDragMode(mode);
    setIsDragging(true);
    dragApplied.current = new Set();
    applyDrag(slotStart, mode);
    dragApplied.current.add(slotKey(slotStart));
  }

  function handleMouseEnter(slotStart: Date) {
    if (!isDragging || readOnly) return;
    const key = slotKey(slotStart);
    if (dragApplied.current.has(key)) return;
    dragApplied.current.add(key);
    applyDrag(slotStart, dragMode);
  }

  function handleMouseUp() {
    setIsDragging(false);
    dragApplied.current.clear();
  }

  function handleSlotClick(slotStart: Date, current: "closed" | "open" | "booked") {
    if (readOnly || current === "booked" || isDragging) return;

    const key = slotKey(slotStart);
    const nextOpen = current !== "open";
    setPendingConfirm({ [key]: nextOpen });
  }

  async function confirmPendingChange() {
    if (!pendingConfirm) return;

    const merged = { ...draft, ...pendingConfirm };
    setDraft(merged);
    setPendingConfirm(null);

    if (onSave) {
      setSaving(true);
      try {
        await onSave(merged);
        setDraft({});
      } finally {
        setSaving(false);
      }
    }
  }

  async function handleSaveAll() {
    if (!onSave || Object.keys(draft).length === 0) return;

    setSaving(true);
    try {
      await onSave(draft);
      setDraft({});
    } finally {
      setSaving(false);
    }
  }

  const cellClass = (state: "closed" | "open" | "booked") => {
    if (state === "booked") return "bg-indigo-600 text-white cursor-default";
    if (state === "open") return "bg-emerald-100 text-emerald-800 hover:bg-emerald-200";
    return "bg-slate-100 text-slate-400 hover:bg-slate-200";
  };

  return (
    <div onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3 text-xs">
          <span className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 rounded bg-emerald-100" /> Open
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 rounded bg-slate-100" /> Closed
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 rounded bg-indigo-600" /> Booked
          </span>
        </div>

        {!readOnly && Object.keys(draft).length > 0 && (
          <button
            onClick={handleSaveAll}
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {saving ? "Saving..." : `Save changes (${Object.keys(draft).length})`}
          </button>
        )}
      </div>

      <div className="grid-scroll overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full table-fixed border-separate border-spacing-1 text-[11px]">
          <thead className="sticky top-0 z-10 bg-slate-50">
            <tr>
              <th className="sticky left-0 z-20 w-[72px] border-b border-r border-slate-200 bg-slate-50 px-2 py-2 text-left font-semibold sm:w-[78px]">
                Time
              </th>
              {days.map((day) => (
                <th
                  key={day.toISOString()}
                  className="w-[88px] min-w-[88px] border-b border-slate-200 px-0.5 py-2 font-medium text-slate-600 sm:w-[92px] sm:min-w-[92px] md:w-[96px] md:min-w-[96px]"
                >
                  <div className="flex h-[52px] w-full flex-col items-center justify-center text-center">
                    <div className="font-semibold text-slate-800">{formatBeijingDate(day)}</div>
                    <div className="text-[9px] text-slate-500">{day.toLocaleDateString("en-US", { weekday: "short" })}</div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {timeLabels.map((timeSlot) => (
              <tr key={timeSlot.toISOString()}>
                <td className="sticky left-0 z-10 w-[72px] border-r border-slate-200 bg-white px-2 py-1.5 font-medium whitespace-nowrap sm:w-[78px]">
                  {formatBeijingTime(timeSlot)}
                </td>
                {days.map((day) => {
                  const daySlots = getSlotTimesForDay(day);
                  const slotStart = daySlots.find(
                    (slot) => formatBeijingTime(slot) === formatBeijingTime(timeSlot)
                  ) ?? daySlots[0];

                  if (!slotStart) return <td key={`${day.toISOString()}-${timeSlot.toISOString()}`} className="p-0" />;

                  const state = getSlotState(slotStart);
                  const booking = bookingsBySlot[slotKey(slotStart)];

                  return (
                    <td key={slotStart.toISOString()} className="p-0">
                      <button
                        type="button"
                        disabled={readOnly || state === "booked"}
                        onMouseDown={() => handleMouseDown(slotStart, state)}
                        onMouseEnter={() => handleMouseEnter(slotStart)}
                        onClick={() => handleSlotClick(slotStart, state)}
                        title={
                          booking
                            ? booking.student?.full_name ?? "Booked"
                            : state === "open"
                              ? "Open slot"
                              : "Closed slot"
                        }
                        className={`slot-cell h-9 w-[88px] rounded-md text-[10px] font-medium sm:w-[92px] md:w-[96px] ${cellClass(state)}`}
                      >
                        {booking ? (
                          <span className="block truncate px-0.5">
                            {booking.student?.full_name?.split(" ")[0] ?? "Booked"}
                          </span>
                        ) : state === "open" ? (
                          "Open"
                        ) : (
                          "—"
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!readOnly && (
        <p className="mt-3 text-xs text-slate-500">
          Drag across slots to open/close multiple times, click a single slot to toggle with
          confirmation. All times are Beijing (UTC+8).
        </p>
      )}

      {pendingConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">Confirm slot change</h3>
            <p className="mt-2 text-sm text-slate-600">
              {Object.values(pendingConfirm)[0]
                ? "Open this time slot for students?"
                : "Close this time slot?"}
            </p>
            <div className="mt-5 flex gap-3">
              <button
                onClick={() => setPendingConfirm(null)}
                className="flex-1 rounded-lg border border-slate-300 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                onClick={confirmPendingChange}
                className="flex-1 rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white"
              >
                Confirm &amp; Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
