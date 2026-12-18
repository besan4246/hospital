import { describe, expect, it } from "vitest";
import { StaticClinicCatalogRepository } from "./static-clinic-catalog-repository";

describe("static clinic catalog repository", () => {
  it("returns linked clinics, doctors, services, and weekly schedules", () => {
    const repository = new StaticClinicCatalogRepository();
    const clinics = repository.listClinics();
    const doctors = repository.listDoctors();

    expect(clinics).toHaveLength(3);

    for (const doctor of doctors) {
      expect(repository.findClinicById(doctor.clinicId)).toBeDefined();
      expect(
        repository.listDoctorsByClinic(doctor.clinicId),
      ).toContainEqual(doctor);

      const schedules = repository.listSchedulesByDoctor(doctor.id);
      expect(schedules.length).toBeGreaterThan(0);

      for (const schedule of schedules) {
        expect(schedule.doctorId).toBe(doctor.id);
        expect(repository.findServiceById(schedule.serviceId)).toBeDefined();
      }
    }
  });

  it("returns empty or undefined results for unknown identifiers", () => {
    const repository = new StaticClinicCatalogRepository();

    expect(repository.findClinicById("missing")).toBeUndefined();
    expect(repository.findDoctorById("missing")).toBeUndefined();
    expect(repository.findServiceById("missing")).toBeUndefined();
    expect(repository.listDoctorsByClinic("missing")).toEqual([]);
    expect(repository.listSchedulesByDoctor("missing")).toEqual([]);
  });
});
