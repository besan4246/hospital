import { useEffect, useMemo, useState } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { BookingUseCases } from "../features/booking/application/booking-use-cases";
import {
  BOOKING_STORAGE_KEY,
  BookingStorageError,
  LocalStorageBookingRepository,
} from "../data/repositories/local-storage-booking-repository";
import { BookingPage } from "../features/booking/ui/BookingPage";
import { AppointmentsPage } from "../features/booking/ui/AppointmentsPage";
import { AppointmentDetailsPage } from "../features/booking/ui/AppointmentDetailsPage";
import { StaticClinicCatalogRepository } from "../data/repositories/static-clinic-catalog-repository";
import type { ClinicCatalogRepository } from "../data/repositories/clinic-catalog-repository";
import { ClinicDirectoryPage } from "../features/clinics/ui/ClinicDirectoryPage";
import { DoctorPage } from "../features/clinics/ui/DoctorPage";

interface AppProps {
  repository?: ClinicCatalogRepository;
  bookingUseCases?: BookingUseCases;
  nowProvider?: () => Date;
  bookedSlotIds?: ReadonlySet<string>;
}

const defaultRepository = new StaticClinicCatalogRepository();
const defaultBookingUseCases = new BookingUseCases(
  new LocalStorageBookingRepository(),
  defaultRepository,
);
const defaultNowProvider = () => new Date();
const noBookedSlots: ReadonlySet<string> = new Set();
const logoUrl = new URL(
  "../../Hospital Appointment Booking Logo.png",
  import.meta.url,
).href;

function SiteHeader() {
  return (
    <header className="site-header">
      <Link to="/clinics" aria-label="العودة إلى الرئيسية">
        <img className="site-logo" src={logoUrl} alt="حجز مواعيد المستشفى" />
      </Link>
      <nav aria-label="التنقل الرئيسي">
        <Link to="/clinics">العيادات</Link>
        <Link to="/appointments">حجوزاتي</Link>
      </nav>
    </header>
  );
}

function NotFoundPage() {
  return (
    <main className="page-main">
      <section className="empty-state">
        <h1>الصفحة غير موجودة</h1>
        <Link className="text-link" to="/clinics">
          العودة إلى العيادات
        </Link>
      </section>
    </main>
  );
}

export function App({
  repository = defaultRepository,
  bookingUseCases = defaultBookingUseCases,
  nowProvider = defaultNowProvider,
  bookedSlotIds = noBookedSlots,
}: AppProps) {
  const [bookingVersion, setBookingVersion] = useState(0);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === BOOKING_STORAGE_KEY || event.key === null) {
        setBookingVersion((version) => version + 1);
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const bookingState = useMemo(() => {
    try {
      return {
        bookedSlotIds: new Set([
          ...bookedSlotIds,
          ...bookingUseCases.getBookedSlotIds(),
        ]),
        storageUnavailable: false,
      };
    } catch (error) {
      if (error instanceof BookingStorageError) {
        return {
          bookedSlotIds: new Set(bookedSlotIds),
          storageUnavailable: true,
        };
      }
      throw error;
    }
  }, [bookingUseCases, bookedSlotIds, bookingVersion]);
  const handleBookingChange = () => setBookingVersion((version) => version + 1);

  return (
    <BrowserRouter>
      <div className="app-shell">
        <div className="page">
          <SiteHeader />
          {bookingState.storageUnavailable && (
            <p className="form-error storage-warning" role="alert">
              تعذر قراءة الحجوزات المحفوظة؛ لن نؤكد حجزًا جديدًا حتى يمكن
              التحقق من توفر الموعد.
            </p>
          )}
          <Routes>
            <Route
              path="/"
              element={<ClinicDirectoryPage repository={repository} />}
            />
            <Route
              path="/clinics"
              element={<ClinicDirectoryPage repository={repository} />}
            />
            <Route
              path="/doctors/:doctorId"
              element={
                <DoctorPage
                  repository={repository}
                  nowProvider={nowProvider}
                  bookedSlotIds={bookingState.bookedSlotIds}
                />
              }
            />
            <Route
              path="/booking/:doctorId/:slotId"
              element={
                <BookingPage
                  catalog={repository}
                  bookingUseCases={bookingUseCases}
                  nowProvider={nowProvider}
                  bookedSlotIds={bookingState.bookedSlotIds}
                  onBookingChange={handleBookingChange}
                />
              }
            />
            <Route
              path="/appointments"
              element={
                <AppointmentsPage
                  catalog={repository}
                  bookingUseCases={bookingUseCases}
                />
              }
            />
            <Route
              path="/appointments/:bookingId/confirmation"
              element={
                <AppointmentDetailsPage
                  catalog={repository}
                  bookingUseCases={bookingUseCases}
                  onBookingChange={handleBookingChange}
                  confirmation
                />
              }
            />
            <Route
              path="/appointments/:bookingId"
              element={
                <AppointmentDetailsPage
                  catalog={repository}
                  bookingUseCases={bookingUseCases}
                  onBookingChange={handleBookingChange}
                />
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}
