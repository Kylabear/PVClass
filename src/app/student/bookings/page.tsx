"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AppNav } from "@/components/AppNav";
import { Snackbar } from "@/components/Snackbar";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  canCancelFree,
  formatBeijingDateTime,
  isLateCancel,
} from "@/lib/time/slots";
import { getLateCancelFee } from "@/lib/pricing";
import type { Booking, Profile } from "@/types";

export default function StudentBookingsPage() {
  const { t } = useI18n();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [cancelReason, setCancelReason] = useState("");
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [snackbar, setSnackbar] = useState<{ message: string; type: "success" | "error" } | null>(
    null
  );

  const loadData = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profileData } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();
    if (profileData) setProfile(profileData as Profile);

    const { data: bookingData } = await supabase
      .from("bookings")
      .select("*, teacher:profiles!bookings_teacher_id_fkey(full_name)")
      .eq("student_id", user.id)
      .order("slot_start", { ascending: false });

    setBookings((bookingData ?? []) as Booking[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const upcoming = bookings.filter(
    (b) => b.status === "confirmed" && new Date(b.slot_start) >= new Date()
  );
  const past = bookings.filter(
    (b) => b.status !== "confirmed" || new Date(b.slot_start) < new Date()
  );

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleCancel() {
    if (!profile || selectedIds.size === 0 || !cancelReason.trim()) return;

    setSubmitting(true);
    const supabase = createClient();
    const now = new Date().toISOString();

    for (const id of selectedIds) {
      const booking = bookings.find((b) => b.id === id);
      if (!booking) continue;

      const slotStart = new Date(booking.slot_start);
      const lateFee = isLateCancel(slotStart)
        ? getLateCancelFee(booking.package_type)
        : null;

      await supabase
        .from("bookings")
        .update({
          status: "cancelled",
          cancelled_by: profile.id,
          cancel_reason: cancelReason.trim(),
          cancelled_at: now,
          late_cancel_fee: lateFee,
        })
        .eq("id", id);
    }

    setSubmitting(false);
    setShowCancelModal(false);
    setSelectedIds(new Set());
    setCancelReason("");
    setSnackbar({ message: t.bookings.cancelledSuccess, type: "success" });
    loadData();
  }

  function renderBookingRow(booking: Booking, selectable: boolean) {
    const slotStart = new Date(booking.slot_start);
    const isFree = canCancelFree(slotStart);
    const isLate = isLateCancel(slotStart);

    return (
      <li
        key={booking.id}
        className={`flex items-start gap-3 py-4 ${selectable ? "border-b border-slate-100" : "opacity-70"}`}
      >
        {selectable && (
          <input
            type="checkbox"
            checked={selectedIds.has(booking.id)}
            onChange={() => toggleSelect(booking.id)}
            className="mt-1"
          />
        )}
        <div className="flex-1">
          <p className="font-medium text-slate-900">
            {booking.teacher?.full_name ?? "Teacher"}
          </p>
          <p className="text-sm text-slate-500">
            {formatBeijingDateTime(slotStart)} ·{" "}
            {booking.duration_slots === 2 ? "50 min" : "25 min"} · {booking.classroom_tool}
          </p>
          {booking.cancel_reason && (
            <p className="mt-1 text-xs text-slate-400">
              {t.bookings.reason}: {booking.cancel_reason}
            </p>
          )}
        </div>
        <div className="text-right">
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              booking.status === "confirmed"
                ? "bg-emerald-50 text-emerald-700"
                : booking.status === "cancelled"
                  ? "bg-red-50 text-red-700"
                  : "bg-slate-100 text-slate-600"
            }`}
          >
            {t.bookings.status[booking.status]}
          </span>
          {selectable && isLate && (
            <p className="mt-1 text-xs text-amber-600">{t.bookings.lateCancelAmount}</p>
          )}
          {selectable && isFree && (
            <p className="mt-1 text-xs text-emerald-600">{t.bookings.freeCancel}</p>
          )}
        </div>
      </li>
    );
  }

  if (loading || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mesh">
        <p className="text-slate-500">{t.common.loading}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-mesh">
      <AppNav role="student" username={profile.username} profilePhotoUrl={profile.profile_photo_url} />

      <main className="mx-auto max-w-3xl px-4 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{t.bookings.title}</h1>
            <p className="text-sm text-slate-500">{t.bookings.subtitle}</p>
          </div>
          {selectedIds.size > 0 && (
            <button
              onClick={() => setShowCancelModal(true)}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              {t.bookings.cancelSelected} ({selectedIds.size})
            </button>
          )}
        </div>

        <section className="rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-sm backdrop-blur-sm">
          <h2 className="font-semibold text-slate-900">{t.bookings.upcoming}</h2>
          {upcoming.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">{t.bookings.noBookings}</p>
          ) : (
            <ul className="mt-2">{upcoming.map((b) => renderBookingRow(b, true))}</ul>
          )}
        </section>

        {past.length > 0 && (
          <section className="mt-6 rounded-2xl border border-slate-200/80 bg-white/60 p-6 shadow-sm">
            <h2 className="font-semibold text-slate-700">{t.bookings.past}</h2>
            <ul className="mt-2">{past.map((b) => renderBookingRow(b, false))}</ul>
          </section>
        )}
      </main>

      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">{t.bookings.confirmCancel}</h3>
            <p className="mt-2 text-sm text-amber-700">{t.bookings.rescheduleHint}</p>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder={t.bookings.reasonPlaceholder}
              rows={3}
              className="mt-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-violet-400"
            />
            <div className="mt-5 flex gap-3">
              <button
                onClick={() => setShowCancelModal(false)}
                className="flex-1 rounded-lg border border-slate-300 py-2 text-sm"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={handleCancel}
                disabled={submitting || !cancelReason.trim()}
                className="flex-1 rounded-lg bg-red-600 py-2 text-sm font-semibold text-white"
              >
                {t.bookings.confirmCancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {snackbar && (
        <Snackbar message={snackbar.message} type={snackbar.type} onClose={() => setSnackbar(null)} />
      )}
    </div>
  );
}
