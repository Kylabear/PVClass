"use client";

import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import { AppNav } from "@/components/AppNav";
import { Snackbar } from "@/components/Snackbar";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/types";

const STUDENT_LEVELS = [
  {
    value: "Foundation / Pre-A1",
    description: "Absolute beginner; understands very basic words, greetings, numbers, and simple classroom language",
  },
  {
    value: "A1 – Beginner",
    description: "Can introduce themselves, answer simple questions, and use basic everyday phrases",
  },
  {
    value: "A2 – Elementary",
    description: "Can communicate in simple everyday situations and understand basic conversations",
  },
  {
    value: "B1 – Intermediate",
    description: "Can discuss familiar topics, describe experiences, and handle many everyday situations",
  },
  {
    value: "B2 – Upper-Intermediate",
    description: "Can communicate fairly fluently and understand more complex texts and conversations",
  },
  {
    value: "C1 – Advanced",
    description: "Can communicate fluently and effectively in academic, professional, and social situations",
  },
  {
    value: "C2 – Proficient / Mastery",
    description: "Near-native ability; can understand and express very complex ideas precisely",
  },
];

export default function StudentProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullNameInput, setFullNameInput] = useState("");
  const [ageInput, setAgeInput] = useState("");
  const [objectiveInput, setObjectiveInput] = useState("");
  const [levelInput, setLevelInput] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoZoom, setPhotoZoom] = useState(1.2);
  const [saving, setSaving] = useState(false);
  const [snackbar, setSnackbar] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profileData } = await supabase
      .from("profiles")
      .select("id, username, full_name, role, profile_photo_url")
      .eq("id", user.id)
      .maybeSingle();

    if (profileData) {
      const base = profileData as Partial<Profile>;
      const { data: detailData } = await supabase
        .from("profiles")
        .select("age, learning_objective, student_level")
        .eq("id", user.id)
        .maybeSingle();

      const data = { ...base, ...(detailData ?? {}) } as Profile;
      setProfile(data);
      setFullNameInput(data.full_name ?? "");
      setAgeInput(data.age?.toString() ?? "");
      setObjectiveInput(data.learning_objective ?? "");
      setLevelInput(data.student_level ?? "");
      setPhotoUrl(data.profile_photo_url ?? "");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => setPhotoUrl(String(reader.result ?? ""));
    reader.readAsDataURL(file);
  }

  async function handleSave() {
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

    setSaving(true);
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

    setSaving(false);
    if (error) {
      setSnackbar({ message: error.message, type: "error" });
      return;
    }

    setProfile({ ...profile, full_name: trimmedName, age: parsedAge, learning_objective: trimmedObjective, student_level: trimmedLevel, profile_photo_url: photoUrl || null });
    setSnackbar({ message: "Profile saved.", type: "success" });
  }

  if (loading || !profile) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-50"><p className="text-slate-500">Loading profile...</p></div>;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNav role="student" username={profile.username} profilePhotoUrl={profile.profile_photo_url} />

      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">Student profile</h1>
          <p className="text-slate-500">Complete your details so teachers can get to know you.</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 text-center">
              <div className="mx-auto h-32 w-32 overflow-hidden rounded-full border-4 border-indigo-100 bg-slate-100">
                {photoUrl ? (
                  <img src={photoUrl} alt="Student profile" className="h-full w-full object-cover" style={{ transform: `scale(${photoZoom})` }} />
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-slate-400">Upload photo</div>
                )}
              </div>
            </div>

            <label className="block cursor-pointer rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-center text-sm font-medium text-slate-700 hover:bg-slate-100">
              Upload profile photo
              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
            </label>

            <div className="mt-4">
              <label className="mb-2 block text-sm font-medium text-slate-700">Zoom</label>
              <input
                type="range"
                min="1"
                max="2"
                step="0.1"
                value={photoZoom}
                onChange={(e) => setPhotoZoom(Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-slate-700">Name</label>
                <input value={fullNameInput} onChange={(e) => setFullNameInput(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 outline-none ring-0 transition focus:border-indigo-400 focus:bg-white" placeholder="Enter full name" />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">Age</label>
                <input value={ageInput} onChange={(e) => setAgeInput(e.target.value)} type="number" min="1" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 outline-none ring-0 transition focus:border-indigo-400 focus:bg-white" placeholder="Age" />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">Learning objective</label>
                <input value={objectiveInput} onChange={(e) => setObjectiveInput(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 outline-none ring-0 transition focus:border-indigo-400 focus:bg-white" placeholder="e.g. Improve speaking confidence" />
              </div>
            </div>

            <div className="mt-6">
              <label className="mb-3 block text-sm font-medium text-slate-700">Student level</label>
              <div className="space-y-3">
                {STUDENT_LEVELS.map((level) => (
                  <label key={level.value} className="flex gap-3 rounded-xl border border-slate-200 p-3 hover:border-indigo-300">
                    <input type="radio" name="student-level" checked={levelInput === level.value} onChange={() => setLevelInput(level.value)} className="mt-1" />
                    <div>
                      <div className="font-medium text-slate-800">{level.value}</div>
                      <div className="text-sm text-slate-600">{level.description}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button onClick={handleSave} disabled={saving} className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60">
                {saving ? "Saving..." : "Save profile"}
              </button>
            </div>
          </div>
        </div>
      </main>

      {snackbar && <Snackbar message={snackbar.message} type={snackbar.type} onClose={() => setSnackbar(null)} />}
    </div>
  );
}
