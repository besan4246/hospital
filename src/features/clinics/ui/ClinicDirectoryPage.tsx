import { useState } from "react";
import { Link } from "react-router-dom";
import type { ClinicCatalogRepository } from "../../../data/repositories/clinic-catalog-repository";
import {
  listClinicDirectory,
  searchClinicDirectory,
} from "../application/clinic-use-cases";

interface ClinicDirectoryPageProps {
  repository: ClinicCatalogRepository;
}

export function ClinicDirectoryPage({
  repository,
}: ClinicDirectoryPageProps) {
  const [query, setQuery] = useState("");
  const clinics = repository.listClinics();
  const results = query
    ? searchClinicDirectory(query, repository)
    : listClinicDirectory(repository);

  return (
    <main className="page-main">
      <div className="page-heading">
        <p className="eyebrow">الرعاية تبدأ بخطوة</p>
        <h1>العيادات والتخصصات</h1>
        <p>استعرض العيادات والأطباء واختر الموعد المناسب لك.</p>
      </div>

      <div className="search-field">
        <label htmlFor="clinic-search">ابحث عن عيادة أو تخصص أو طبيب</label>
        <input
          id="clinic-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="مثال: طب الأطفال أو اسم الطبيب"
        />
      </div>

      {results.length === 0 ? (
        <section className="empty-state" aria-live="polite">
          <h2>
            {clinics.length === 0
              ? "لا توجد عيادات متاحة حاليًا"
              : "لا توجد نتائج مطابقة"}
          </h2>
          <p>
            {clinics.length === 0
              ? "يرجى المحاولة لاحقًا."
              : "جرّب البحث باسم عيادة أو تخصص أو طبيب آخر."}
          </p>
        </section>
      ) : (
        <section className="clinic-grid" aria-label="العيادات">
          {results.map(({ clinic, doctors }) => (
            <article
              aria-labelledby={`clinic-title-${clinic.id}`}
              className="clinic-card"
              key={clinic.id}
            >
              <p className="clinic-specialty">{clinic.specialty}</p>
              <h2 id={`clinic-title-${clinic.id}`}>{clinic.name}</h2>
              <p className="clinic-description">{clinic.description}</p>
              <div className="doctor-list">
                <h3>الأطباء</h3>
                {doctors.length > 0 ? (
                  <ul>
                    {doctors.map((doctor) => (
                      <li key={doctor.id}>
                        <Link to={`/doctors/${doctor.id}`}>
                          {doctor.name} <span>عرض المواعيد</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>لا يوجد أطباء متاحون في هذه العيادة حاليًا.</p>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
