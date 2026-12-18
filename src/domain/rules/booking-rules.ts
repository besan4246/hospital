import type { AppointmentSlot } from "../models/appointment-slot";
import type {
  Booking,
  BookingDetails,
  BookingIdentifiers,
} from "../models/booking";
import { isBookableAppointment } from "./appointment-availability";

export const CANCELLATION_DEADLINE_HOURS = 12;

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

export type CancellationFailure =
  | "already-cancelled"
  | "cancellation-deadline-passed"
  | "invalid-current-time"
  | "invalid-appointment-time";

export type CancellationResult =
  | { ok: true; booking: Booking }
  | { ok: false; reason: CancellationFailure };

export function isSlotAvailableForBooking(
  slot: AppointmentSlot,
  bookings: readonly Booking[],
  now: Date,
): boolean {
  return (
    isBookableAppointment(slot, now) &&
    !bookings.some(
      (booking) =>
        booking.status === "confirmed" && booking.slot.id === slot.id,
    )
  );
}

export function createBookingRecord(
  details: BookingDetails,
  slot: AppointmentSlot,
  identifiers: BookingIdentifiers,
  now: Date,
): Booking {
  return {
    id: identifiers.id,
    referenceNumber: identifiers.referenceNumber,
    slot: { ...slot, status: "booked" },
    patientName: details.patientName.trim(),
    phone: details.phone.trim(),
    ...(details.email?.trim() ? { email: details.email.trim() } : {}),
    symptoms: [...details.symptoms],
    ...(details.notes?.trim() ? { notes: details.notes.trim() } : {}),
    status: "confirmed",
    createdAt: new Date(now),
  };
}

export function cancelBooking(
  booking: Booking,
  now: Date,
): CancellationResult {
  if (booking.status === "cancelled") {
    return { ok: false, reason: "already-cancelled" };
  }
  if (!Number.isFinite(now.getTime())) {
    return { ok: false, reason: "invalid-current-time" };
  }
  if (!Number.isFinite(booking.slot.startsAt.getTime())) {
    return { ok: false, reason: "invalid-appointment-time" };
  }

  const hoursUntilAppointment =
    (booking.slot.startsAt.getTime() - now.getTime()) /
    MILLISECONDS_PER_HOUR;
  if (hoursUntilAppointment < CANCELLATION_DEADLINE_HOURS) {
    return { ok: false, reason: "cancellation-deadline-passed" };
  }

  return {
    ok: true,
    booking: { ...booking, status: "cancelled" },
  };
}
