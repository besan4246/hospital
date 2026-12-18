import type { AppointmentSlot } from "./appointment-slot";
import type { Symptom } from "./symptom";

export type BookingStatus = "confirmed" | "cancelled";

export interface BookingDetails {
  patientName: string;
  phone: string;
  email?: string;
  symptoms: readonly Symptom[];
  notes?: string;
}

export interface BookingIdentifiers {
  id: string;
  referenceNumber: string;
}

export interface Booking {
  id: string;
  referenceNumber: string;
  slot: AppointmentSlot;
  patientName: string;
  phone: string;
  email?: string;
  symptoms: Symptom[];
  notes?: string;
  status: BookingStatus;
  createdAt: Date;
}
