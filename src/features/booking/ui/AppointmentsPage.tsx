import { Link } from "react-router-dom";
import type { ClinicCatalogRepository } from "../../../data/repositories/clinic-catalog-repository";
import { BookingStorageError } from "../../../data/repositories/local-storage-booking-repository";
import type { Booking } from "../../../domain/models/booking";
import type { BookingUseCases } from "../application/booking-use-cases";

interface AppointmentsPageProps {
  catalog: ClinicCatalogRepository;
  bookingUseCases: BookingUseCases;
}

const dateFormatter = new Intl.DateTimeFormat("ar", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

const timeFormatter = new Intl.DateTimeFormat("ar", {
  hour: "2-digit",
  minute: "2-digit",
});

export function AppointmentsPage({
  catalog,
  bookingUseCases,
}: AppointmentsPageProps) {
  let bookings: Booking[] = [];
  let storageError = false;

  try {
    bookings = bookingUseCases
      .listBookings()
      .sort((left, right) => left.slot.startsAt.getTime() - right.slot.startsAt.getTime());
  } catch (error) {
    if (error instanceof BookingStorageError) {
      bookings = [];
      storageError = true;
    } else {
      throw error;
    }
  }

  return (
    <main className="page-main">
      <div className="page-heading">
        <h1>حجوزاتي</h1>
        <p>راجع مواعيدك وحالة كل حجز.</p>
      </div>

      {storageError ? (
        <p className="form-error" role="alert">
          تعذر قراءة الحجوزات المحفوظة في هذا المتصفح.
        </p>
      ) : bookings.length === 0 ? (
        <section className="empty-state">
          <h2>لا توجد حجوزات مسجلة</h2>
          <p>يمكنك استعراض العيادات لاختيار موعد.</p>
          <Link className="text-link" to="/clinics">
            استعراض العيادات
          </Link>
        </section>
      ) : (
        <section className="booking-list" aria-label="قائمة الحجوزات">
          {bookings.map((booking) => {
            const doctor = catalog.findDoctorById(booking.slot.doctorId);
            const clinic = catalog.findClinicById(booking.slot.clinicId);

            return (
              <article
                className="booking-card"
                aria-labelledby={`booking-${booking.id}`}
                key={booking.id}
              >
                <div>
                  <h2 id={`booking-${booking.id}`}>
                    {clinic?.name ?? "بيانات العيادة غير متاحة"}
                  </h2>
                  <p>{doctor?.name ?? "بيانات الطبيب غير متاحة"}</p>
                  <p>
                    {dateFormatter.format(booking.slot.startsAt)} ·{" "}
                    {timeFormatter.format(booking.slot.startsAt)}
                  </p>
                  <span
                    className={`status-badge status-${booking.status}`}
                    aria-label={`حالة الحجز: ${booking.status === "confirmed" ? "مؤكد" : "ملغى"}`}
                  >
                    {booking.status === "confirmed" ? "مؤكد" : "ملغى"}
                  </span>
                </div>
                <Link
                  className="text-link"
                  to={`/appointments/${encodeURIComponent(booking.id)}`}
                >
                  عرض التفاصيل
                </Link>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
