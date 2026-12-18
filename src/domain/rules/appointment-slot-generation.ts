import type { AppointmentSlot } from "../models/appointment-slot";
import type { Service } from "../models/service";
import type { WeeklySchedule } from "../models/weekly-schedule";
import { isBookableAppointment } from "./appointment-availability";

interface GenerateAppointmentSlotsInput {
  doctorId: string;
  clinicId: string;
  schedules: readonly WeeklySchedule[];
  services: readonly Service[];
  now: Date;
  bookedSlotIds?: ReadonlySet<string>;
}

const MILLISECONDS_PER_MINUTE = 60 * 1000;

function parseTime(value: string, scheduleId: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) {
    throw new Error(`Invalid time "${value}" in schedule "${scheduleId}".`);
  }

  return Number(match[1]) * 60 + Number(match[2]);
}

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatLocalTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function generateAppointmentSlots({
  doctorId,
  clinicId,
  schedules,
  services,
  now,
  bookedSlotIds = new Set<string>(),
}: GenerateAppointmentSlotsInput): AppointmentSlot[] {
  if (!Number.isFinite(now.getTime())) {
    return [];
  }

  const serviceById = new Map(services.map((service) => [service.id, service]));
  const slots: AppointmentSlot[] = [];

  for (let dayOffset = 0; dayOffset <= 14; dayOffset += 1) {
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + dayOffset,
    );

    for (const schedule of schedules) {
      if (schedule.doctorId !== doctorId || schedule.dayOfWeek !== date.getDay()) {
        continue;
      }

      const service = serviceById.get(schedule.serviceId);
      if (!service) {
        throw new Error(
          `Service "${schedule.serviceId}" for schedule "${schedule.id}" was not found.`,
        );
      }
      if (
        !Number.isInteger(service.durationMinutes) ||
        service.durationMinutes <= 0
      ) {
        throw new Error(`Invalid duration for service "${service.id}".`);
      }

      const startMinute = parseTime(schedule.startTime, schedule.id);
      const endMinute = parseTime(schedule.endTime, schedule.id);
      if (endMinute <= startMinute) {
        throw new Error(`Invalid time range in schedule "${schedule.id}".`);
      }

      for (
        let minute = startMinute;
        minute + service.durationMinutes <= endMinute;
        minute += service.durationMinutes
      ) {
        const startsAt = new Date(
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
          Math.floor(minute / 60),
          minute % 60,
        );
        const endsAt = new Date(
          startsAt.getTime() +
            service.durationMinutes * MILLISECONDS_PER_MINUTE,
        );
        const id = `${doctorId}-${formatLocalDate(startsAt)}-${formatLocalTime(startsAt)}`;
        const slot: AppointmentSlot = {
          id,
          doctorId,
          clinicId,
          serviceId: service.id,
          startsAt,
          endsAt,
          status: bookedSlotIds.has(id) ? "booked" : "available",
        };

        if (isBookableAppointment(slot, now)) {
          slots.push(slot);
        }
      }
    }
  }

  return slots;
}
