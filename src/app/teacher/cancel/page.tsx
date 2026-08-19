"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AppNav } from "@/components/AppNav";
import { Snackbar } from "@/components/Snackbar";
import { canTeacherCancel, formatBeijingDateTime } from "@/lib/time/slots";
import type { Booking, Profile } from "@/types";

export default function TeacherCancelPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [cancelReason, setCancelReason] = useState("");
  const [showModal, setShowModal] = useState(false);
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
      .select("*, student:profiles!bookings_student_id_fkey(full_name, wechat_id)")
      .eq("teacher_id", user.id)
      .eq("status", "confirmed")
      .gte("slot_start", new Date().toISOString())
      .order("slot_start", { ascending: true });

    setBookings((bookingData ?? []) as Booking[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const cancellable = bookings.filter((b) => canTeacherCancel(new Date(b.slot_start)));

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAll() {
    if (selectedIds.size === cancellable.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(cancellable.map((b) => b.id)));
    }
  }

  async function handleCancel() {
    if (!profile || selectedIds.size === 0 || !cancelReason.trim()) return;

    setSubmitting(true);
    const supabase = createClient();
    const now = new Date().toISOString();

    const count = selectedIds.size;
    const { error } = await supabase
      .from("bookings")
      .update({
        status: "cancelled",
        cancelled_by: profile.id,
        cancel_reason: cancelReason.trim(),
        cancelled_at: now,
      })
      .in("id", Array.from(selectedIds));

    setSubmitting(false);

    if (error) {
      setSnackbar({ message: error.message, type: "error" });
      return;
    }

    setShowModal(false);
    setSelectedIds(new Set());
    setCancelReason("");
    setSnackbar({
      message: `${count} class(es) cancelled. Student(s) will be notified.`,
      type: "success",
    });
    loadData();
  }

  if (loading || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-slate-500">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNav role="teacher" username={profile.username} profilePhotoUrl={profile.profile_photo_url} />

      <main className="mx-auto max-w-3xl px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Cancel Class</h1>
          <p className="text-slate-500">
            Cancel up to 3 hours before class time. Provide a reason — the student will be notified.
          </p>
        </div>

        <div className="mb-4 flex items-center justify-between">
          <button
            onClick={selectAll}
            className="text-sm text-indigo-600 hover:underline"
            disabled={cancellable.length === 0}
          >
            {selectedIds.size === cancellable.length ? "Deselect all" : "Select all cancellable"}
          </button>
          {selectedIds.size > 0 && (
            <button
              onClick={() => setShowModal(true)}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              Cancel selected ({selectedIds.size})
            </button>
          )}
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {cancellable.length === 0 ? (
            <p className="text-sm text-slate-500">
              No cancellable upcoming classes. Classes within 3 hours of start time cannot be
              cancelled here.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {cancellable.map((booking) => (
                <li key={booking.id} className="flex items-start gap-3 py-4">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(booking.id)}
                    onChange={() => toggleSelect(booking.id)}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <p className="font-medium text-slate-900">
                      {booking.student?.full_name ?? "Student"}
                    </p>
                    <p className="text-sm text-slate-500">
                      {formatBeijingDateTime(new Date(booking.slot_start))} ·{" "}
                      {booking.duration_slots === 2 ? "50 min" : "25 min"} ·{" "}
                      {booking.classroom_tool}
                    </p>
                    {booking.student?.wechat_id && (
                      <p className="mt-1 text-xs text-slate-400">
                        WeChat: {booking.student.wechat_id}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {bookings.length > cancellable.length && (
            <p className="mt-4 text-xs text-amber-600">
              {bookings.length - cancellable.length} class(es) are within 3 hours and cannot be
              cancelled.
            </p>
          )}
        </section>
      </main>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">Confirm cancellation</h3>
            <p className="mt-2 text-sm text-slate-600">
              Cancelling {selectedIds.size} class(es). The student will receive your reason.
            </p>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Reason for cancellation..."
              rows={3}
              className="mt-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-400"
            />
            <div className="mt-5 flex gap-3">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 rounded-lg border border-slate-300 py-2 text-sm"
              >
                Back
              </button>
              <button
                onClick={handleCancel}
                disabled={submitting || !cancelReason.trim()}
                className="flex-1 rounded-lg bg-red-600 py-2 text-sm font-semibold text-white"
              >
                Confirm cancel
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
