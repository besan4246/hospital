import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { ClinicCatalogRepository } from "../../../data/repositories/clinic-catalog-repository";
import {
  BookingLockError,
  BookingStorageError,
} from "../../../data/repositories/local-storage-booking-repository";
import { SYMPTOM_LABELS } from "../../../domain/models/symptom";
import type { Booking } from "../../../domain/models/booking";
import { BookingUseCases } from "../application/booking-use-cases";
import { getCancelFailureMessage } from "./booking-messages";

interface AppointmentDetailsPageProps {
  catalog: ClinicCatalogRepository;
  bookingUseCases: BookingUseCases;
  onBookingChange: () => void;
  confirmation?: boolean;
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

export function AppointmentDetailsPage({
  catalog,
  bookingUseCases,
  onBookingChange,
  confirmation = false,
}: AppointmentDetailsPageProps) {
  const { bookingId = "" } = useParams();
  const [cancellationMessage, setCancellationMessage] = useState("");
  const [operationError, setOperationError] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);
  let booking: Booking | undefined;
  let storageError = false;

  try {
    booking = bookingUseCases.getBooking(bookingId);
  } catch (error) {
    if (error instanceof BookingStorageError) {
      storageError = true;
    } else {
      throw error;
    }
  }

  const handleCancellation = async () => {
    setCancellationMessage("");
    setOperationError("");
    setIsCancelling(true);
    try {
      const result = await bookingUseCases.cancelBooking(bookingId);
      if (!result.ok) {
        setCancellationMessage(getCancelFailureMessage(result));
        return;
      }
      onBookingChange();
    } catch (error) {
      if (error instanceof BookingStorageError) {
        setOperationError("تعذر تحديث الحجز في تخزين المتصفح.");
      } else if (error instanceof BookingLockError) {
        setOperationError("تعذر تأمين إلغاء الحجز بين علامات التبويب.");
      } else {
        throw error;
      }
    } finally {
      setIsCancelling(false);
    }
  };

  if (storageError) {
    return (
      <main className="page-main">
        <p className="form-error" role="alert">
          تعذر قراءة تفاصيل الحجز المحفوظة.
        </p>
      </main>
    );
  }

  if (!booking) {
    return (
      <main className="page-main">
        <section className="empty-state">
          <h1>الحجز غير موجود</h1>
          <p>لم نعثر على حجز بهذا الرقم في بيانات هذا المتصفح.</p>
          <Link className="text-link" to="/appointments">
            العودة إلى حجوزاتي
          </Link>
        </section>
      </main>
    );
  }

  const doctor = catalog.findDoctorById(booking.slot.doctorId);
  const clinic = catalog.findClinicById(booking.slot.clinicId);

  return (
    <main className="page-main">
      {confirmation && (
        <p className="success-banner" role="status">
          تم تأكيد الحجز بنجاح.
        </p>
      )}
      <div className="page-heading">
        <p className="eyebrow">الرقم المرجعي: {booking.referenceNumber}</p>
        <h1>تفاصيل الحجز</h1>
        <p>
          حالة الحجز: {booking.status === "confirmed" ? "مؤكد" : "ملغى"}
        </p>
      </div>

      <section className="detail-card" aria-label="بيانات الموعد">
        {booking.status === "cancelled" && (
          <p className="form-error" role="status">
            سبق إلغاء هذا الحجز.
          </p>
        )}
        <dl className="detail-list">
          <div>
            <dt>العيادة</dt>
            <dd>{clinic?.name ?? "بيانات العيادة غير متاحة"}</dd>
          </div>
          <div>
            <dt>الطبيب</dt>
            <dd>{doctor?.name ?? "بيانات الطبيب غير متاحة"}</dd>
          </div>
          <div>
            <dt>التاريخ</dt>
            <dd>{dateFormatter.format(booking.slot.startsAt)}</dd>
          </div>
          <div>
            <dt>الوقت</dt>
            <dd>
              {timeFormatter.format(booking.slot.startsAt)} –{" "}
              {timeFormatter.format(booking.slot.endsAt)}
            </dd>
          </div>
          <div>
            <dt>اسم صاحب الموعد</dt>
            <dd>{booking.patientName}</dd>
          </div>
          <div>
            <dt>رقم الهاتف</dt>
            <dd>{booking.phone}</dd>
          </div>
          {booking.email && (
            <div>
              <dt>البريد الإلكتروني</dt>
              <dd>{booking.email}</dd>
            </div>
          )}
        </dl>

        {booking.symptoms.length > 0 && (
          <section aria-labelledby="saved-symptoms">
            <h2 id="saved-symptoms">الأعراض المحددة</h2>
            <ul>
              {booking.symptoms.map((symptom) => (
                <li key={symptom}>{SYMPTOM_LABELS[symptom]}</li>
              ))}
            </ul>
          </section>
        )}
        {booking.notes && (
          <section aria-labelledby="saved-notes">
            <h2 id="saved-notes">الملاحظات</h2>
            <p>{booking.notes}</p>
          </section>
        )}

        {cancellationMessage && (
          <p className="form-error" role="alert">
            {cancellationMessage}
          </p>
        )}
        {operationError && (
          <p className="form-error" role="alert">
            {operationError}
          </p>
        )}
        <div className="detail-actions">
          {booking.status === "confirmed" && (
            <button
              className="secondary-button"
              type="button"
              disabled={isCancelling}
              onClick={handleCancellation}
            >
              {isCancelling ? "جارٍ إلغاء الحجز..." : "إلغاء الحجز"}
            </button>
          )}
          <Link className="text-link" to="/appointments">
            العودة إلى حجوزاتي
          </Link>
        </div>
      </section>
    </main>
  );
}
