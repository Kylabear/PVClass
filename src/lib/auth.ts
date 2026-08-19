import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types";

export async function getSessionProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    // If the DB lookup fails (e.g., missing grants or RLS), fall back to user metadata
    console.error("profiles lookup error:", error.message || error);

    const fallback: Partial<Profile> = {
      id: user.id,
      username: (user.user_metadata as any)?.username ?? user.email?.split("@")[0] ?? "",
      full_name: (user.user_metadata as any)?.full_name ?? user.email?.split("@")[0] ?? "",
      role: ((user.user_metadata as any)?.role as Profile["role"]) ?? "student",
    };

    return fallback as Profile;
  }

  return profile as Profile | null;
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
