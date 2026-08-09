import { RATE_BULK, RATE_DOUBLE, RATE_SINGLE } from "../constants";

export type PackageType = "single" | "double" | "bulk_15";

export function getTeacherRate(packageType: PackageType): number {
  switch (packageType) {
    case "single":
      return RATE_SINGLE;
    case "double":
      return RATE_DOUBLE;
    case "bulk_15":
      return RATE_BULK;
  }
}

export function getStudentFee(packageType: PackageType, slots = 1): number {
  switch (packageType) {
    case "single":
      return RATE_SINGLE;
    case "double":
      return RATE_DOUBLE * 2;
    case "bulk_15":
      return RATE_BULK * 15;
  }
}

export function getLateCancelFee(packageType: PackageType): number {
  return getStudentFee(packageType) / 2;
}

export function getTeacherEarnings(
  bookings: Array<{ package_type: PackageType; duration_slots: number; status: string }>
): number {
  return bookings
    .filter((b) => b.status === "completed" || b.status === "confirmed")
    .reduce((total, booking) => {
      if (booking.package_type === "double" || booking.duration_slots === 2) {
        return total + RATE_DOUBLE * 2;
      }
      if (booking.package_type === "bulk_15") {
        return total + RATE_BULK;
      }
      return total + RATE_SINGLE;
    }, 0);
}
