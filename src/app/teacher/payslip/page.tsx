"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AppNav } from "@/components/AppNav";
import { getTeacherEarnings } from "@/lib/pricing";
import { formatBeijingDateTime } from "@/lib/time/slots";
import { RATE_DOUBLE, RATE_SINGLE, RATE_BULK } from "@/lib/constants";
import type { Booking, Profile } from "@/types";

function getBookingEarning(booking: Booking): number {
  if (booking.status === "cancelled") return 0;
  if (booking.package_type === "double" || booking.duration_slots === 2) {
    return RATE_DOUBLE * 2;
  }
  if (booking.package_type === "bulk_15") {
    return RATE_BULK;
  }
  return RATE_SINGLE;
}

export default function TeacherPayslipPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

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
      .select("*, student:profiles!bookings_student_id_fkey(full_name)")
      .eq("teacher_id", user.id)
      .in("status", ["confirmed", "completed"])
      .order("slot_start", { ascending: false });

    setBookings((bookingData ?? []) as Booking[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();

    const supabase = createClient();
    const channel = supabase
      .channel("teacher-payslip")
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, () =>
        loadData()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadData]);

  const stats = useMemo(() => {
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const upcoming = bookings.filter(
      (b) => b.status === "confirmed" && new Date(b.slot_start) >= now
    );
    const completed = bookings.filter((b) => b.status === "completed");
    const thisWeek = bookings.filter(
      (b) =>
        (b.status === "confirmed" || b.status === "completed") &&
        new Date(b.slot_start) >= weekAgo
    );

    const totalEarnings = getTeacherEarnings(bookings);
    const upcomingEarnings = upcoming.reduce((sum, b) => sum + getBookingEarning(b), 0);
    const weekEarnings = thisWeek.reduce((sum, b) => sum + getBookingEarning(b), 0);
    const completedEarnings = completed.reduce((sum, b) => sum + getBookingEarning(b), 0);

    return {
      totalEarnings,
      upcomingEarnings,
      weekEarnings,
      completedEarnings,
      upcomingCount: upcoming.length,
      completedCount: completed.length,
    };
  }, [bookings]);

  if (loading || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-slate-500">Loading payslip...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNav role="teacher" username={profile.username} profilePhotoUrl={profile.profile_photo_url} />

      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">Payslip</h1>
          <p className="text-slate-500">Real-time earnings tracker · Beijing time</p>
        </div>

        <div className="mb-6 rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-600 to-violet-700 p-6 text-white shadow-lg">
          <p className="text-sm opacity-80">Total earnings (confirmed + completed)</p>
          <p className="mt-1 text-4xl font-bold">₱{stats.totalEarnings.toLocaleString()}</p>
          <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
            <div>
              <p className="opacity-70">This week</p>
              <p className="font-semibold">₱{stats.weekEarnings.toLocaleString()}</p>
            </div>
            <div>
              <p className="opacity-70">Upcoming</p>
              <p className="font-semibold">₱{stats.upcomingEarnings.toLocaleString()}</p>
            </div>
            <div>
              <p className="opacity-70">Completed</p>
              <p className="font-semibold">₱{stats.completedEarnings.toLocaleString()}</p>
            </div>
          </div>
        </div>

        <div className="mb-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs text-slate-500">Single (25 min)</p>
            <p className="text-lg font-bold text-slate-900">₱{RATE_SINGLE}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs text-slate-500">Double (50 min)</p>
            <p className="text-lg font-bold text-slate-900">
              ₱{RATE_DOUBLE} × 2 = ₱{RATE_DOUBLE * 2}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs text-slate-500">Bulk package (per class)</p>
            <p className="text-lg font-bold text-slate-900">₱{RATE_BULK}</p>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Earnings breakdown</h2>
          {bookings.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No classes recorded yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {bookings.map((booking) => {
                const earning = getBookingEarning(booking);
                return (
                  <li
                    key={booking.id}
                    className="flex items-center justify-between py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        {booking.student?.full_name ?? "Student"}
                      </p>
                      <p className="text-slate-500">
                        {formatBeijingDateTime(new Date(booking.slot_start))} ·{" "}
                        {booking.duration_slots === 2 ? "50 min" : "25 min"} ·{" "}
                        {booking.package_type.replace("_", " ")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-emerald-700">+₱{earning}</p>
                      <span
                        className={`text-xs ${
                          booking.status === "completed"
                            ? "text-slate-500"
                            : "text-indigo-600"
                        }`}
                      >
                        {booking.status}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
