"use client";

import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import { AppNav } from "@/components/AppNav";
import { Snackbar } from "@/components/Snackbar";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/types";

export default function TeacherProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullNameInput, setFullNameInput] = useState("");
  const [teachInput, setTeachInput] = useState("");
  const [nationalityInput, setNationalityInput] = useState("");
  const [experienceInput, setExperienceInput] = useState("");
  const [introInput, setIntroInput] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoZoom, setPhotoZoom] = useState(1.2);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [snackbar, setSnackbar] = useState<{ message: string; type: "success" | "error" } | null>(null);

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
        .select("teacher_teach, nationality, years_experience, short_intro")
        .eq("id", user.id)
        .maybeSingle();

      const data = { ...base, ...(detailData ?? {}) } as Profile;
      setProfile(data);
      setFullNameInput(data.full_name ?? "");
      setTeachInput(data.teacher_teach ?? "");
      setNationalityInput(data.nationality ?? "");
      setExperienceInput(data.years_experience?.toString() ?? "");
      setIntroInput(data.short_intro ?? "");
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
    const trimmedTeach = teachInput.trim();
    const trimmedNation = nationalityInput.trim();
    const parsedExperience = Number(experienceInput);
    const trimmedIntro = introInput.trim();

    if (!trimmedName) {
      setSnackbar({ message: "Name is required.", type: "error" });
      return;
    }
    if (!trimmedTeach) {
      setSnackbar({ message: "What teacher can teach is required.", type: "error" });
      return;
    }
    if (!trimmedNation) {
      setSnackbar({ message: "Nationality is required.", type: "error" });
      return;
    }
    if (!Number.isFinite(parsedExperience) || parsedExperience < 0) {
      setSnackbar({ message: "Years of experience is required.", type: "error" });
      return;
    }
    if (!trimmedIntro) {
      setSnackbar({ message: "A short introduction is required.", type: "error" });
      return;
    }

    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: trimmedName,
        teacher_teach: trimmedTeach,
        nationality: trimmedNation,
        years_experience: parsedExperience,
        short_intro: trimmedIntro,
        profile_photo_url: photoUrl || null,
      })
      .eq("id", profile.id);

    setSaving(false);
    if (error) {
      setSnackbar({ message: error.message, type: "error" });
      return;
    }

    setProfile({
      ...profile,
      full_name: trimmedName,
      teacher_teach: trimmedTeach,
      nationality: trimmedNation,
      years_experience: parsedExperience,
      short_intro: trimmedIntro,
      profile_photo_url: photoUrl || null,
    });
    setSnackbar({ message: "Profile saved.", type: "success" });
  }

  if (loading || !profile) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-50"><p className="text-slate-500">Loading profile...</p></div>;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <AppNav role="teacher" username={profile.username} profilePhotoUrl={profile.profile_photo_url} />

      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">Teacher profile</h1>
          <p className="text-slate-500">Add your teaching profile and photo so students can learn more about you.</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 text-center">
              <div className="mx-auto h-32 w-32 overflow-hidden rounded-full border-4 border-indigo-100 bg-slate-100">
                {photoUrl ? (
                  <img src={photoUrl} alt="Teacher profile" className="h-full w-full object-cover" style={{ transform: `scale(${photoZoom})` }} />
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

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-slate-700">What teacher can teach</label>
                <input value={teachInput} onChange={(e) => setTeachInput(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 outline-none ring-0 transition focus:border-indigo-400 focus:bg-white" placeholder="e.g. Business English, IELTS preparation" />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">Nationality</label>
                <input value={nationalityInput} onChange={(e) => setNationalityInput(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 outline-none ring-0 transition focus:border-indigo-400 focus:bg-white" placeholder="e.g. Singapore" />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">Years of experience</label>
                <input value={experienceInput} onChange={(e) => setExperienceInput(e.target.value)} type="number" min="0" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 outline-none ring-0 transition focus:border-indigo-400 focus:bg-white" placeholder="e.g. 5" />
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium text-slate-700">Teacher short intro</label>
                <textarea value={introInput} onChange={(e) => setIntroInput(e.target.value)} rows={4} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 outline-none ring-0 transition focus:border-indigo-400 focus:bg-white" placeholder="Tell students a little about your background and teaching style." />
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
