import type { AppointmentSlot } from "../../domain/models/appointment-slot";
import type { Booking } from "../../domain/models/booking";
import { isSymptom } from "../../domain/rules/booking-validation";
import {
  cancelBooking,
  isSlotAvailableForBooking,
} from "../../domain/rules/booking-rules";
import type {
  BookingRepository,
  CancelStoredBookingResult,
  CreateBookingResult,
  ExclusiveLockProvider,
} from "./booking-repository";

export const BOOKING_STORAGE_KEY = "hospital-appointment-bookings";

const BOOKING_LOCK_NAME = "hospital-appointment-bookings";

type BookingStorage = Pick<Storage, "getItem" | "setItem">;

export class BookingStorageError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause });
    this.name = "BookingStorageError";
  }
}

export class BookingLockError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause });
    this.name = "BookingLockError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(
  value: unknown,
  fieldName: string,
): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new BookingStorageError(
      `Stored booking field "${fieldName}" is invalid.`,
    );
  }
  return value;
}

function parseDate(value: unknown, fieldName: string): Date {
  if (typeof value !== "string") {
    throw new BookingStorageError(
      `Stored booking date "${fieldName}" is invalid.`,
    );
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new BookingStorageError(
      `Stored booking date "${fieldName}" is invalid.`,
    );
  }
  return date;
}

function parseAppointmentSlot(value: unknown): AppointmentSlot {
  if (!isRecord(value)) {
    throw new BookingStorageError("Stored appointment slot is invalid.");
  }

  const status = value.status;
  if (status !== "available" && status !== "booked") {
    throw new BookingStorageError("Stored appointment status is invalid.");
  }

  return {
    id: requiredString(value.id, "slot.id"),
    doctorId: requiredString(value.doctorId, "slot.doctorId"),
    clinicId: requiredString(value.clinicId, "slot.clinicId"),
    serviceId: requiredString(value.serviceId, "slot.serviceId"),
    startsAt: parseDate(value.startsAt, "slot.startsAt"),
    endsAt: parseDate(value.endsAt, "slot.endsAt"),
    status,
  };
}

function parseBooking(value: unknown): Booking {
  if (!isRecord(value)) {
    throw new BookingStorageError("Stored booking is invalid.");
  }

  const status = value.status;
  if (status !== "confirmed" && status !== "cancelled") {
    throw new BookingStorageError("Stored booking status is invalid.");
  }
  if (
    !Array.isArray(value.symptoms) ||
    !value.symptoms.every(
      (symptom): symptom is Booking["symptoms"][number] =>
        typeof symptom === "string" && isSymptom(symptom),
    )
  ) {
    throw new BookingStorageError("Stored booking symptoms are invalid.");
  }
  if (value.email !== undefined && typeof value.email !== "string") {
    throw new BookingStorageError("Stored booking email is invalid.");
  }
  if (value.notes !== undefined && typeof value.notes !== "string") {
    throw new BookingStorageError("Stored booking notes are invalid.");
  }

  return {
    id: requiredString(value.id, "id"),
    referenceNumber: requiredString(value.referenceNumber, "referenceNumber"),
    slot: parseAppointmentSlot(value.slot),
    patientName: requiredString(value.patientName, "patientName"),
    phone: requiredString(value.phone, "phone"),
    ...(value.email === undefined ? {} : { email: value.email }),
    symptoms: [...value.symptoms],
    ...(value.notes === undefined ? {} : { notes: value.notes }),
    status,
    createdAt: parseDate(value.createdAt, "createdAt"),
  };
}

export class LocalStorageBookingRepository implements BookingRepository {
  constructor(
    private readonly storage: BookingStorage = window.localStorage,
    private readonly lockProvider: ExclusiveLockProvider | undefined =
      typeof navigator === "undefined" ? undefined : navigator.locks,
  ) {}

  list(): Booking[] {
    let serialized: string | null;
    try {
      serialized = this.storage.getItem(BOOKING_STORAGE_KEY);
    } catch (cause) {
      throw new BookingStorageError("Unable to read saved bookings.", cause);
    }

    if (serialized === null) {
      return [];
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(serialized) as unknown;
    } catch (cause) {
      throw new BookingStorageError(
        "Saved bookings contain invalid JSON.",
        cause,
      );
    }

    if (!Array.isArray(parsed)) {
      throw new BookingStorageError("Saved bookings have an invalid format.");
    }
    return parsed.map(parseBooking);
  }

  findById(bookingId: string): Booking | undefined {
    return this.list().find((booking) => booking.id === bookingId);
  }

  getBookedSlotIds(): Set<string> {
    return new Set(
      this.list()
        .filter((booking) => booking.status === "confirmed")
        .map((booking) => booking.slot.id),
    );
  }

  async create(booking: Booking, now: Date): Promise<CreateBookingResult> {
    if (!this.lockProvider) {
      return { ok: false, reason: "cross-tab-lock-unavailable" };
    }

    return this.withLock(async () => {
        const bookings = this.list();
        if (
          bookings.some(
            (saved) =>
              saved.id === booking.id ||
              saved.referenceNumber === booking.referenceNumber,
          )
        ) {
          return { ok: false, reason: "booking-identifier-conflict" };
        }

        const availableSlot = { ...booking.slot, status: "available" as const };
        if (!isSlotAvailableForBooking(availableSlot, bookings, now)) {
          return { ok: false, reason: "appointment-unavailable" };
        }

        this.write([...bookings, booking]);
        return { ok: true, booking };
    });
  }

  async cancel(
    bookingId: string,
    now: Date,
  ): Promise<CancelStoredBookingResult> {
    if (!this.lockProvider) {
      return { ok: false, reason: "cross-tab-lock-unavailable" };
    }

    return this.withLock(async () => {
        const bookings = this.list();
        const index = bookings.findIndex((booking) => booking.id === bookingId);
        if (index < 0) {
          return { ok: false, reason: "booking-not-found" };
        }

        const result = cancelBooking(bookings[index], now);
        if (!result.ok) {
          return result;
        }

        const updatedBookings = [...bookings];
        updatedBookings[index] = result.booking;
        this.write(updatedBookings);
        return result;
    });
  }

  private async withLock<T>(operation: () => Promise<T>): Promise<T> {
    if (!this.lockProvider) {
      throw new BookingLockError("Cross-tab booking lock is unavailable.");
    }

    try {
      return await this.lockProvider.request(
        BOOKING_LOCK_NAME,
        { mode: "exclusive" },
        operation,
      );
    } catch (cause) {
      if (cause instanceof BookingStorageError) {
        throw cause;
      }
      throw new BookingLockError("Unable to acquire the booking lock.", cause);
    }
  }

  private write(bookings: readonly Booking[]): void {
    try {
      this.storage.setItem(BOOKING_STORAGE_KEY, JSON.stringify(bookings));
    } catch (cause) {
      throw new BookingStorageError("Unable to save bookings.", cause);
    }
  }
}
