export type AppointmentSlotStatus = "available" | "booked";

export interface AppointmentSlot {
  id: string;
  doctorId: string;
  clinicId: string;
  serviceId: string;
  startsAt: Date;
  endsAt: Date;
  status: AppointmentSlotStatus;
}
