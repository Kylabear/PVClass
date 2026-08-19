"use client";

import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { AppNav } from "@/components/AppNav";
import { Snackbar } from "@/components/Snackbar";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatBeijingDateTime } from "@/lib/time/slots";
import { getStudentFee } from "@/lib/pricing";
import { BULK_PACKAGE_SIZE, RATE_BULK } from "@/lib/constants";
import type { Booking, Profile, StudentPackage } from "@/types";

const STUDENT_LEVELS = [
  {
    value: "Foundation / Pre-A1",
    description:
      "Absolute beginner; understands very basic words, greetings, numbers, and simple classroom language",
  },
  {
    value: "A1 – Beginner",
    description:
      "Can introduce themselves, answer simple questions, and use basic everyday phrases",
  },
  {
    value: "A2 – Elementary",
    description:
      "Can communicate in simple everyday situations and understand basic conversations",
  },
  {
    value: "B1 – Intermediate",
    description:
      "Can discuss familiar topics, describe experiences, and handle many everyday situations",
  },
  {
    value: "B2 – Upper-Intermediate",
    description:
      "Can communicate fairly fluently and understand more complex texts and conversations",
  },
  {
    value: "C1 – Advanced",
    description:
      "Can communicate fluently and effectively in academic, professional, and social situations",
  },
  {
    value: "C2 – Proficient / Mastery",
    description:
      "Near-native ability; can understand and express very complex ideas precisely",
  },
];

export default function StudentDashboard() {
  const { t } = useI18n();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [activePackage, setActivePackage] = useState<StudentPackage | null>(null);
  const [wechatInput, setWechatInput] = useState("");
  const [fullNameInput, setFullNameInput] = useState("");
  const [ageInput, setAgeInput] = useState("");
  const [objectiveInput, setObjectiveInput] = useState("");
  const [levelInput, setLevelInput] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [snackbar, setSnackbar] = useState<{ message: string; type: "success" | "error" } | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [savingWechat, setSavingWechat] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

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
      setFullNameInput(p.full_name ?? "");
      setAgeInput(p.age?.toString() ?? "");
      setObjectiveInput(p.learning_objective ?? "");
      setLevelInput(p.student_level ?? "");
      setPhotoUrl(p.profile_photo_url ?? "");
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

  async function handleProfilePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setPhotoUrl(String(reader.result ?? ""));
    };
    reader.readAsDataURL(file);
  }

  async function saveStudentProfile() {
    if (!profile) return;

    const trimmedName = fullNameInput.trim();
    const parsedAge = Number(ageInput);
    const trimmedObjective = objectiveInput.trim();
    const trimmedLevel = levelInput.trim();

    if (!trimmedName) {
      setSnackbar({ message: "Name is required.", type: "error" });
      return;
    }
    if (!Number.isFinite(parsedAge) || parsedAge <= 0) {
      setSnackbar({ message: "Age is required and must be greater than 0.", type: "error" });
      return;
    }
    if (!trimmedObjective) {
      setSnackbar({ message: "Learning objective is required.", type: "error" });
      return;
    }
    if (!trimmedLevel) {
      setSnackbar({ message: "Student level is required.", type: "error" });
      return;
    }

    setSavingProfile(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: trimmedName,
        age: parsedAge,
        learning_objective: trimmedObjective,
        student_level: trimmedLevel,
        profile_photo_url: photoUrl || null,
      })
      .eq("id", profile.id);

    setSavingProfile(false);
    if (error) {
      setSnackbar({ message: error.message, type: "error" });
      return;
    }

    setProfile({
      ...profile,
      full_name: trimmedName,
      age: parsedAge,
      learning_objective: trimmedObjective,
      student_level: trimmedLevel,
      profile_photo_url: photoUrl || null,
    });
    setSnackbar({ message: "Profile saved.", type: "success" });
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
      <AppNav role="student" username={profile.username} profilePhotoUrl={profile.profile_photo_url} />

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

        <section className="mb-8 rounded-2xl border border-slate-200/80 bg-white/80 p-6 shadow-sm backdrop-blur-sm">
          <div className="mb-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-600">
              Student overview
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">Profile details</h2>
          </div>

          <div className="flex flex-col gap-6 md:flex-row">
            <div className="flex w-full max-w-[180px] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="h-28 w-28 overflow-hidden rounded-full border-2 border-violet-200 bg-slate-200">
                {photoUrl ? (
                  <img src={photoUrl} alt="Student profile" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-3xl text-slate-400">
                    👤
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">Name</p>
                  <p className="mt-2 text-base font-semibold text-slate-900">
                    {profile.full_name || "Not set yet"}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">Age</p>
                  <p className="mt-2 text-base font-semibold text-slate-900">
                    {profile.age ? `${profile.age} years` : "Not set yet"}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">
                  Learning objective
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                  {profile.learning_objective || "Not set yet"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">
                  Student level
                </p>
                <p className="mt-2 text-base font-semibold text-slate-900">
                  {profile.student_level || "Not set yet"}
                </p>
              </div>
            </div>
          </div>
        </section>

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
