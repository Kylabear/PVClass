"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AppNav } from "@/components/AppNav";
import { StudentBookingGrid } from "@/components/StudentBookingGrid";
import { Snackbar } from "@/components/Snackbar";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  canBookSlot,
  formatBeijingDateTime,
  getConsecutiveSlot,
  slotKey,
} from "@/lib/time/slots";
import {
  BULK_PACKAGE_SIZE,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  RATE_BULK,
} from "@/lib/constants";
import { getStudentFee } from "@/lib/pricing";
import type { Booking, ClassroomTool, Profile, StudentPackage } from "@/types";

function BookClassContent() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const showPackage = searchParams.get("package") === "1";

  const [profile, setProfile] = useState<Profile | null>(null);
  const [teachers, setTeachers] = useState<Profile[]>([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>("");
  const [availability, setAvailability] = useState<Record<string, boolean>>({});
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [activePackage, setActivePackage] = useState<StudentPackage | null>(null);

  const [durationSlots, setDurationSlots] = useState<1 | 2>(1);
  const [selectedSlot, setSelectedSlot] = useState<Date | null>(null);
  const [classroomTool, setClassroomTool] = useState<ClassroomTool>("voov");
  const [classinId, setClassinId] = useState("");
  const [classinQr, setClassinQr] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>("bank_transfer");
  const [usePackageCredit, setUsePackageCredit] = useState(false);
  const [packagePaymentMethod, setPackagePaymentMethod] = useState("bank_transfer");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [snackbar, setSnackbar] = useState<{ message: string; type: "success" | "error" } | null>(
    null
  );

  const loadTeachers = useCallback(async () => {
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

    const { data: teacherData } = await supabase
      .from("profiles")
      .select("*")
      .eq("role", "teacher");

    const teacherList = (teacherData ?? []) as Profile[];
    setTeachers(teacherList);
    if (teacherList.length > 0) {
      setSelectedTeacherId(teacherList[0].id);
    }

    const { data: packageData } = await supabase
      .from("student_packages")
      .select("*")
      .eq("student_id", user.id)
      .eq("payment_status", "paid");

    const pkg = packageData?.find((p) => p.used_classes < p.total_classes);
    if (pkg) setActivePackage(pkg as StudentPackage);

    setLoading(false);
  }, []);

  const loadTeacherSchedule = useCallback(async (teacherId: string) => {
    const supabase = createClient();

    const { data: availData } = await supabase
      .from("teacher_availability")
      .select("*")
      .eq("teacher_id", teacherId);

    const availMap: Record<string, boolean> = {};
    availData?.forEach((row) => {
      availMap[row.slot_start] = row.is_open;
    });
    setAvailability(availMap);

    const { data: bookingData } = await supabase
      .from("bookings")
      .select("*")
      .eq("teacher_id", teacherId)
      .eq("status", "confirmed");

    setBookings((bookingData ?? []) as Booking[]);
    setSelectedSlot(null);
  }, []);

  useEffect(() => {
    loadTeachers();
  }, [loadTeachers]);

  useEffect(() => {
    if (selectedTeacherId) {
      loadTeacherSchedule(selectedTeacherId);
    }
  }, [selectedTeacherId, loadTeacherSchedule]);

  const selectedTeacher = teachers.find((t) => t.id === selectedTeacherId);

  async function handleBook() {
    if (!profile || !selectedSlot || !selectedTeacherId) return;

    if (!profile.wechat_id) {
      setSnackbar({ message: t.student.wechatRequired, type: "error" });
      return;
    }

    if (!canBookSlot(selectedSlot)) {
      setSnackbar({ message: t.book.advanceRequired, type: "error" });
      return;
    }

    if (classroomTool === "classin" && !classinId.trim() && !classinQr.trim()) {
      setSnackbar({ message: t.book.classinHint, type: "error" });
      return;
    }

    setSubmitting(true);
    const supabase = createClient();

    const packageType = usePackageCredit && activePackage ? "bulk_15" : durationSlots === 2 ? "double" : "single";
    const slotsNeeded = durationSlots;

    if (usePackageCredit && activePackage) {
      const remaining = activePackage.total_classes - activePackage.used_classes;
      if (remaining < slotsNeeded) {
        setSnackbar({ message: t.book.bookedError, type: "error" });
        setSubmitting(false);
        return;
      }
    }

    const bookingRow = {
      student_id: profile.id,
      teacher_id: selectedTeacherId,
      slot_start: slotKey(selectedSlot),
      duration_slots: durationSlots,
      classroom_tool: classroomTool,
      package_type: packageType,
      classin_id: classroomTool === "classin" ? classinId.trim() || null : null,
      classin_qr_url: classroomTool === "classin" ? classinQr.trim() || null : null,
      payment_status: usePackageCredit && activePackage ? "paid" as const : "pending" as const,
      payment_method: usePackageCredit && activePackage ? null : paymentMethod,
      package_id: usePackageCredit && activePackage ? activePackage.id : null,
      status: "confirmed" as const,
    };

    const { error } = await supabase.from("bookings").insert(bookingRow);

    if (error) {
      setSnackbar({ message: error.message, type: "error" });
      setSubmitting(false);
      return;
    }

    if (usePackageCredit && activePackage) {
      await supabase
        .from("student_packages")
        .update({ used_classes: activePackage.used_classes + slotsNeeded })
        .eq("id", activePackage.id);
    }

    setSnackbar({ message: t.book.bookedSuccess, type: "success" });
    setSelectedSlot(null);
    loadTeacherSchedule(selectedTeacherId);
    setSubmitting(false);
  }

  async function handlePurchasePackage() {
    if (!profile || !selectedTeacherId) return;

    setSubmitting(true);
    const supabase = createClient();

    const { error } = await supabase.from("student_packages").insert({
      student_id: profile.id,
      teacher_id: selectedTeacherId,
      total_classes: BULK_PACKAGE_SIZE,
      used_classes: 0,
      price_per_class: RATE_BULK,
      payment_status: "paid",
      payment_method: packagePaymentMethod,
      paid_at: new Date().toISOString(),
    });

    setSubmitting(false);
    if (error) {
      setSnackbar({ message: error.message, type: "error" });
      return;
    }

    setSnackbar({ message: t.package.success, type: "success" });
    loadTeachers();
  }

  if (loading || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mesh">
        <p className="text-slate-500">{t.common.loading}</p>
      </div>
    );
  }

  if (showPackage) {
    return (
      <div className="min-h-screen bg-mesh">
        <AppNav role="student" username={profile.username} profilePhotoUrl={profile.profile_photo_url} />
        <main className="mx-auto max-w-lg px-4 py-8">
          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-8 shadow-lg backdrop-blur-sm">
            <h1 className="text-xl font-bold text-slate-900">{t.package.title}</h1>
            <p className="mt-2 text-2xl font-bold text-emerald-600">{t.package.price}</p>
            <p className="mt-1 text-sm text-slate-500">{t.package.upfront}</p>

            <div className="mt-6">
              <label className="mb-2 block text-sm font-medium text-slate-700">
                {t.book.selectTeacher}
              </label>
              <select
                value={selectedTeacherId}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {teachers.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4">
              <p className="mb-2 text-sm font-medium text-slate-700">{t.package.purchase}</p>
              <div className="space-y-2">
                {PAYMENT_METHODS.map((method) => (
                  <label
                    key={method}
                    className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm ${
                      packagePaymentMethod === method
                        ? "border-emerald-500 bg-emerald-50"
                        : "border-slate-200"
                    }`}
                  >
                    <input
                      type="radio"
                      name="pkgPayment"
                      checked={packagePaymentMethod === method}
                      onChange={() => setPackagePaymentMethod(method)}
                    />
                    {PAYMENT_METHOD_LABELS[method]}
                  </label>
                ))}
              </div>
            </div>

            <button
              onClick={handlePurchasePackage}
              disabled={submitting}
              className="mt-6 w-full rounded-xl bg-emerald-600 py-3 font-semibold text-white hover:bg-emerald-700"
            >
              {submitting ? t.package.purchasing : `${t.student.buyPackage} · ₱${getStudentFee("bulk_15")}`}
            </button>
          </div>
        </main>
        {snackbar && (
          <Snackbar message={snackbar.message} type={snackbar.type} onClose={() => setSnackbar(null)} />
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-mesh">
      <AppNav role="student" username={profile.username} profilePhotoUrl={profile.profile_photo_url} />

      <main className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">{t.book.title}</h1>
          <p className="text-slate-500">{t.book.subtitle}</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-4 shadow-sm backdrop-blur-sm md:p-6">
            <div className="mb-4 flex flex-wrap items-center gap-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  {t.book.selectTeacher}
                </label>
                <select
                  value={selectedTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {teachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  {t.book.duration}
                </label>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setDurationSlots(1);
                      setSelectedSlot(null);
                    }}
                    className={`rounded-lg px-3 py-2 text-xs font-medium ${
                      durationSlots === 1
                        ? "bg-violet-600 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {t.book.single}
                  </button>
                  <button
                    onClick={() => {
                      setDurationSlots(2);
                      setSelectedSlot(null);
                    }}
                    className={`rounded-lg px-3 py-2 text-xs font-medium ${
                      durationSlots === 2
                        ? "bg-violet-600 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {t.book.double}
                  </button>
                </div>
              </div>
            </div>

            <StudentBookingGrid
              availability={availability}
              bookings={bookings}
              selectedSlot={selectedSlot}
              durationSlots={durationSlots}
              labels={{
                open: t.book.legendOpen,
                closed: t.book.legendClosed,
                booked: t.book.legendBooked,
                selected: t.book.legendSelected,
              }}
              onSelectSlot={setSelectedSlot}
            />
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-sm backdrop-blur-sm sticky top-24">
              {!selectedSlot ? (
                <p className="text-sm text-slate-500">{t.book.selectSlot}</p>
              ) : (
                <>
                  <p className="font-semibold text-slate-900">
                    {formatBeijingDateTime(selectedSlot)}
                  </p>
                  <p className="text-sm text-slate-500">
                    {durationSlots === 2 ? "50 min" : "25 min"}
                    {!usePackageCredit && (
                      <>
                        {" "}
                        · ₱
                        {durationSlots === 2
                          ? getStudentFee("double")
                          : getStudentFee("single")}
                      </>
                    )}
                  </p>

                  {activePackage && (
                    <label className="mt-4 flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={usePackageCredit}
                        onChange={(e) => setUsePackageCredit(e.target.checked)}
                      />
                      {t.book.usePackage} (
                      {activePackage.total_classes - activePackage.used_classes}{" "}
                      {t.student.classesRemaining})
                    </label>
                  )}

                  <div className="mt-4">
                    <p className="mb-2 text-sm font-medium text-slate-700">{t.book.classroom}</p>
                    <div className="flex gap-2">
                      {(["voov", "classin"] as const).map((tool) => (
                        <button
                          key={tool}
                          onClick={() => setClassroomTool(tool)}
                          className={`flex-1 rounded-lg py-2 text-xs font-medium ${
                            classroomTool === tool
                              ? "bg-violet-600 text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {tool === "voov" ? t.book.voov : t.book.classin}
                        </button>
                      ))}
                    </div>
                  </div>

                  {classroomTool === "voov" && selectedTeacher?.voov_meeting_id && (
                    <p className="mt-3 rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-800">
                      {t.book.voovHint}{" "}
                      <span className="font-mono font-bold">{selectedTeacher.voov_meeting_id}</span>
                    </p>
                  )}

                  {classroomTool === "classin" && (
                    <div className="mt-3 space-y-2">
                      <p className="text-xs text-slate-500">{t.book.classinHint}</p>
                      <input
                        value={classinId}
                        onChange={(e) => setClassinId(e.target.value)}
                        placeholder={t.book.classinId}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        value={classinQr}
                        onChange={(e) => setClassinQr(e.target.value)}
                        placeholder={t.book.classinQr}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  )}

                  {!usePackageCredit && (
                    <div className="mt-4">
                      <p className="mb-2 text-sm font-medium text-slate-700">{t.book.payment}</p>
                      <p className="mb-2 text-xs text-slate-400">{t.book.paymentNote}</p>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        {PAYMENT_METHODS.map((method) => (
                          <option key={method} value={method}>
                            {PAYMENT_METHOD_LABELS[method]}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <button
                    onClick={handleBook}
                    disabled={submitting}
                    className="mt-5 w-full rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 py-3 font-semibold text-white shadow-md hover:from-violet-700 hover:to-indigo-700"
                  >
                    {submitting ? t.book.confirming : t.book.confirm}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </main>

      {snackbar && (
        <Snackbar message={snackbar.message} type={snackbar.type} onClose={() => setSnackbar(null)} />
      )}
    </div>
  );
}

export default function StudentBookPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading...</div>}>
      <BookClassContent />
    </Suspense>
  );
}
