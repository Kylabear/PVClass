import { addDays, addMinutes, format, startOfDay } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import {
  BEIJING_TZ,
  FREE_CANCEL_HOURS,
  MIN_ADVANCE_BOOKING_HOURS,
  SCHEDULE_END_HOUR,
  SCHEDULE_START_HOUR,
  SLOT_INTERVAL_MINUTES,
} from "../constants";

export function usernameToEmail(username: string): string {
  return `${username.trim().toLowerCase()}@fluentia.local`;
}

export function emailToUsername(email: string): string {
  return email.split("@")[0] ?? email;
}

export function getBeijingNow(): Date {
  return toZonedTime(new Date(), BEIJING_TZ);
}

export function getBeijingDateKey(date: Date): string {
  return format(toZonedTime(date, BEIJING_TZ), "yyyy-MM-dd");
}

export function getSlotTimesForDay(day: Date): Date[] {
  const beijingDay = toZonedTime(day, BEIJING_TZ);
  const dayStart = startOfDay(beijingDay);
  const slots: Date[] = [];

  for (let hour = SCHEDULE_START_HOUR; hour < SCHEDULE_END_HOUR; hour++) {
    for (const minute of [0, 30]) {
      const slotBeijing = addMinutes(dayStart, hour * 60 + minute);
      if (slotBeijing.getHours() >= SCHEDULE_END_HOUR) break;
      slots.push(fromZonedTime(slotBeijing, BEIJING_TZ));
    }
  }

  return slots;
}

export function getScheduleDays(count = 14): Date[] {
  const today = getBeijingNow();
  return Array.from({ length: count }, (_, index) => addDays(today, index));
}

export function getStartOfWeek(date: Date = getBeijingNow()): Date {
  const current = toZonedTime(date, BEIJING_TZ);
  const day = current.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(startOfDay(current), diff);
}

export function getWeekDays(date: Date = getBeijingNow()): Date[] {
  const startOfWeek = getStartOfWeek(date);
  return Array.from({ length: 7 }, (_, index) => addDays(startOfWeek, index));
}

export function getScheduleDaysUntil(endDate: Date, startDate: Date = getBeijingNow()): Date[] {
  const totalDays = Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1);
  return Array.from({ length: totalDays }, (_, index) => addDays(startDate, index));
}

export function formatBeijingTime(date: Date): string {
  return format(toZonedTime(date, BEIJING_TZ), "HH:mm");
}

export function formatBeijingDate(date: Date): string {
  return format(toZonedTime(date, BEIJING_TZ), "EEE, MMM d");
}

export function formatBeijingDateTime(date: Date): string {
  return format(toZonedTime(date, BEIJING_TZ), "EEE, MMM d · HH:mm");
}

export function slotKey(date: Date): string {
  return toZonedTime(date, BEIJING_TZ).toISOString();
}

export function hoursUntilSlot(slotStart: Date): number {
  const now = new Date();
  return (slotStart.getTime() - now.getTime()) / (1000 * 60 * 60);
}

export function canBookSlot(slotStart: Date): boolean {
  return hoursUntilSlot(slotStart) > MIN_ADVANCE_BOOKING_HOURS - 0.001;
}

export function canCancelFree(slotStart: Date): boolean {
  return hoursUntilSlot(slotStart) >= FREE_CANCEL_HOURS;
}

export function isLateCancel(slotStart: Date): boolean {
  const hours = hoursUntilSlot(slotStart);
  return hours < FREE_CANCEL_HOURS && hours >= 0;
}

export function canTeacherCancel(slotStart: Date): boolean {
  return hoursUntilSlot(slotStart) >= FREE_CANCEL_HOURS;
}

export function getConsecutiveSlot(slotStart: Date): Date {
  return addMinutes(slotStart, SLOT_INTERVAL_MINUTES);
}

export { MIN_ADVANCE_BOOKING_HOURS, FREE_CANCEL_HOURS };
