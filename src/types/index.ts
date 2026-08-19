export type UserRole = "teacher" | "student";
export type ClassroomTool = "classin" | "voov";
export type BookingStatus = "confirmed" | "cancelled" | "completed";
export type PackageType = "single" | "double" | "bulk_15";
export type PaymentStatus = "pending" | "paid" | "partial" | "waived";

export interface Profile {
  id: string;
  username: string;
  full_name: string;
  role: UserRole;
  age: number | null;
  learning_objective: string | null;
  student_level: string | null;
  teacher_teach: string | null;
  nationality: string | null;
  years_experience: number | null;
  short_intro: string | null;
  profile_photo_url: string | null;
  wechat_id: string | null;
  classin_id: string | null;
  classin_qr_url: string | null;
  voov_meeting_id: string | null;
  created_at: string;
}

export interface TeacherAvailability {
  id: string;
  teacher_id: string;
  slot_start: string;
  is_open: boolean;
}

export interface Booking {
  id: string;
  student_id: string;
  teacher_id: string;
  slot_start: string;
  duration_slots: 1 | 2;
  classroom_tool: ClassroomTool;
  status: BookingStatus;
  package_type: PackageType;
  classin_qr_url: string | null;
  classin_id: string | null;
  payment_status: PaymentStatus;
  payment_method: string | null;
  cancelled_by: string | null;
  cancel_reason: string | null;
  cancelled_at: string | null;
  late_cancel_fee: number | null;
  created_at: string;
  student?: Profile;
  teacher?: Profile;
}

export interface StudentPackage {
  id: string;
  student_id: string;
  teacher_id: string;
  total_classes: number;
  used_classes: number;
  price_per_class: number;
  payment_status: PaymentStatus;
  payment_method: string | null;
  created_at: string;
}

export interface SlotView {
  slotStart: Date;
  isOpen: boolean;
  booking: Booking | null;
}

export interface AvailabilityDraft {
  [slotIso: string]: boolean;
}
