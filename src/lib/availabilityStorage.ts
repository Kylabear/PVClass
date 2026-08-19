const STORAGE_KEY_PREFIX = "pvclass.teacher.availability.";

export type AvailabilityMap = Record<string, boolean>;

export function readStoredAvailability(teacherId: string): AvailabilityMap {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${teacherId}`);
    if (!raw) return {};

    const parsed = JSON.parse(raw) as Record<string, boolean> | null;
    if (!parsed || typeof parsed !== "object") return {};

    return Object.fromEntries(
      Object.entries(parsed).filter(([_, value]) => typeof value === "boolean")
    );
  } catch {
    return {};
  }
}

export function writeStoredAvailability(teacherId: string, availability: AvailabilityMap) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${teacherId}`, JSON.stringify(availability));
  } catch {
    // Ignore storage exceptions; the UI should still work without persistence fallback.
  }
}

export function mergeAvailabilityMaps(...maps: AvailabilityMap[]): AvailabilityMap {
  const merged: AvailabilityMap = {};

  maps.forEach((map) => {
    Object.entries(map).forEach(([slot, isOpen]) => {
      merged[slot] = isOpen;
    });
  });

  return merged;
}
