import type { Clinic } from "../../domain/models/clinic";
import type { Doctor } from "../../domain/models/doctor";
import type { Service } from "../../domain/models/service";
import type { WeeklySchedule } from "../../domain/models/weekly-schedule";

export interface ClinicCatalogRepository {
  listClinics(): Clinic[];
  findClinicById(clinicId: string): Clinic | undefined;
  listDoctors(): Doctor[];
  listDoctorsByClinic(clinicId: string): Doctor[];
  findDoctorById(doctorId: string): Doctor | undefined;
  findServiceById(serviceId: string): Service | undefined;
  listSchedulesByDoctor(doctorId: string): WeeklySchedule[];
}
