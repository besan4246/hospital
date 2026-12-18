import { describe, expect, it } from "vitest";
import type { AppointmentSlot } from "../models/appointment-slot";
import { getAvailableAppointments } from "./appointment-availability";

const now = new Date(2026, 0, 10, 10, 0);

function createSlot(
  id: string,
  startsAt: Date,
  status: AppointmentSlot["status"] = "available",
  endsAt = new Date(startsAt.getTime() + 30 * 60 * 1000),
): AppointmentSlot {
  return {
    id,
    doctorId: "doctor-1",
    clinicId: "clinic-1",
    serviceId: "service-1",
    startsAt,
    endsAt,
    status,
  };
}

describe("appointment availability", () => {
  it("includes future appointments today and on day fourteen", () => {
    const today = new Date(2026, 0, 10, 11, 0);
    const lastDay = new Date(2026, 0, 24, 23, 30);

    expect(
      getAvailableAppointments(
        [createSlot("today", today), createSlot("day-14", lastDay)],
        now,
      ).map((slot) => slot.id),
    ).toEqual(["today", "day-14"]);
  });

  it("excludes elapsed, booked, malformed, and out-of-window appointments", () => {
    const elapsed = new Date(2026, 0, 10, 9, 59);
    const startsNow = new Date(now);
    const dayFifteen = new Date(2026, 0, 25, 11, 0);
    const invalidEnd = new Date(2026, 0, 10, 10, 30);
    const invalidStart = new Date(Number.NaN);

    const available = getAvailableAppointments(
      [
        createSlot("elapsed", elapsed),
        createSlot("starts-now", startsNow),
        createSlot("booked", new Date(2026, 0, 10, 11, 0), "booked"),
        createSlot(
          "invalid-range",
          new Date(2026, 0, 10, 10, 45),
          "available",
          invalidEnd,
        ),
        createSlot("invalid-date", invalidStart),
        createSlot("day-15", dayFifteen),
      ],
      now,
    );

    expect(available).toEqual([]);
  });

  it("returns no appointments when the reference time is invalid", () => {
    expect(
      getAvailableAppointments(
        [createSlot("future", new Date(2026, 0, 10, 11, 0))],
        new Date(Number.NaN),
      ),
    ).toEqual([]);
  });
});
