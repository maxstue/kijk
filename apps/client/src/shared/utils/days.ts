import { format } from 'date-fns';

/** Formats a date as the calendar day that the API expects. */
export const toDay = (date: Date) => format(date, 'yyyy-MM-dd');

/** The user's current day; the API does not know time zones. */
export const getToday = () => toDay(new Date());
