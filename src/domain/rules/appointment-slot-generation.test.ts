import { describe, expect, it } from "vitest";
import type { Service } from "../models/service";
import type { WeeklySchedule } from "../models/weekly-schedule";
import { generateAppointmentSlots } from "./appointment-slot-generation";

const service: Service = {
  id: "consultation",
  name: "استشارة",
  durationMinutes: 30,
};

const everyDaySchedule: WeeklySchedule[] = [0, 1, 2, 3, 4, 5, 6].map(
  (dayOfWeek) => ({
    id: `doctor-1-${dayOfWeek}`,
    doctorId: "doctor-1",
    serviceId: service.id,
    dayOfWeek: dayOfWeek as WeeklySchedule["dayOfWeek"],
    startTime: "09:00",
    endTime: "10:00",
  }),
);

describe("appointment slot generation", () => {
  it("generates local-time slots through day fourteen and excludes booked slots", () => {
    const now = new Date(2026, 0, 10, 8, 0);
    const bookedSlotId = "doctor-1-2026-01-10-09:00";

    const slots = generateAppointmentSlots({
      doctorId: "doctor-1",
      clinicId: "clinic-1",
      schedules: everyDaySchedule,
      services: [service],
      now,
      bookedSlotIds: new Set([bookedSlotId]),
    });

    expect(slots).toHaveLength(29);
    expect(slots.map((slot) => slot.id)).not.toContain(bookedSlotId);
    expect(slots.some((slot) => slot.id === "doctor-1-2026-01-24-09:00")).toBe(
      true,
    );
    expect(slots.some((slot) => slot.id.startsWith("doctor-1-2026-01-25"))).toBe(
      false,
    );
    expect(slots[0].endsAt.getTime() - slots[0].startsAt.getTime()).toBe(
      30 * 60 * 1000,
    );
  });

  it("reports invalid schedule data instead of silently omitting appointments", () => {
    expect(() =>
      generateAppointmentSlots({
        doctorId: "doctor-1",
        clinicId: "clinic-1",
        schedules: [
          {
            ...everyDaySchedule[0],
            startTime: "9 AM",
          },
        ],
        services: [service],
        now: new Date(2026, 0, 10, 8, 0),
      }),
    ).toThrow('Invalid time "9 AM"');
  });

  it("returns no appointments for an invalid reference time", () => {
    expect(
      generateAppointmentSlots({
        doctorId: "doctor-1",
        clinicId: "clinic-1",
        schedules: everyDaySchedule,
        services: [service],
        now: new Date(Number.NaN),
      }),
    ).toEqual([]);
  });
});
