import { describe, expect, it } from "vitest";
import { StaticClinicCatalogRepository } from "../../../data/repositories/static-clinic-catalog-repository";
import type {
  BookingRepository,
  CancelStoredBookingResult,
  CreateBookingResult,
} from "../../../data/repositories/booking-repository";
import type { Booking } from "../../../domain/models/booking";
import { BookingUseCases } from "./booking-use-cases";

class InMemoryBookingRepository implements BookingRepository {
  saved: Booking[] = [];

  list() {
    return [...this.saved];
  }

  findById(bookingId: string) {
    return this.saved.find((booking) => booking.id === bookingId);
  }

  getBookedSlotIds() {
    return new Set(
      this.saved
        .filter((booking) => booking.status === "confirmed")
        .map((booking) => booking.slot.id),
    );
  }

  async create(booking: Booking, _now: Date): Promise<CreateBookingResult> {
    if (this.getBookedSlotIds().has(booking.slot.id)) {
      return { ok: false, reason: "appointment-unavailable" };
    }
    this.saved.push(booking);
    return { ok: true, booking };
  }

  async cancel(
    bookingId: string,
    _now: Date,
  ): Promise<CancelStoredBookingResult> {
    const index = this.saved.findIndex((booking) => booking.id === bookingId);
    if (index < 0) {
      return { ok: false, reason: "booking-not-found" };
    }
    this.saved[index] = { ...this.saved[index], status: "cancelled" };
    return { ok: true, booking: this.saved[index] };
  }
}

const now = new Date(2026, 0, 11, 8, 0);

const completeRequest = {
  doctorId: "doctor-layla-hassan",
  slotId: "doctor-layla-hassan-2026-01-11-09:00",
  details: {
    patientName: "اسم تجريبي",
    phone: "+1 234-567-890",
    symptoms: ["headache" as const],
  },
};

function createUseCases(repository = new InMemoryBookingRepository()) {
  return {
    repository,
    useCases: new BookingUseCases(
      repository,
      new StaticClinicCatalogRepository(),
      () => new Date(now),
      () => ({ id: "booking-id", referenceNumber: "HAB-0123456789AB" }),
    ),
  };
}

describe("booking use cases", () => {
  it("creates a booking after validating details and current slot availability", async () => {
    const { repository, useCases } = createUseCases();

    const result = await useCases.createBooking(completeRequest);

    expect(result.ok).toBe(true);
    expect(repository.list()).toHaveLength(1);
    expect(repository.list()[0].status).toBe("confirmed");
    expect(repository.list()[0].slot.id).toBe(completeRequest.slotId);
  });

  it("rejects incomplete details and stale or unknown slots", async () => {
    const { useCases } = createUseCases();

    expect(
      await useCases.createBooking({
        ...completeRequest,
        details: { ...completeRequest.details, phone: "" },
      }),
    ).toEqual({
      ok: false,
      reason: "invalid-input",
      issues: ["phone-required"],
    });

    expect(
      await useCases.createBooking({
        ...completeRequest,
        slotId: "missing-slot",
      }),
    ).toEqual({ ok: false, reason: "appointment-unavailable" });
  });

  it("returns saved bookings, details, and cancellation results", async () => {
    const { useCases } = createUseCases();
    const creation = await useCases.createBooking(completeRequest);
    if (!creation.ok) {
      throw new Error("The test booking should be created.");
    }

    expect(useCases.listBookings()).toHaveLength(1);
    expect(useCases.getBooking(creation.booking.id)).toEqual(creation.booking);
    expect(await useCases.cancelBooking(creation.booking.id)).toMatchObject({
      ok: true,
      booking: { status: "cancelled" },
    });
  });
});
