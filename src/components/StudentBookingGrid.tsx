"use client";

import { useMemo } from "react";
import {
  formatBeijingDate,
  formatBeijingTime,
  getScheduleDays,
  getSlotTimesForDay,
  slotKey,
  canBookSlot,
  getConsecutiveSlot,
} from "@/lib/time/slots";
import type { Booking } from "@/types";

interface StudentBookingGridProps {
  availability: Record<string, boolean>;
  bookings: Booking[];
  selectedSlot: Date | null;
  durationSlots: 1 | 2;
  labels: {
    open: string;
    closed: string;
    booked: string;
    selected: string;
  };
  onSelectSlot: (slot: Date) => void;
  days?: Date[];
}

export function StudentBookingGrid({
  availability,
  bookings,
  selectedSlot,
  durationSlots,
  labels,
  onSelectSlot,
  days: customDays,
}: StudentBookingGridProps) {
  const days = useMemo(() => customDays ?? getScheduleDays(14), [customDays]);
  const timeLabels = useMemo(() => getSlotTimesForDay(days[0]), [days]);

  const bookingsBySlot = useMemo(() => {
    const map: Record<string, Booking> = {};
    bookings.forEach((booking) => {
      if (booking.status === "confirmed") {
        map[booking.slot_start] = booking;
        if (booking.duration_slots === 2) {
          map[slotKey(getConsecutiveSlot(new Date(booking.slot_start)))] = booking;
        }
      }
    });
    return map;
  }, [bookings]);

  function getSlotState(slotStart: Date): "closed" | "open" | "booked" | "tooSoon" | "selected" {
    const key = slotKey(slotStart);
    if (selectedSlot && slotKey(selectedSlot) === key) return "selected";
    if (selectedSlot && durationSlots === 2 && slotKey(getConsecutiveSlot(selectedSlot)) === key) {
      return "selected";
    }
    if (bookingsBySlot[key]) return "booked";
    if (!availability[key]) return "closed";
    if (!canBookSlot(slotStart)) return "tooSoon";
    if (durationSlots === 2) {
      const nextKey = slotKey(getConsecutiveSlot(slotStart));
      if (!availability[nextKey] || bookingsBySlot[nextKey] || !canBookSlot(getConsecutiveSlot(slotStart))) {
        return "closed";
      }
    }
    return "open";
  }

  const cellClass = (state: ReturnType<typeof getSlotState>) => {
    switch (state) {
      case "selected":
        return "bg-violet-600 text-white ring-2 ring-violet-300 cursor-pointer";
      case "booked":
        return "bg-indigo-600/90 text-white cursor-default";
      case "open":
        return "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 cursor-pointer";
      case "tooSoon":
        return "bg-amber-50 text-amber-600 cursor-not-allowed";
      default:
        return "bg-slate-100 text-slate-400 cursor-not-allowed";
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-3 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded bg-emerald-100" /> {labels.open}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded bg-slate-100" /> {labels.closed}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded bg-indigo-600" /> {labels.booked}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded bg-violet-600" /> {labels.selected}
        </span>
      </div>

      <div className="grid-scroll overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/80 shadow-sm backdrop-blur-sm">
        <table className="min-w-full table-fixed border-separate border-spacing-1 text-[11px]">
          <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur">
            <tr>
              <th className="sticky left-0 z-20 w-[72px] border-b border-r border-slate-200 bg-slate-50/95 px-2 py-2 text-left font-semibold sm:w-[78px]">
                Time
              </th>
              {days.map((day) => (
                <th
                  key={day.toISOString()}
                  className="w-[88px] min-w-[88px] border-b border-slate-200 px-0.5 py-2 font-medium text-slate-600 sm:w-[92px] sm:min-w-[92px] md:w-[96px] md:min-w-[96px]"
                >
                  <div className="flex h-[52px] w-full flex-col items-center justify-center text-center">
                    <span className="font-semibold text-slate-800">{formatBeijingDate(day)}</span>
                    <span className="text-[9px] text-slate-500">
                      {day.toLocaleDateString("en-US", { weekday: "short" })}
                    </span>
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
                  const slotStart =
                    daySlots.find(
                      (slot) => formatBeijingTime(slot) === formatBeijingTime(timeSlot)
                    ) ?? daySlots[0];

                  const state = getSlotState(slotStart);
                  const isClickable = state === "open" || state === "selected";

                  return (
                    <td key={`${day.toISOString()}-${slotStart.toISOString()}`} className="p-0">
                      <button
                        type="button"
                        disabled={!isClickable}
                        onClick={() => isClickable && onSelectSlot(slotStart)}
                        className={`slot-cell h-9 w-[88px] rounded-md text-[10px] font-medium transition-all sm:w-[92px] md:w-[96px] ${cellClass(state)}`}
                      >
                        {state === "booked"
                          ? "●"
                          : state === "selected"
                            ? "✓"
                            : state === "open"
                              ? "+"
                              : "—"}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
