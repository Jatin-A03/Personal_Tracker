/**
 * Date, ISO Week, and Month utility functions.
 * All date operations use local calendar dates to prevent UTC timezone shifts.
 */
(function (global) {
  "use strict";

  const PAD = (num) => String(num).padStart(2, "0");

  /**
   * Formats a Date object into a local YYYY-MM-DD key.
   */
  function toDateKey(date) {
    return `${date.getFullYear()}-${PAD(date.getMonth() + 1)}-${PAD(date.getDate())}`;
  }

  /**
   * Parses a YYYY-MM-DD key into a local Date at midnight.
   */
  function parseDateKey(dateKey) {
    const [year, month, day] = dateKey.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  /**
   * Returns today's local YYYY-MM-DD key.
   */
  function getTodayKey() {
    return toDateKey(new Date());
  }

  /**
   * Shifts a YYYY-MM-DD key by a number of days.
   */
  function shiftDateKey(dateKey, deltaDays) {
    const d = parseDateKey(dateKey);
    d.setDate(d.getDate() + deltaDays);
    return toDateKey(d);
  }

  /**
   * Compares two YYYY-MM-DD strings chronologically (-1, 0, 1).
   */
  function compareDateKeys(a, b) {
    if (a < b) return -1;
    if (a > b) return 1;
    return 0;
  }

  /**
   * Formats a YYYY-MM-DD key for display.
   */
  function formatDateDisplay(dateKey) {
    const today = getTodayKey();
    const yesterday = shiftDateKey(today, -1);
    const tomorrow = shiftDateKey(today, 1);

    const date = parseDateKey(dateKey);
    const shortFormatted = date.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: date.getFullYear() !== parseDateKey(today).getFullYear() ? "numeric" : undefined
    });

    if (dateKey === today) return `Today · ${shortFormatted}`;
    if (dateKey === yesterday) return `Yesterday · ${shortFormatted}`;
    if (dateKey === tomorrow) return `Tomorrow · ${shortFormatted}`;

    return date.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  /**
   * Converts a local Date into an ISO-8601 week key ("YYYY-Www").
   */
  function toWeekKey(date) {
    // Copy date and set to nearest Thursday (ISO week-year rule)
    const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const dayNum = (target.getDay() + 6) % 7; // Monday = 0 .. Sunday = 6
    target.setDate(target.getDate() - dayNum + 3);

    const isoYear = target.getFullYear();
    const firstThursday = new Date(isoYear, 0, 4);
    const firstDayNum = (firstThursday.getDay() + 6) % 7;
    firstThursday.setDate(firstThursday.getDate() - firstDayNum + 3);

    const weekNumber = 1 + Math.round((target - firstThursday) / (7 * 24 * 60 * 60 * 1000));
    return `${isoYear}-W${PAD(weekNumber)}`;
  }

  /**
   * Returns the current ISO week key ("YYYY-Www").
   */
  function getCurrentWeekKey() {
    return toWeekKey(new Date());
  }

  /**
   * Parses an ISO week key ("YYYY-Www") and returns Monday & Sunday local Date objects.
   */
  function parseWeekKey(weekKey) {
    const match = /^(\d{4})-W(\d{2})$/.exec(weekKey);
    if (!match) {
      return parseWeekKey(getCurrentWeekKey());
    }
    const isoYear = Number(match[1]);
    const weekNum = Number(match[2]);

    // Jan 4 is always in ISO week 1
    const jan4 = new Date(isoYear, 0, 4);
    const jan4Day = (jan4.getDay() + 6) % 7;
    const week1Monday = new Date(isoYear, 0, 4 - jan4Day);

    const monday = new Date(week1Monday);
    monday.setDate(week1Monday.getDate() + (weekNum - 1) * 7);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    return {
      year: isoYear,
      week: weekNum,
      monday,
      sunday,
      startDateKey: toDateKey(monday),
      endDateKey: toDateKey(sunday)
    };
  }

  /**
   * Shifts an ISO week key by deltaWeeks.
   */
  function shiftWeekKey(weekKey, deltaWeeks) {
    const { monday } = parseWeekKey(weekKey);
    monday.setDate(monday.getDate() + deltaWeeks * 7);
    return toWeekKey(monday);
  }

  /**
   * Formats a week key into a human-friendly range label.
   */
  function formatWeekDisplay(weekKey) {
    const current = getCurrentWeekKey();
    const { week, monday, sunday } = parseWeekKey(weekKey);

    const sameYear = monday.getFullYear() === sunday.getFullYear();
    const startText = monday.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: sameYear ? undefined : "numeric"
    });
    const endText = sunday.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric"
    });

    if (weekKey === current) {
      return `This Week · ${startText} – ${endText}`;
    }
    return `Week ${week} · ${startText} – ${endText}`;
  }

  /**
   * Returns the current month key ("YYYY-MM").
   */
  function getCurrentMonthKey() {
    const now = new Date();
    return `${now.getFullYear()}-${PAD(now.getMonth() + 1)}`;
  }

  /**
   * Shifts a YYYY-MM key by deltaMonths.
   */
  function shiftMonthKey(monthKey, deltaMonths) {
    const [year, month] = monthKey.split("-").map(Number);
    const d = new Date(year, month - 1 + deltaMonths, 1);
    return `${d.getFullYear()}-${PAD(d.getMonth() + 1)}`;
  }

  /**
   * Formats a YYYY-MM key for display.
   */
  function formatMonthDisplay(monthKey) {
    const current = getCurrentMonthKey();
    const [year, month] = monthKey.split("-").map(Number);
    const d = new Date(year, month - 1, 1);
    const label = d.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric"
    });
    return monthKey === current ? `This Month · ${label}` : label;
  }

  global.DateUtils = {
    toDateKey,
    parseDateKey,
    getTodayKey,
    shiftDateKey,
    compareDateKeys,
    formatDateDisplay,
    toWeekKey,
    getCurrentWeekKey,
    parseWeekKey,
    shiftWeekKey,
    formatWeekDisplay,
    getCurrentMonthKey,
    shiftMonthKey,
    formatMonthDisplay
  };
})(window);
