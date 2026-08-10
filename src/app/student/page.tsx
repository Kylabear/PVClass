"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { AppNav } from "@/components/AppNav";
import { Snackbar } from "@/components/Snackbar";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatBeijingDateTime } from "@/lib/time/slots";
import { getStudentFee } from "@/lib/pricing";
import { BULK_PACKAGE_SIZE, RATE_BULK } from "@/lib/constants";
import type { Booking, Profile, StudentPackage } from "@/types";

export default function StudentDashboard() {
  const { t } = useI18n();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [activePackage, setActivePackage] = useState<StudentPackage | null>(null);
  const [wechatInput, setWechatInput] = useState("");
  const [snackbar, setSnackbar] = useState<{ message: string; type: "success" | "error" } | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [savingWechat, setSavingWechat] = useState(false);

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

    if (profileData) {
      const p = profileData as Profile;
      setProfile(p);
      setWechatInput(p.wechat_id ?? "");
    }

    const { data: bookingData } = await supabase
      .from("bookings")
      .select("*, teacher:profiles!bookings_teacher_id_fkey(full_name)")
      .eq("student_id", user.id)
      .eq("status", "confirmed")
      .gte("slot_start", new Date().toISOString())
      .order("slot_start", { ascending: true })
      .limit(5);

    setBookings((bookingData ?? []) as Booking[]);

    const { data: packageData } = await supabase
      .from("student_packages")
      .select("*")
      .eq("student_id", user.id)
      .eq("payment_status", "paid");

    const pkg = packageData?.find((p) => p.used_classes < p.total_classes);
    setActivePackage((pkg as StudentPackage) ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function saveWechat() {
    if (!profile) return;
    setSavingWechat(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({ wechat_id: wechatInput.trim() })
      .eq("id", profile.id);

    setSavingWechat(false);
    if (error) {
      setSnackbar({ message: error.message, type: "error" });
      return;
    }
    setProfile({ ...profile, wechat_id: wechatInput.trim() });
    setSnackbar({ message: t.common.save + " ✓", type: "success" });
  }

  if (loading || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mesh">
        <p className="text-slate-500">{t.common.loading}</p>
      </div>
    );
  }

  const needsWechat = !profile.wechat_id;

  return (
    <div className="min-h-screen bg-mesh">
      <AppNav role="student" username={profile.username} />

      <main className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">
            {t.student.welcome}, {profile.full_name}
          </h1>
          <p className="text-slate-500">{t.student.subtitle}</p>
        </div>

        {needsWechat && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/80 p-5 backdrop-blur-sm">
            <h2 className="font-semibold text-amber-900">{t.student.wechatRequired}</h2>
            <p className="mt-1 text-sm text-amber-700">{t.student.wechatRequiredDesc}</p>
            <div className="mt-3 flex gap-2">
              <input
                value={wechatInput}
                onChange={(e) => setWechatInput(e.target.value)}
                placeholder={t.student.wechatPlaceholder}
                className="flex-1 rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm outline-none focus:border-violet-400"
              />
              <button
                onClick={saveWechat}
                disabled={savingWechat || !wechatInput.trim()}
                className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700"
              >
                {t.student.saveWechat}
              </button>
            </div>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-3">
          <Link
            href="/student/book"
            className="group rounded-2xl border border-slate-200/80 bg-white/80 p-6 shadow-sm backdrop-blur-sm transition-all hover:border-violet-300 hover:shadow-md"
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700 group-hover:bg-violet-600 group-hover:text-white transition-colors">
              📅
            </div>
            <h2 className="font-semibold text-slate-900">{t.student.bookNow}</h2>
            <p className="mt-2 text-sm text-slate-500">{t.student.bookNowDesc}</p>
          </Link>

          <Link
            href="/student/bookings"
            className="group rounded-2xl border border-slate-200/80 bg-white/80 p-6 shadow-sm backdrop-blur-sm transition-all hover:border-violet-300 hover:shadow-md"
          >
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              📋
            </div>
            <h2 className="font-semibold text-slate-900">{t.student.myBookings}</h2>
            <p className="mt-2 text-sm text-slate-500">{t.student.myBookingsDesc}</p>
          </Link>

          <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-white p-6 shadow-sm">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              🎁
            </div>
            <h2 className="font-semibold text-slate-900">{t.student.bulkPackage}</h2>
            <p className="mt-2 text-sm text-slate-500">{t.student.bulkPackageDesc}</p>
            {activePackage ? (
              <p className="mt-3 text-sm font-medium text-emerald-700">
                {activePackage.total_classes - activePackage.used_classes}{" "}
                {t.student.classesRemaining}
              </p>
            ) : (
              <Link
                href="/student/book?package=1"
                className="mt-3 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                {t.student.buyPackage} · ₱{getStudentFee("bulk_15")}
              </Link>
            )}
          </div>
        </div>

        <section className="mt-8 rounded-2xl border border-slate-200/80 bg-white/80 p-6 shadow-sm backdrop-blur-sm">
          <h2 className="text-lg font-semibold text-slate-900">{t.student.upcoming}</h2>
          {bookings.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">{t.student.noUpcoming}</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {bookings.map((booking) => (
                <li key={booking.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">
                      {booking.teacher?.full_name ?? "Teacher"}
                    </p>
                    <p className="text-slate-500">
                      {formatBeijingDateTime(new Date(booking.slot_start))} ·{" "}
                      {booking.duration_slots === 2 ? "50 min" : "25 min"} ·{" "}
                      {booking.classroom_tool}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                    {t.bookings.status.confirmed}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      {snackbar && (
        <Snackbar
          message={snackbar.message}
          type={snackbar.type}
          onClose={() => setSnackbar(null)}
        />
      )}
    </div>
  );
}
