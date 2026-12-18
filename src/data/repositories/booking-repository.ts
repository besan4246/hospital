import type { Booking } from "../../domain/models/booking";
import type {
  CancellationFailure,
} from "../../domain/rules/booking-rules";

export interface ExclusiveLockProvider {
  request<T>(
    name: string,
    options: { mode: "exclusive" },
    callback: () => T | PromiseLike<T>,
  ): Promise<T>;
}

export type CreateBookingFailure =
  | "appointment-unavailable"
  | "cross-tab-lock-unavailable"
  | "booking-identifier-conflict";

export type CreateBookingResult =
  | { ok: true; booking: Booking }
  | { ok: false; reason: CreateBookingFailure };

export type CancelStoredBookingFailure =
  | CancellationFailure
  | "booking-not-found"
  | "cross-tab-lock-unavailable";

export type CancelStoredBookingResult =
  | { ok: true; booking: Booking }
  | { ok: false; reason: CancelStoredBookingFailure };

export interface BookingRepository {
  list(): Booking[];
  findById(bookingId: string): Booking | undefined;
  getBookedSlotIds(): Set<string>;
  create(booking: Booking, now: Date): Promise<CreateBookingResult>;
  cancel(bookingId: string, now: Date): Promise<CancelStoredBookingResult>;
}
