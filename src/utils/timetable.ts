import { PeriodSlot, TeacherRoutine, WeekDay } from './types';

export const WEEK_DAYS: WeekDay[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface PeriodMeta {
  num: string;
  label: string;
  time: string;
}

export const PERIODS: PeriodMeta[] = [
  { num: '1', label: 'Period 1', time: '08:00 – 08:40' },
  { num: '2', label: 'Period 2', time: '08:40 – 09:20' },
  { num: '3', label: 'Period 3', time: '09:20 – 10:00' },
  { num: '4', label: 'Period 4', time: '10:00 – 10:40' },
  { num: '5', label: 'Period 5', time: '11:05 – 11:45' }, // after recess
  { num: '6', label: 'Period 6', time: '11:45 – 12:25' },
  { num: '7', label: 'Period 7', time: '12:25 – 01:05' },
  { num: '8', label: 'Period 8', time: '01:05 – 01:45' },
];

export function getTodayWeekDay(): WeekDay {
  const day = new Date().getDay(); // 0=Sun, 1=Mon..6=Sat
  if (day >= 1 && day <= 6) {
    return WEEK_DAYS[day - 1];
  }
  return 'Mon';
}

export function getSlot(
  routine: TeacherRoutine | undefined,
  day: WeekDay,
  periodNum: string
): PeriodSlot | null {
  return routine?.schedule?.[day]?.[periodNum] || null;
}

export function countWeeklyPeriods(routine: TeacherRoutine | undefined): number {
  if (!routine?.schedule) return 0;
  let count = 0;
  for (const day of WEEK_DAYS) {
    const dayMap = routine.schedule[day];
    if (!dayMap) continue;
    for (const p of PERIODS) {
      if (dayMap[p.num]?.className) count += 1;
    }
  }
  return count;
}
