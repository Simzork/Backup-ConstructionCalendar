
// For date-fns, it's fine to be usable on both client and server.

import { parseISO, addDays, getDay, format as formatDateFns, parse as parseDateFnsDate } from "date-fns";

// Helper function to calculate actual working dates, skipping weekends
export function calculateWorkingDates(startDateStr: string, durationDays: number): string[] {
  if (durationDays <= 0) durationDays = 1; // Treat 0 or negative as 1 day

  const activeDates: string[] = [];
  let currentDate = parseISO(startDateStr);
  let daysCounted = 0;

  while (daysCounted < durationDays) {
    const dayOfWeek = getDay(currentDate); // Sunday = 0, Saturday = 6
    if (dayOfWeek !== 0 && dayOfWeek !== 6) { // If not Sunday or Saturday
      activeDates.push(formatDateFns(currentDate, "yyyy-MM-dd"));
      daysCounted++;
    }
    if (daysCounted < durationDays) {
        currentDate = addDays(currentDate, 1);
    }
  }
  return activeDates;
}


// Helper function to count working days between two dates (YYYYMMDD format from ICS)
// endDateStrYYYYMMDD is exclusive
export function countWorkingDays(startDateStrYYYYMMDD: string, endDateStrYYYYMMDD: string): number {
  try {
    const startDate = parseDateFnsDate(startDateStrYYYYMMDD, 'yyyyMMdd', new Date());
    const endDate = parseDateFnsDate(endDateStrYYYYMMDD, 'yyyyMMdd', new Date());

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      console.error("Invalid date format for countWorkingDays:", startDateStrYYYYMMDD, endDateStrYYYYMMDD);
      return 1; // Default to 1 day if parsing fails
    }
    
    let count = 0;
    let currentDate = startDate;

    while (currentDate < endDate) {
      const dayOfWeek = getDay(currentDate); // Sunday = 0, Saturday = 6
      if (dayOfWeek !== 0 && dayOfWeek !== 6) { // If not Sunday or Saturday
        count++;
      }
      currentDate = addDays(currentDate, 1);
    }
    return Math.max(1, count); // Ensure at least 1 day
  } catch (error) {
    console.error("Error in countWorkingDays:", error);
    return 1; // Default to 1 day on error
  }
}

// Helper function to calculate a new start date after delaying by a number of working days
export function calculateNewStartDate(currentStartDateStr: string, delayByWorkingDays: number): string {
  if (delayByWorkingDays <= 0) {
    return currentStartDateStr; // No delay or invalid delay
  }

  let newDate = parseISO(currentStartDateStr);
  let workingDaysDelayed = 0;

  while (workingDaysDelayed < delayByWorkingDays) {
    newDate = addDays(newDate, 1);
    const dayOfWeek = getDay(newDate); // Sunday = 0, Saturday = 6
    if (dayOfWeek !== 0 && dayOfWeek !== 6) { // If not a weekend
      workingDaysDelayed++;
    }
  }
  return formatDateFns(newDate, "yyyy-MM-dd");
}

// Helper function to calculate a new start date after advancing by a number of working days
export function calculateNewEarlierStartDate(currentStartDateStr: string, advanceByWorkingDays: number): string {
  if (advanceByWorkingDays <= 0) {
    return currentStartDateStr;
  }

  let newDate = parseISO(currentStartDateStr);
  let workingDaysAdvanced = 0;

  while (workingDaysAdvanced < advanceByWorkingDays) {
    newDate = addDays(newDate, -1); // Subtract a day
    const dayOfWeek = getDay(newDate); // Sunday = 0, Saturday = 6
    if (dayOfWeek !== 0 && dayOfWeek !== 6) { // If not a weekend
      workingDaysAdvanced++;
    }
  }
  return formatDateFns(newDate, "yyyy-MM-dd");
}
    
