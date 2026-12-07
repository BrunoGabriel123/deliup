const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface ScheduleInterval {
  weekday: number;
  openTime: string;
  closeTime: string;
}

export interface SpecialDay {
  date: string;
  closed: boolean;
  openTime?: string | null;
  closeTime?: string | null;
}

export function zonedCalendar(date: Date, timeZone: string): {
  weekday: number;
  date: string;
  minutes: number;
} {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
  let hour = Number(parts.hour);
  if (hour === 24) {
    hour = 0;
  }
  const weekday = WEEKDAYS.indexOf(parts.weekday ?? '');
  return {
    weekday,
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: hour * 60 + Number(parts.minute),
  };
}

export function parseClock(value: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) {
    throw new Error(`Invalid clock time: ${value}`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

function covers(minutes: number, openTime: string, closeTime: string): boolean {
  const open = parseClock(openTime);
  const close = parseClock(closeTime);
  if (close === open) {
    return false;
  }
  if (close > open) {
    return minutes >= open && minutes < close;
  }
  return minutes >= open || minutes < close;
}

export function isRestaurantOpen(input: {
  now: Date;
  timeZone: string;
  status: string;
  isManuallyClosed: boolean;
  intervals: ScheduleInterval[];
  specialDays: SpecialDay[];
}): boolean {
  if (input.status !== 'ACTIVE' || input.isManuallyClosed) {
    return false;
  }
  const local = zonedCalendar(input.now, input.timeZone);
  const special = input.specialDays.find((day) => day.date === local.date);
  if (special) {
    if (special.closed) {
      return false;
    }
    if (special.openTime && special.closeTime) {
      return covers(local.minutes, special.openTime, special.closeTime);
    }
    return false;
  }
  return input.intervals.some(
    (interval) => interval.weekday === local.weekday && covers(local.minutes, interval.openTime, interval.closeTime),
  );
}
