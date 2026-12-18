import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { ClinicCatalogRepository } from "../../../data/repositories/clinic-catalog-repository";
import {
  BookingLockError,
  BookingStorageError,
} from "../../../data/repositories/local-storage-booking-repository";
import { SYMPTOMS, SYMPTOM_LABELS, type Symptom } from "../../../domain/models/symptom";
import type { BookingValidationIssue } from "../../../domain/rules/booking-validation";
import { getDoctorPageData } from "../../clinics/application/clinic-use-cases";
import {
  BookingReferenceGenerationError,
  BookingUseCases,
} from "../application/booking-use-cases";
import { getCreateFailureMessage, getValidationMessage } from "./booking-messages";

interface BookingPageProps {
  catalog: ClinicCatalogRepository;
  bookingUseCases: BookingUseCases;
  nowProvider: () => Date;
  bookedSlotIds: ReadonlySet<string>;
  onBookingChange: () => void;
}

const dateFormatter = new Intl.DateTimeFormat("ar", {
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
});

const timeFormatter = new Intl.DateTimeFormat("ar", {
  hour: "2-digit",
  minute: "2-digit",
});

export function BookingPage({
  catalog,
  bookingUseCases,
  nowProvider,
  bookedSlotIds,
  onBookingChange,
}: BookingPageProps) {
  const { doctorId = "", slotId = "" } = useParams();
  const navigate = useNavigate();
  const [patientName, setPatientName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [symptoms, setSymptoms] = useState<Symptom[]>([]);
  const [notes, setNotes] = useState("");
  const [issues, setIssues] = useState<BookingValidationIssue[]>([]);
  const [submissionError, setSubmissionError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const page = getDoctorPageData(
    doctorId,
    catalog,
    nowProvider(),
    bookedSlotIds,
  );
  const appointment = page?.appointments.find((slot) => slot.id === slotId);

  if (!page || !appointment) {
    return (
      <main className="page-main">
        <section className="empty-state" role="status">
          <h1>الموعد غير متاح</h1>
          <p>قد يكون الموعد حُجز أو انتهت صلاحيته. اختر موعدًا آخر.</p>
          <Link className="text-link" to={`/doctors/${doctorId}`}>
            العودة إلى مواعيد الطبيب
          </Link>
        </section>
      </main>
    );
  }

  const toggleSymptom = (symptom: Symptom, checked: boolean) => {
    setSymptoms((selected) =>
      checked
        ? [...selected, symptom]
        : selected.filter((item) => item !== symptom),
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIssues([]);
    setSubmissionError("");
    setIsSubmitting(true);

    try {
      const result = await bookingUseCases.createBooking({
        doctorId,
        slotId,
        details: {
          patientName,
          phone,
          email,
          symptoms,
          notes,
        },
      });

      if (!result.ok) {
        setSubmissionError(getCreateFailureMessage(result));
        if (result.reason === "invalid-input") {
          setIssues(result.issues);
        }
        return;
      }

      navigate(
        `/appointments/${encodeURIComponent(result.booking.id)}/confirmation`,
      );
      onBookingChange();
    } catch (error) {
      if (error instanceof BookingStorageError) {
        setSubmissionError("تعذر حفظ الحجز في تخزين المتصفح.");
      } else if (error instanceof BookingLockError) {
        setSubmissionError(
          "تعذر تأمين الحجز بين علامات التبويب، ولم يُحفظ الحجز.",
        );
      } else if (error instanceof BookingReferenceGenerationError) {
        setSubmissionError("تعذر إنشاء رقم مرجعي آمن للحجز.");
      } else {
        throw error;
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const patientNameIssue = issues.includes("patient-name-required");
  const phoneIssue = issues.find((issue) =>
    ["phone-required", "phone-invalid"].includes(issue),
  );
  const emailIssue = issues.find((issue) => issue === "email-invalid");
  const symptomsIssue = issues.find((issue) =>
    ["symptoms-required", "symptoms-invalid"].includes(issue),
  );
  const notesIssue = issues.find((issue) => issue === "notes-too-long");

  return (
    <main className="page-main">
      <Link className="back-link" to={`/doctors/${doctorId}`}>
        العودة إلى المواعيد
      </Link>
      <div className="page-heading">
        <p className="eyebrow">{page.clinic.name}</p>
        <h1>تأكيد بيانات الحجز</h1>
        <p>{page.doctor.name}</p>
      </div>

      <section className="booking-summary" aria-label="ملخص الموعد">
        <strong>{dateFormatter.format(appointment.startsAt)}</strong>
        <span>
          {timeFormatter.format(appointment.startsAt)} –{" "}
          {timeFormatter.format(appointment.endsAt)}
        </span>
      </section>

      <form className="booking-form" noValidate onSubmit={handleSubmit}>
        <div className="form-field">
          <label htmlFor="patient-name">اسم صاحب الموعد</label>
          <input
            id="patient-name"
            autoComplete="name"
            required
            value={patientName}
            aria-invalid={patientNameIssue}
            aria-describedby={patientNameIssue ? "patient-name-error" : undefined}
            onChange={(event) => setPatientName(event.target.value)}
          />
          {patientNameIssue && (
            <span id="patient-name-error" className="field-error" role="alert">
              {getValidationMessage("patient-name-required")}
            </span>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="phone">رقم الهاتف</label>
          <input
            id="phone"
            type="tel"
            autoComplete="tel"
            required
            value={phone}
            aria-invalid={Boolean(phoneIssue)}
            aria-describedby={phoneIssue ? "phone-error" : undefined}
            onChange={(event) => setPhone(event.target.value)}
          />
          {phoneIssue && (
            <span id="phone-error" className="field-error" role="alert">
              {getValidationMessage(phoneIssue)}
            </span>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="email">البريد الإلكتروني (اختياري)</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            aria-invalid={Boolean(emailIssue)}
            aria-describedby={emailIssue ? "email-error" : undefined}
            onChange={(event) => setEmail(event.target.value)}
          />
          {emailIssue && (
            <span id="email-error" className="field-error" role="alert">
              {getValidationMessage(emailIssue)}
            </span>
          )}
        </div>

        <fieldset
          className="symptom-fieldset"
          aria-describedby={symptomsIssue ? "symptoms-error" : undefined}
        >
          <legend>الأعراض (اختر عرضًا واحدًا على الأقل)</legend>
          <div className="symptom-options">
            {SYMPTOMS.map((symptom) => (
              <label className="symptom-option" key={symptom}>
                <input
                  type="checkbox"
                  checked={symptoms.includes(symptom)}
                  onChange={(event) =>
                    toggleSymptom(symptom, event.target.checked)
                  }
                />
                {SYMPTOM_LABELS[symptom]}
              </label>
            ))}
          </div>
          {symptomsIssue && (
            <span id="symptoms-error" className="field-error" role="alert">
              {getValidationMessage(symptomsIssue)}
            </span>
          )}
        </fieldset>

        <div className="form-field">
          <label htmlFor="notes">ملاحظات قصيرة (اختياري)</label>
          <textarea
            id="notes"
            rows={4}
            maxLength={250}
            value={notes}
            aria-invalid={Boolean(notesIssue)}
            aria-describedby={notesIssue ? "notes-error" : "notes-count"}
            onChange={(event) => setNotes(event.target.value)}
          />
          <span id="notes-count" className="field-hint">
            {Array.from(notes).length}/250
          </span>
          {notesIssue && (
            <span id="notes-error" className="field-error" role="alert">
              {getValidationMessage(notesIssue)}
            </span>
          )}
        </div>

        {submissionError && (
          <p className="form-error" role="alert">
            {submissionError}
          </p>
        )}

        <button className="primary-button" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "جارٍ تأكيد الحجز..." : "تأكيد الحجز"}
        </button>
      </form>
    </main>
  );
}
