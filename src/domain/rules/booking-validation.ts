import type { BookingDetails } from "../models/booking";
import { SYMPTOMS, type Symptom } from "../models/symptom";

export const MAX_BOOKING_NOTES_LENGTH = 250;

export type BookingValidationIssue =
  | "patient-name-required"
  | "phone-required"
  | "phone-invalid"
  | "email-invalid"
  | "symptoms-required"
  | "symptoms-invalid"
  | "notes-too-long";

const symptomSet = new Set<string>(SYMPTOMS);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?\d(?:[\s-]*\d)*$/;

export function validateBookingDetails(
  details: BookingDetails,
): BookingValidationIssue[] {
  const issues: BookingValidationIssue[] = [];

  if (!details.patientName.trim()) {
    issues.push("patient-name-required");
  }

  const phone = details.phone.trim();
  if (!phone) {
    issues.push("phone-required");
  } else {
    const digits = phone.replace(/\D/g, "");
    if (
      !phonePattern.test(phone) ||
      digits.length < 7 ||
      digits.length > 15
    ) {
      issues.push("phone-invalid");
    }
  }

  const email = details.email?.trim();
  if (email && !emailPattern.test(email)) {
    issues.push("email-invalid");
  }

  if (details.symptoms.length === 0) {
    issues.push("symptoms-required");
  } else if (
    details.symptoms.some((symptom) => !symptomSet.has(symptom))
  ) {
    issues.push("symptoms-invalid");
  }

  if ([...(details.notes ?? "")].length > MAX_BOOKING_NOTES_LENGTH) {
    issues.push("notes-too-long");
  }

  return issues;
}

export function isSymptom(value: string): value is Symptom {
  return symptomSet.has(value);
}
