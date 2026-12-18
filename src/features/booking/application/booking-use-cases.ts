import type { Booking, BookingDetails } from "../../../domain/models/booking";
import type { BookingIdentifiers } from "../../../domain/models/booking";
import type { ClinicCatalogRepository } from "../../../data/repositories/clinic-catalog-repository";
import type {
  BookingRepository,
  CreateBookingFailure,
} from "../../../data/repositories/booking-repository";
import type { CancellationFailure } from "../../../domain/rules/booking-rules";
import { createBookingRecord } from "../../../domain/rules/booking-rules";
import {
  validateBookingDetails,
  type BookingValidationIssue,
} from "../../../domain/rules/booking-validation";
import { getDoctorPageData } from "../../clinics/application/clinic-use-cases";

export interface CreateBookingRequest {
  doctorId: string;
  slotId: string;
  details: BookingDetails;
}

export type CreateBookingUseCaseResult =
  | { ok: true; booking: Booking }
  | {
      ok: false;
      reason: "invalid-input";
      issues: BookingValidationIssue[];
    }
  | { ok: false; reason: "appointment-unavailable" }
  | { ok: false; reason: Exclude<CreateBookingFailure, "appointment-unavailable"> };

export type CancelBookingUseCaseResult =
  | { ok: true; booking: Booking }
  | { ok: false; reason: CancellationFailure | "booking-not-found" | "cross-tab-lock-unavailable" };

export type BookingIdentifierFactory = () => BookingIdentifiers;

export class BookingReferenceGenerationError extends Error {
  constructor() {
    super("Secure booking reference generation is unavailable.");
    this.name = "BookingReferenceGenerationError";
  }
}

function createBookingIdentifiers(): BookingIdentifiers {
  const uuid = globalThis.crypto?.randomUUID();
  if (!uuid) {
    throw new BookingReferenceGenerationError();
  }

  return {
    id: uuid,
    referenceNumber: `HAB-${uuid.replace(/-/g, "").slice(0, 12).toUpperCase()}`,
  };
}

export class BookingUseCases {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly catalog: ClinicCatalogRepository,
    private readonly nowProvider: () => Date = () => new Date(),
    private readonly identifierFactory: BookingIdentifierFactory =
      createBookingIdentifiers,
  ) {}

  listBookings(): Booking[] {
    return this.bookings.list();
  }

  getBooking(bookingId: string): Booking | undefined {
    return this.bookings.findById(bookingId);
  }

  getBookedSlotIds(): Set<string> {
    return this.bookings.getBookedSlotIds();
  }

  async createBooking(
    request: CreateBookingRequest,
  ): Promise<CreateBookingUseCaseResult> {
    const issues = validateBookingDetails(request.details);
    if (issues.length > 0) {
      return { ok: false, reason: "invalid-input", issues };
    }

    const now = this.nowProvider();
    const bookedSlotIds = this.bookings.getBookedSlotIds();
    const page = getDoctorPageData(
      request.doctorId,
      this.catalog,
      now,
      bookedSlotIds,
    );
    const slot = page?.appointments.find(
      (appointment) => appointment.id === request.slotId,
    );
    if (!slot) {
      return { ok: false, reason: "appointment-unavailable" };
    }

    const booking = createBookingRecord(
      request.details,
      slot,
      this.identifierFactory(),
      now,
    );
    return this.bookings.create(booking, now);
  }

  cancelBooking(
    bookingId: string,
  ): Promise<CancelBookingUseCaseResult> {
    return this.bookings.cancel(bookingId, this.nowProvider());
  }
}
