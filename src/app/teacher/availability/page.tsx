"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { addDays } from "date-fns";
import { createClient } from "@/lib/supabase/client";
import { AvailabilityGrid } from "@/components/AvailabilityGrid";
import { AppNav } from "@/components/AppNav";
import { Snackbar } from "@/components/Snackbar";
import { mergeAvailabilityMaps, readStoredAvailability, writeStoredAvailability } from "@/lib/availabilityStorage";
import { formatBeijingDate, getStartOfWeek, getWeekDays } from "@/lib/time/slots";
import type { AvailabilityDraft, Booking, Profile } from "@/types";

export default function TeacherAvailabilityPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [availability, setAvailability] = useState<Record<string, boolean>>({});
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [snackbar, setSnackbar] = useState<{ message: string; type: "success" | "error" } | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [weekStart, setWeekStart] = useState(() => getStartOfWeek(new Date()));
  const scheduleDays = useMemo(() => getWeekDays(weekStart), [weekStart]);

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

    const { data: availData } = await supabase
      .from("teacher_availability")
      .select("*")
      .eq("teacher_id", user.id);

    const dbMap: Record<string, boolean> = {};
    availData?.forEach((row) => {
      dbMap[row.slot_start] = row.is_open;
    });

    const localMap = readStoredAvailability(user.id);
    const mergedMap = mergeAvailabilityMaps(localMap, dbMap);
    setAvailability(mergedMap);
    writeStoredAvailability(user.id, mergedMap);

    const { data: bookingData } = await supabase
      .from("bookings")
      .select("*, student:profiles!bookings_student_id_fkey(*)")
      .eq("teacher_id", user.id)
      .eq("status", "confirmed");

    setBookings((bookingData ?? []) as Booking[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();

    const supabase = createClient();
    const channel = supabase
      .channel("teacher-availability")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        () => loadData()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadData]);

  async function handleSave(draft: AvailabilityDraft) {
    const supabase = createClient();
    if (!profile) return;

    const rows = Object.entries(draft).map(([iso, isOpen]) => ({
      teacher_id: profile.id,
      slot_start: iso,
      is_open: isOpen,
    }));

    const { error } = await supabase.from("teacher_availability").upsert(rows, {
      onConflict: "teacher_id,slot_start",
    });

    if (error) {
      try {
        const response = await fetch("/api/teacher/availability", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(rows),
        });

        const data = await response.json().catch(() => null);
        if (!response.ok || data?.error) {
          throw new Error(data?.error ?? "Failed to save availability.");
        }
      } catch (fallbackError) {
        const message = fallbackError instanceof Error ? fallbackError.message : "Failed to save availability.";
        setSnackbar({ message, type: "error" });
        return;
      }
    }

    const updated = { ...availability };
    Object.entries(draft).forEach(([iso, isOpen]) => {
      updated[iso] = isOpen;
    });
    writeStoredAvailability(profile.id, updated);
    setAvailability(updated);
    setSnackbar({ message: "Availability saved. Students can now see your open slots.", type: "success" });
  }

  if (loading || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-slate-500">Loading schedule...</p>
      </div>
    );
  }

  const weekRangeLabel = `${formatBeijingDate(scheduleDays[0])} – ${formatBeijingDate(scheduleDays[scheduleDays.length - 1])}`;

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNav role="teacher" username={profile.username} profilePhotoUrl={profile.profile_photo_url} />

      <main className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Open Time</h1>
            <p className="text-slate-500">
              Drag to open or close multiple slots. Click a slot to toggle with confirmation.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWeekStart((current) => addDays(current, -7))}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Prev week
            </button>
            <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
              {weekRangeLabel}
            </div>
            <button
              type="button"
              onClick={() => setWeekStart((current) => addDays(current, 7))}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Next week
            </button>
          </div>
        </div>

        <AvailabilityGrid
          availability={availability}
          bookings={bookings}
          onSave={handleSave}
          days={scheduleDays}
        />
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
