"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AvailabilityGrid } from "@/components/AvailabilityGrid";
import { AppNav } from "@/components/AppNav";
import { Snackbar } from "@/components/Snackbar";
import { slotKey } from "@/lib/time/slots";
import type { AvailabilityDraft, Booking, Profile } from "@/types";

export default function TeacherAvailabilityPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [availability, setAvailability] = useState<Record<string, boolean>>({});
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [snackbar, setSnackbar] = useState<{ message: string; type: "success" | "error" } | null>(
    null
  );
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

    const { data: availData } = await supabase
      .from("teacher_availability")
      .select("*")
      .eq("teacher_id", user.id);

    const availMap: Record<string, boolean> = {};
    availData?.forEach((row) => {
      availMap[row.slot_start] = row.is_open;
    });
    setAvailability(availMap);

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
      setSnackbar({ message: error.message, type: "error" });
      return;
    }

    const updated = { ...availability };
    Object.entries(draft).forEach(([iso, isOpen]) => {
      updated[iso] = isOpen;
    });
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

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNav role="teacher" username={profile.username} />

      <main className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Open Time</h1>
          <p className="text-slate-500">
            Drag to open or close multiple slots. Click a slot to toggle with confirmation.
          </p>
        </div>

        <AvailabilityGrid
          availability={availability}
          bookings={bookings}
          onSave={handleSave}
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
