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
      <AppNav role="teacher" username={profile.username} profilePhotoUrl={profile.profile_photo_url} />

      <main className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Welcome, {profile.full_name}</h1>
            <p className="text-slate-500">Manage your schedule, teaching profile, and upcoming classes.</p>
          </div>
          <Link
            href="/teacher/profile"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-500"
          >
            Edit profile
          </Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <aside className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col items-center text-center">
              <img
                src={profile.profile_photo_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.full_name || profile.username || "Teacher")}&background=6366f1&color=fff`}
                alt="Teacher profile"
                className="h-28 w-28 rounded-full object-cover ring-4 ring-indigo-100"
              />
              <h2 className="mt-4 text-xl font-semibold text-slate-900">{profile.full_name}</h2>
              <p className="mt-1 text-sm text-slate-500">{profile.teacher_teach || "Teacher"}</p>
              <div className="mt-4 w-full space-y-2 text-left text-sm text-slate-600">
                <div className="flex justify-between gap-3 border-b border-slate-100 pb-2">
                  <span>Nationality</span>
                  <span className="font-medium text-slate-800">{profile.nationality || "—"}</span>
                </div>
                <div className="flex justify-between gap-3 border-b border-slate-100 pb-2">
                  <span>Experience</span>
                  <span className="font-medium text-slate-800">{profile.years_experience ? `${profile.years_experience} years` : "—"}</span>
                </div>
              </div>
              <p className="mt-4 text-sm leading-6 text-slate-600">{profile.short_intro || "Add a short introduction to tell students about your teaching style."}</p>
            </div>
          </aside>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900">Upcoming classes</h2>
              <Link href="/teacher/availability" className="text-sm font-medium text-indigo-600 hover:text-indigo-500">
                View schedule
              </Link>
            </div>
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
        </div>
      </main>
    </div>
  );
}
