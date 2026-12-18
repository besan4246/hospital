import type { Clinic } from "../../../domain/models/clinic";
import type { Doctor } from "../../../domain/models/doctor";
import type { AppointmentSlot } from "../../../domain/models/appointment-slot";
import type { WeeklySchedule } from "../../../domain/models/weekly-schedule";
import type { ClinicCatalogRepository } from "../../../data/repositories/clinic-catalog-repository";
import { generateAppointmentSlots } from "../../../domain/rules/appointment-slot-generation";

export interface ClinicDirectoryEntry {
  clinic: Clinic;
  doctors: Doctor[];
}

export interface DoctorPageData {
  doctor: Doctor;
  clinic: Clinic;
  schedules: WeeklySchedule[];
  appointments: AppointmentSlot[];
}

function normalizeSearchText(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

export function listClinicDirectory(
  repository: ClinicCatalogRepository,
): ClinicDirectoryEntry[] {
  return repository.listClinics().map((clinic) => ({
    clinic,
    doctors: repository.listDoctorsByClinic(clinic.id),
  }));
}

export function searchClinicDirectory(
  query: string,
  repository: ClinicCatalogRepository,
): ClinicDirectoryEntry[] {
  const normalizedQuery = normalizeSearchText(query);
  const directory = listClinicDirectory(repository);

  if (!normalizedQuery) {
    return directory;
  }

  return directory.flatMap(({ clinic, doctors }) => {
    const clinicMatches = [clinic.name, clinic.specialty]
      .map(normalizeSearchText)
      .some((value) => value.includes(normalizedQuery));

    if (clinicMatches) {
      return [{ clinic, doctors }];
    }

    const matchingDoctors = doctors.filter((doctor) =>
      normalizeSearchText(doctor.name).includes(normalizedQuery),
    );

    return matchingDoctors.length > 0
      ? [{ clinic, doctors: matchingDoctors }]
      : [];
  });
}

export function getDoctorPageData(
  doctorId: string,
  repository: ClinicCatalogRepository,
  now: Date = new Date(),
  bookedSlotIds: ReadonlySet<string> = new Set(),
): DoctorPageData | undefined {
  const doctor = repository.findDoctorById(doctorId);
  if (!doctor) {
    return undefined;
  }

  const clinic = repository.findClinicById(doctor.clinicId);
  if (!clinic) {
    throw new Error(
      `Clinic "${doctor.clinicId}" for doctor "${doctor.id}" was not found.`,
    );
  }

  const schedules = repository.listSchedulesByDoctor(doctor.id);
  const serviceIds = [...new Set(schedules.map((schedule) => schedule.serviceId))];
  const services = serviceIds.map((serviceId) => {
    const service = repository.findServiceById(serviceId);
    if (!service) {
      throw new Error(
        `Service "${serviceId}" for doctor "${doctor.id}" was not found.`,
      );
    }
    return service;
  });

  return {
    doctor,
    clinic,
    schedules,
    appointments: generateAppointmentSlots({
      doctorId: doctor.id,
      clinicId: clinic.id,
      schedules,
      services,
      now,
      bookedSlotIds,
    }),
  };
}
