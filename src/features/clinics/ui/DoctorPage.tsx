import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { ClinicCatalogRepository } from "../../../data/repositories/clinic-catalog-repository";
import type { AppointmentSlot } from "../../../domain/models/appointment-slot";
import { getDoctorPageData } from "../application/clinic-use-cases";

interface DoctorPageProps {
  repository: ClinicCatalogRepository;
  nowProvider: () => Date;
  bookedSlotIds: ReadonlySet<string>;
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

interface AppointmentDay {
  key: string;
  label: string;
  appointments: AppointmentSlot[];
}

function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function groupAppointmentsByDay(
  appointments: readonly AppointmentSlot[],
): AppointmentDay[] {
  const days = new Map<string, AppointmentDay>();

  for (const appointment of appointments) {
    const key = getLocalDateKey(appointment.startsAt);
    const day = days.get(key);

    if (day) {
      day.appointments.push(appointment);
    } else {
      days.set(key, {
        key,
        label: dateFormatter.format(appointment.startsAt),
        appointments: [appointment],
      });
    }
  }

  return Array.from(days.values());
}

export function DoctorPage({
  repository,
  nowProvider,
  bookedSlotIds,
}: DoctorPageProps) {
  const { doctorId = "" } = useParams();
  const page = getDoctorPageData(
    doctorId,
    repository,
    nowProvider(),
    bookedSlotIds,
  );
  const appointmentDays = groupAppointmentsByDay(page?.appointments ?? []);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState("");
  const [selectedDayKey, setSelectedDayKey] = useState("");
  const selectedDay = appointmentDays.find((day) => day.key === selectedDayKey);
  const selectedAppointment = selectedDay?.appointments.find(
    (appointment) => appointment.id === selectedAppointmentId,
  );

  if (!page) {
    return (
      <main className="page-main">
        <section className="empty-state">
          <h1>الطبيب غير موجود</h1>
          <p>لم نتمكن من العثور على بيانات هذا الطبيب.</p>
          <Link className="text-link" to="/clinics">
            العودة إلى العيادات
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="page-main">
      <Link className="back-link" to="/clinics">
        العودة إلى العيادات
      </Link>
      <div className="page-heading">
        <p className="eyebrow">{page.clinic.name}</p>
        <h1>{page.doctor.name}</h1>
        <p>{page.clinic.specialty}</p>
      </div>

      <section className="appointments-section" aria-labelledby="appointments-title">
        <h2 id="appointments-title">المواعيد المتاحة</h2>
        {page.appointments.length === 0 ? (
          <div className="empty-state" aria-live="polite">
            <p>لا توجد مواعيد متاحة خلال الأيام الأربعة عشر القادمة.</p>
          </div>
        ) : (
          <div className="appointment-selectors">
            <label className="form-field">
              <span>اليوم</span>
              <select
                value={selectedDay?.key ?? ""}
                onChange={(event) => {
                  setSelectedDayKey(event.currentTarget.value);
                  setSelectedAppointmentId("");
                }}
              >
                <option value="">اختر اليوم</option>
                {appointmentDays.map((day) => (
                  <option key={day.key} value={day.key}>
                    {day.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>الوقت</span>
              <select
                value={selectedAppointment?.id ?? ""}
                disabled={!selectedDay}
                onChange={(event) =>
                  setSelectedAppointmentId(event.currentTarget.value)
                }
              >
                <option value="">
                  {selectedDay ? "اختر الوقت" : "اختر اليوم أولًا"}
                </option>
                {selectedDay?.appointments.map((appointment) => (
                  <option key={appointment.id} value={appointment.id}>
                    {timeFormatter.format(appointment.startsAt)} –{" "}
                    {timeFormatter.format(appointment.endsAt)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        {selectedAppointment && (
          <Link
            className="primary-button booking-link"
            to={`/booking/${page.doctor.id}/${encodeURIComponent(selectedAppointment.id)}`}
          >
            متابعة الحجز
          </Link>
        )}
      </section>
    </main>
  );
}
