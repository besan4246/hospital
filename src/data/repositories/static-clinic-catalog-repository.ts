import {
  clinics,
  doctors,
  services,
  weeklySchedules,
} from "../static/clinic-catalog";
import type { ClinicCatalogRepository } from "./clinic-catalog-repository";

export class StaticClinicCatalogRepository
  implements ClinicCatalogRepository
{
  listClinics() {
    return clinics.map((clinic) => ({ ...clinic }));
  }

  findClinicById(clinicId: string) {
    const clinic = clinics.find((item) => item.id === clinicId);
    return clinic ? { ...clinic } : undefined;
  }

  listDoctors() {
    return doctors.map((doctor) => ({ ...doctor }));
  }

  listDoctorsByClinic(clinicId: string) {
    return doctors
      .filter((doctor) => doctor.clinicId === clinicId)
      .map((doctor) => ({ ...doctor }));
  }

  findDoctorById(doctorId: string) {
    const doctor = doctors.find((item) => item.id === doctorId);
    return doctor ? { ...doctor } : undefined;
  }

  findServiceById(serviceId: string) {
    const service = services.find((item) => item.id === serviceId);
    return service ? { ...service } : undefined;
  }

  listSchedulesByDoctor(doctorId: string) {
    return weeklySchedules
      .filter((schedule) => schedule.doctorId === doctorId)
      .map((schedule) => ({ ...schedule }));
  }
}
