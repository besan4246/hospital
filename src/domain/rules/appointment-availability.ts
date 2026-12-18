import type { AppointmentSlot } from "../models/appointment-slot";

export const BOOKING_WINDOW_DAYS = 14;

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function isValidDate(date: Date): boolean {
  return Number.isFinite(date.getTime());
}

function localCalendarDay(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

export function isBookableAppointment(
  slot: AppointmentSlot,
  now: Date = new Date(),
): boolean {
  if (
    !isValidDate(now) ||
    !isValidDate(slot.startsAt) ||
    !isValidDate(slot.endsAt) ||
    slot.status !== "available" ||
    slot.startsAt.getTime() <= now.getTime() ||
    slot.endsAt.getTime() <= slot.startsAt.getTime()
  ) {
    return false;
  }

  const daysFromToday =
    (localCalendarDay(slot.startsAt) - localCalendarDay(now)) /
    MILLISECONDS_PER_DAY;

  return daysFromToday >= 0 && daysFromToday <= BOOKING_WINDOW_DAYS;
}

export function getAvailableAppointments(
  slots: readonly AppointmentSlot[],
  now: Date = new Date(),
): AppointmentSlot[] {
  return slots.filter((slot) => isBookableAppointment(slot, now));
}
