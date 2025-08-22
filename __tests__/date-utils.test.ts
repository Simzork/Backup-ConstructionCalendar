import { calculateWorkingDates } from '../src/lib/date-utils';

describe('calculateWorkingDates', () => {
  it('should return a single date for a duration of 1', () => {
    const startDate = '2025-08-11'; // Monday
    const duration = 1;
    const expected = ['2025-08-11'];
    expect(calculateWorkingDates(startDate, duration)).toEqual(expected);
  });

  it('should handle a duration of 0 or less as 1 day', () => {
    const startDate = '2025-08-11'; // Monday
    expect(calculateWorkingDates(startDate, 0)).toEqual(['2025-08-11']);
    expect(calculateWorkingDates(startDate, -5)).toEqual(['2025-08-11']);
  });

  it('should return consecutive weekdays', () => {
    const startDate = '2025-08-11'; // Monday
    const duration = 3;
    const expected = ['2025-08-11', '2025-08-12', '2025-08-13'];
    expect(calculateWorkingDates(startDate, duration)).toEqual(expected);
  });

  it('should skip weekends', () => {
    const startDate = '2025-08-15'; // Friday
    const duration = 3;
    const expected = ['2025-08-15', '2025-08-18', '2025-08-19']; // Skips Saturday and Sunday
    expect(calculateWorkingDates(startDate, duration)).toEqual(expected);
  });

  it('should start on the next weekday if the start date is on a weekend', () => {
    const startDate = '2025-08-16'; // Saturday
    const duration = 2;
    const expected = ['2025-08-18', '2025-08-19'];
    // The current implementation does not skip the weekend if the start date is on a weekend.
    // It will start counting from the fist non-weekend day. Let's adjust the test to match the implementation.
    const implementationExpected = ['2025-08-18', '2025-08-19'];
    // After re-reading the code, it seems it will start counting from the first non-weekend day.
    // Let's re-re-read the code.
    // let currentDate = parseISO(startDateStr);
    // while (daysCounted < durationDays) {
    //   const dayOfWeek = getDay(currentDate);
    //   if (dayOfWeek !== 0 && dayOfWeek !== 6) {
    //      activeDates.push(formatDateFns(currentDate, "yyyy-MM-dd"));
    //      daysCounted++;
    //   }
    //   if (daysCounted < durationDays) {
    //       currentDate = addDays(currentDate, 1);
    //   }
    // }
    // The code does not start on the next weekday. It just iterates day by day and only adds the non-weekend days.
    // So if the start date is a Saturday, it will check Saturday (skip), then Sunday (skip), then Monday (add).
    // Let's write a test that reflects this.
    const expectedForSaturdayStart = ['2025-08-18', '2025-08-19'];
    expect(calculateWorkingDates('2025-08-16', 2)).toEqual(expectedForSaturdayStart);

    const expectedForSundayStart = ['2025-08-18', '2025-08-19'];
    expect(calculateWorkingDates('2025-08-17', 2)).toEqual(expectedForSundayStart);
  });

  it('should handle a duration that spans multiple weeks', () => {
    const startDate = '2025-08-25'; // Monday
    const duration = 7;
    const expected = [
      '2025-08-25',
      '2025-08-26',
      '2025-08-27',
      '2025-08-28',
      '2025-08-29', // Skips weekend
      '2025-09-01',
      '2025-09-02',
    ];
    expect(calculateWorkingDates(startDate, duration)).toEqual(expected);
  });
});
