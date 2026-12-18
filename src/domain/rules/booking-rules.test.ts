import { describe, expect, it } from "vitest";
import type { AppointmentSlot } from "../models/appointment-slot";
import type { Booking, BookingDetails } from "../models/booking";
import { cancelBooking, isSlotAvailableForBooking } from "./booking-rules";
import { validateBookingDetails } from "./booking-validation";

const now = new Date(2026, 0, 10, 8, 0);

const slot: AppointmentSlot = {
  id: "slot-1",
  doctorId: "doctor-1",
  clinicId: "clinic-1",
  serviceId: "consultation",
  startsAt: new Date(2026, 0, 10, 20, 0),
  endsAt: new Date(2026, 0, 10, 20, 30),
  status: "available",
};

const validDetails: BookingDetails = {
  patientName: "  اسم تجريبي  ",
  phone: "+1 234-567-890",
  email: "person@example.test",
  symptoms: ["headache"],
  notes: "  ملاحظة تجريبية  ",
};

function createBooking(
  status: Booking["status"] = "confirmed",
  startsAt = slot.startsAt,
): Booking {
  return {
    id: "booking-1",
    referenceNumber: "HAB-0123456789AB",
    slot: { ...slot, startsAt },
    patientName: "اسم تجريبي",
    phone: "1234567890",
    symptoms: ["headache"],
    status,
    createdAt: now,
  };
}

describe("booking validation", () => {
  it("requires a patient name, phone number, and at least one symptom", () => {
    expect(
      validateBookingDetails({
        patientName: "   ",
        phone: " ",
        symptoms: [],
      }),
    ).toEqual([
      "patient-name-required",
      "phone-required",
      "symptoms-required",
    ]);
  });

  it("accepts optional email and a phone with supported separators", () => {
    expect(
      validateBookingDetails({
        ...validDetails,
        email: " ",
        phone: "+1 234-567-890",
      }),
    ).toEqual([]);
  });

  it("rejects malformed email, phone, unsupported symptoms, and overlong notes", () => {
    expect(
      validateBookingDetails({
        ...validDetails,
        email: "invalid-email",
        phone: "123-45",
        symptoms: ["unknown" as never],
        notes: "ن".repeat(251),
      }),
    ).toEqual([
      "phone-invalid",
      "email-invalid",
      "symptoms-invalid",
      "notes-too-long",
    ]);
  });
});

describe("booking rules", () => {
  it("prevents a second confirmed booking for the same slot but permits a cancelled one", () => {
    expect(isSlotAvailableForBooking(slot, [createBooking()], now)).toBe(false);
    expect(
      isSlotAvailableForBooking(
        slot,
        [createBooking("cancelled")],
        now,
      ),
    ).toBe(true);
  });

  it("allows cancellation exactly twelve hours before the appointment", () => {
    const exactlyTwelveHours = new Date(2026, 0, 10, 20, 0);
    const result = cancelBooking(
      createBooking("confirmed", exactlyTwelveHours),
      new Date(exactlyTwelveHours.getTime() - 12 * 60 * 60 * 1000),
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.booking.status).toBe("cancelled");
    }
  });

  it("rejects cancellation inside twelve hours and repeated cancellation", () => {
    const appointment = new Date(2026, 0, 10, 20, 0);
    expect(
      cancelBooking(
        createBooking("confirmed", appointment),
        new Date(appointment.getTime() - 12 * 60 * 60 * 1000 + 1),
      ),
    ).toEqual({ ok: false, reason: "cancellation-deadline-passed" });
    expect(cancelBooking(createBooking("cancelled"), now)).toEqual({
      ok: false,
      reason: "already-cancelled",
    });
  });
});
