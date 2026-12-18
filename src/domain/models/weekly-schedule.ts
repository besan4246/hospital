export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface WeeklySchedule {
  id: string;
  doctorId: string;
  serviceId: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
}
