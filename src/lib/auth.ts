import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadProfileById } from "@/lib/profile";
import type { Profile, UserRole } from "@/types";

export async function getSessionProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const fallbackRole = ((user.user_metadata as any)?.role as Profile["role"]) ?? "student";
  const profile = await loadProfileById(supabase, user.id, fallbackRole);

  if (!profile.username && user.email) {
    profile.username = user.email.split("@")[0] ?? "";
  }
  if (!profile.full_name) {
    profile.full_name = (user.user_metadata as any)?.full_name ?? user.email?.split("@")[0] ?? "";
  }

  return profile;
}

export async function requireRole(role: UserRole): Promise<Profile> {
  const profile = await getSessionProfile();

  if (!profile) {
    redirect("/login");
  }

  if (profile.role !== role) {
    redirect(profile.role === "teacher" ? "/teacher" : "/student");
  }

  return profile;
}

export async function requireAuth(): Promise<Profile> {
  const profile = await getSessionProfile();

  if (!profile) {
    redirect("/login");
  }

  return profile;
}
