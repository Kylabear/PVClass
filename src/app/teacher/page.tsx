import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AppNav } from "@/components/AppNav";
import { formatBeijingDateTime } from "@/lib/time/slots";
import type { Booking } from "@/types";

export default async function TeacherDashboard() {
  const profile = await requireRole("teacher");
  const supabase = await createClient();

  const { data: upcomingBookings } = await supabase
    .from("bookings")
    .select("*, student:profiles!bookings_student_id_fkey(full_name, wechat_id)")
    .eq("teacher_id", profile.id)
    .eq("status", "confirmed")
    .gte("slot_start", new Date().toISOString())
    .order("slot_start", { ascending: true })
    .limit(10);

  const bookings = (upcomingBookings ?? []) as Booking[];

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNav role="teacher" username={profile.username} />

      <main className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">Welcome, {profile.full_name}</h1>
          <p className="text-slate-500">Manage your schedule, classes, and earnings.</p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Link
            href="/teacher/availability"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-indigo-300"
          >
            <h2 className="font-semibold text-slate-900">Open Time</h2>
            <p className="mt-2 text-sm text-slate-500">
              Set your availability on the weekly grid.
            </p>
          </Link>

          <Link
            href="/teacher/cancel"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-indigo-300"
          >
            <h2 className="font-semibold text-slate-900">Cancel Class</h2>
            <p className="mt-2 text-sm text-slate-500">
              Cancel single or multiple classes with a reason.
            </p>
          </Link>

          <Link
            href="/teacher/payslip"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-indigo-300"
          >
            <h2 className="font-semibold text-slate-900">Payslip</h2>
            <p className="mt-2 text-sm text-slate-500">Track your real-time earnings.</p>
          </Link>
        </div>

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Upcoming classes</h2>
          {bookings.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No upcoming confirmed classes.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {bookings.map((booking) => (
                <li key={booking.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">
                      {booking.student?.full_name ?? "Student"}
                    </p>
                    <p className="text-slate-500">
                      {formatBeijingDateTime(new Date(booking.slot_start))} ·{" "}
                      {booking.duration_slots === 2 ? "50 min" : "25 min"} ·{" "}
                      {booking.classroom_tool}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                    Confirmed
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
