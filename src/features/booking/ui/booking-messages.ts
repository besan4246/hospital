import type {
  CancelBookingUseCaseResult,
  CreateBookingUseCaseResult,
} from "../application/booking-use-cases";
import type { BookingValidationIssue } from "../../../domain/rules/booking-validation";
import type {
  CancelStoredBookingFailure,
  CreateBookingFailure,
} from "../../../data/repositories/booking-repository";

const validationMessages: Record<BookingValidationIssue, string> = {
  "patient-name-required": "اسم صاحب الموعد مطلوب.",
  "phone-required": "رقم الهاتف مطلوب.",
  "phone-invalid": "أدخل رقم هاتف صحيحًا من 7 إلى 15 رقمًا.",
  "email-invalid": "تحقق من تنسيق البريد الإلكتروني.",
  "symptoms-required": "اختر عرضًا واحدًا على الأقل.",
  "symptoms-invalid": "تحتوي قائمة الأعراض على اختيار غير صالح.",
  "notes-too-long": "يجب ألا تتجاوز الملاحظات 250 حرفًا.",
};

const createFailureMessages: Record<CreateBookingFailure, string> = {
  "appointment-unavailable": "لم يعد الموعد متاحًا. اختر موعدًا آخر.",
  "cross-tab-lock-unavailable":
    "تعذر تأمين الموعد بين علامات التبويب، لذلك لم يُنشأ الحجز.",
  "booking-identifier-conflict":
    "تعذر إنشاء مرجع فريد للحجز. حاول مرة أخرى.",
};

const cancelFailureMessages: Record<CancelStoredBookingFailure, string> = {
  "already-cancelled": "سبق إلغاء هذا الحجز.",
  "cancellation-deadline-passed":
    "انتهت مهلة الإلغاء؛ يجب أن يتم قبل الموعد بـ12 ساعة على الأقل.",
  "invalid-current-time": "تعذر التحقق من وقت الإلغاء الحالي.",
  "invalid-appointment-time": "تعذر التحقق من وقت الموعد المحفوظ.",
  "booking-not-found": "الحجز غير موجود.",
  "cross-tab-lock-unavailable":
    "تعذر تأمين تحديث الحجز بين علامات التبويب.",
};

export function getValidationMessage(issue: BookingValidationIssue): string {
  return validationMessages[issue];
}

export function getCreateFailureMessage(
  result: Extract<CreateBookingUseCaseResult, { ok: false }>,
): string {
  return result.reason === "invalid-input"
    ? "يرجى مراجعة الحقول المحددة."
    : createFailureMessages[result.reason];
}

export function getCancelFailureMessage(
  result: Extract<CancelBookingUseCaseResult, { ok: false }>,
): string {
  return cancelFailureMessages[result.reason];
}
