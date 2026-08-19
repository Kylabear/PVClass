import type { Profile } from "@/types";

const BASE_PROFILE_FIELDS = "id, username, full_name, role, profile_photo_url, wechat_id";
const OPTIONAL_PROFILE_FIELDS =
  "age, learning_objective, student_level, teacher_teach, nationality, years_experience, short_intro";

export function buildFallbackProfile(userId: string, role: Profile["role"] = "student"): Profile {
  return {
    id: userId,
    username: "",
    full_name: "",
    role,
    age: null,
    learning_objective: null,
    student_level: null,
    teacher_teach: null,
    nationality: null,
    years_experience: null,
    short_intro: null,
    profile_photo_url: null,
    wechat_id: null,
    classin_id: null,
    classin_qr_url: null,
    voov_meeting_id: null,
    created_at: new Date().toISOString(),
  };
}

export async function loadProfileById(
  supabase: { from: (table: string) => any },
  userId: string,
  fallbackRole: Profile["role"] = "student"
): Promise<Profile> {
  const fallback = buildFallbackProfile(userId, fallbackRole);

  try {
    const { data, error } = await supabase
      .from("profiles")
      .select(BASE_PROFILE_FIELDS)
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.warn("Profile base lookup failed:", error.message ?? error);
      return fallback;
    }

    if (!data) {
      return fallback;
    }

    const merged: Partial<Profile> = { ...fallback, ...data } as Partial<Profile>;

    try {
      const { data: optionalData, error: optionalError } = await supabase
        .from("profiles")
        .select(OPTIONAL_PROFILE_FIELDS)
        .eq("id", userId)
        .maybeSingle();

      if (!optionalError && optionalData) {
        Object.assign(merged, optionalData);
      }
    } catch {
      // Some projects do not have the newer profile detail columns yet.
    }

    return merged as Profile;
  } catch (error) {
    console.warn("Profile lookup failed:", error);
    return fallback;
  }
}
