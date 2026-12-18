import type { Clinic } from "../../domain/models/clinic";
import type { Doctor } from "../../domain/models/doctor";
import type { Service } from "../../domain/models/service";
import type {
  DayOfWeek,
  WeeklySchedule,
} from "../../domain/models/weekly-schedule";

export const clinics: readonly Clinic[] = [
  {
    id: "cardiology",
    name: "عيادة القلب",
    specialty: "أمراض القلب",
    description: "متابعة صحة القلب والأوعية الدموية.",
  },
  {
    id: "pediatrics",
    name: "عيادة الأطفال",
    specialty: "طب الأطفال",
    description: "الرعاية الصحية للأطفال.",
  },
  {
    id: "ophthalmology",
    name: "عيادة العيون",
    specialty: "طب العيون",
    description: "فحوصات ومتابعة صحة العيون.",
  },
];

export const doctors: readonly Doctor[] = [
  {
    id: "doctor-samer-nasser",
    name: "د. سامر ناصر",
    clinicId: "cardiology",
  },
  {
    id: "doctor-layla-hassan",
    name: "د. ليلى حسن",
    clinicId: "pediatrics",
  },
  {
    id: "doctor-maha-amin",
    name: "د. مها أمين",
    clinicId: "ophthalmology",
  },
];

export const services: readonly Service[] = [
  {
    id: "consultation",
    name: "استشارة",
    durationMinutes: 30,
  },
];

const workingDays: readonly DayOfWeek[] = [0, 1, 2, 3, 4];

export const weeklySchedules: readonly WeeklySchedule[] = doctors.flatMap(
  (doctor) =>
    workingDays.map((dayOfWeek) => ({
      id: `${doctor.id}-${dayOfWeek}`,
      doctorId: doctor.id,
      serviceId: "consultation",
      dayOfWeek,
      startTime: "09:00",
      endTime: "12:00",
    })),
);
