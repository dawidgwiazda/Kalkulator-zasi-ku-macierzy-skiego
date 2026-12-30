import {
  MAX_ALLOWED_YEAR,
  MIN_ALLOWED_YEAR,
  POLISH_MONTHS,
} from '../../utils/zusDatesAndWindow';

export const PICKER_MIN_YEAR = MIN_ALLOWED_YEAR;
export const PICKER_MAX_YEAR = MAX_ALLOWED_YEAR;

export const POLISH_WEEKDAYS_SHORT = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'] as const;

export const POLISH_MONTHS_SHORT_LABELS = [
  'Sty',
  'Lut',
  'Mar',
  'Kwi',
  'Maj',
  'Cze',
  'Lip',
  'Sie',
  'Wrz',
  'Paź',
  'Lis',
  'Gru',
] as const;

export const POLISH_MONTHS_FULL = POLISH_MONTHS;

export const PICKER_YEARS: number[] = Array.from(
  { length: PICKER_MAX_YEAR - PICKER_MIN_YEAR + 1 },
  (_, idx) => PICKER_MIN_YEAR + idx
);

export type DateParseResult =
  | { ok: true; iso: string }
  | { ok: false; reason: 'empty' | 'format' | 'calendar' | 'range' };

export type MonthParseResult =
  | { ok: true; monthKey: string }
  | { ok: false; reason: 'empty' | 'format' | 'range' };

export interface CalendarDayCell {
  iso: string;
  day: number;
  year: number;
  month: number; // 1..12
  inCurrentMonth: boolean;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function buildISODate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function buildMonthKey(year: number, month: number): string {
  return `${year}-${pad2(month)}`;
}

export function isValidCalendarYMD(year: number, month: number, day: number): boolean {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

/**
 * Formatuje poprawną datę ISO (YYYY-MM-DD) do polskiego zapisu DD.MM.RRRR.
 */
export function formatISOToPolishDate(iso: string | undefined | null): string {
  if (!iso) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCalendarYMD(year, month, day)) return '';
  return `${pad2(day)}.${pad2(month)}.${year}`;
}

/**
 * Formatuje klucz miesiąca (YYYY-MM) do polskiego zapisu MM.RRRR.
 */
export function formatMonthKeyToPolish(monthKey: string | undefined | null): string {
  if (!monthKey) return '';
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey.trim());
  if (!match) return '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return '';
  return `${pad2(month)}.${year}`;
}

/**
 * Parsuje ręczny wpis daty z klawiatury:
 * - DD.MM.RRRR, DD-MM-RRRR, DD/MM/RRRR (także bez wiodących zer, np. 1.6.2024)
 * - RRRR-MM-DD (ISO, np. po wklejeniu)
 * - 8 cyfr DDMMRRRR (np. 15102026 — wygodne na telefonie)
 */
export function parsePolishDateInput(raw: string): DateParseResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, reason: 'empty' };
  }

  let day: number;
  let month: number;
  let year: number;

  const polishMatch = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(trimmed);
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  const digits8Match = /^(\d{2})(\d{2})(\d{4})$/.exec(trimmed);

  if (polishMatch) {
    day = Number(polishMatch[1]);
    month = Number(polishMatch[2]);
    year = Number(polishMatch[3]);
  } else if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (digits8Match) {
    day = Number(digits8Match[1]);
    month = Number(digits8Match[2]);
    year = Number(digits8Match[3]);
  } else {
    return { ok: false, reason: 'format' };
  }

  if (year < PICKER_MIN_YEAR || year > PICKER_MAX_YEAR) {
    return { ok: false, reason: 'range' };
  }
  if (!isValidCalendarYMD(year, month, day)) {
    return { ok: false, reason: 'calendar' };
  }

  return { ok: true, iso: buildISODate(year, month, day) };
}

/**
 * Parsuje ręczny wpis miesiąca z klawiatury:
 * - MM.RRRR, MM-RRRR, MM/RRRR (także bez wiodącego zera, np. 6.2025)
 * - RRRR-MM (ISO, np. 2025-06)
 * - 6 cyfr MMRRRR (np. 012026 — wygodne na telefonie)
 */
export function parsePolishMonthInput(raw: string): MonthParseResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, reason: 'empty' };
  }

  let month: number;
  let year: number;

  const polishMatch = /^(\d{1,2})[./-](\d{4})$/.exec(trimmed);
  const isoMatch = /^(\d{4})-(\d{1,2})$/.exec(trimmed);
  const digits6Match = /^(\d{2})(\d{4})$/.exec(trimmed);

  if (polishMatch) {
    month = Number(polishMatch[1]);
    year = Number(polishMatch[2]);
  } else if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
  } else if (digits6Match) {
    month = Number(digits6Match[1]);
    year = Number(digits6Match[2]);
  } else {
    return { ok: false, reason: 'format' };
  }

  if (month < 1 || month > 12) {
    return { ok: false, reason: 'format' };
  }
  if (year < PICKER_MIN_YEAR || year > PICKER_MAX_YEAR) {
    return { ok: false, reason: 'range' };
  }

  return { ok: true, monthKey: buildMonthKey(year, month) };
}

/**
 * Zwraca dzisiejszą datę lokalną w formacie YYYY-MM-DD.
 */
export function getLocalTodayISO(now: Date = new Date()): string {
  return buildISODate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/**
 * Zwraca bieżący miesiąc lokalny w formacie YYYY-MM.
 */
export function getLocalCurrentMonthKey(now: Date = new Date()): string {
  return buildMonthKey(now.getFullYear(), now.getMonth() + 1);
}

/**
 * Wyznacza domyślny miesiąc (rok, miesiąc 1..12) dla otwieranego DatePicker:
 * - Jeśli `value` jest poprawną datą w 1990–2050, otwiera na niej.
 * - Jeśli pole jest puste, używa `todayISO` dopasowanego (clamped) do zakresu `[min, max]`,
 *   aby nigdy nie startować w 1990 r.
 */
export function resolveInitialDateView(options: {
  value?: string;
  min?: string;
  max?: string;
  todayISO?: string;
}): { year: number; month: number } {
  const parsedVal = options.value ? parsePolishDateInput(options.value) : null;
  if (parsedVal?.ok) {
    return {
      year: Number(parsedVal.iso.slice(0, 4)),
      month: Number(parsedVal.iso.slice(5, 7)),
    };
  }

  const parsedMin = options.min ? parsePolishDateInput(options.min) : null;
  const parsedMax = options.max ? parsePolishDateInput(options.max) : null;
  const minISO = parsedMin?.ok ? parsedMin.iso : undefined;
  const maxISO = parsedMax?.ok ? parsedMax.iso : undefined;

  let anchor = options.todayISO ?? getLocalTodayISO();
  if (minISO && anchor < minISO) {
    anchor = minISO;
  }
  if (maxISO && anchor > maxISO) {
    anchor = maxISO;
  }
  if (minISO && anchor < minISO) {
    anchor = minISO;
  }

  const year = Math.min(
    PICKER_MAX_YEAR,
    Math.max(PICKER_MIN_YEAR, Number(anchor.slice(0, 4)) || 2026)
  );
  const month = Math.min(12, Math.max(1, Number(anchor.slice(5, 7)) || 1));
  return { year, month };
}

/**
 * Wyznacza domyślny rok dla otwieranego MonthPicker:
 * - Jeśli `value` jest poprawnym miesiącem w 1990–2050, otwiera na jego roku.
 * - Jeśli pole jest puste, dopasowuje bieżący miesiąc do `[min, max]`.
 */
export function resolveInitialMonthViewYear(options: {
  value?: string;
  min?: string;
  max?: string;
  currentMonthKey?: string;
}): number {
  const parsedVal = options.value ? parsePolishMonthInput(options.value) : null;
  if (parsedVal?.ok) {
    return Number(parsedVal.monthKey.slice(0, 4));
  }

  const parsedMin = options.min ? parsePolishMonthInput(options.min) : null;
  const parsedMax = options.max ? parsePolishMonthInput(options.max) : null;
  const minKey = parsedMin?.ok ? parsedMin.monthKey : undefined;
  const maxKey = parsedMax?.ok ? parsedMax.monthKey : undefined;

  let anchor = options.currentMonthKey ?? getLocalCurrentMonthKey();
  if (minKey && anchor < minKey) {
    anchor = minKey;
  }
  if (maxKey && anchor > maxKey) {
    anchor = maxKey;
  }
  if (minKey && anchor < minKey) {
    anchor = minKey;
  }

  return Math.min(
    PICKER_MAX_YEAR,
    Math.max(PICKER_MIN_YEAR, Number(anchor.slice(0, 4)) || 2026)
  );
}

/**
 * Buduje pełną 42-komórkową (6 tygodni × 7 dni) siatkę kalendarza zaczynającą się od poniedziałku (Pn–Nd).
 */
export function buildCalendarMonthGrid(year: number, month: number): CalendarDayCell[] {
  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  // getUTCDay(): 0 = niedziela, 1 = poniedziałek ... 6 = sobota -> przeliczamy na 0 = Pn .. 6 = Nd
  const mondayOffset = (firstOfMonth.getUTCDay() + 6) % 7;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(Date.UTC(year, month - 1, 1 - mondayOffset + i));
    const cy = cellDate.getUTCFullYear();
    const cm = cellDate.getUTCMonth() + 1;
    const cd = cellDate.getUTCDate();
    cells.push({
      iso: buildISODate(cy, cm, cd),
      day: cd,
      year: cy,
      month: cm,
      inCurrentMonth: cy === year && cm === month,
    });
  }
  return cells;
}

export function isISODateDisabled(iso: string, min?: string, max?: string): boolean {
  const year = Number(iso.slice(0, 4));
  if (year < PICKER_MIN_YEAR || year > PICKER_MAX_YEAR) return true;
  if (min && /^\d{4}-\d{2}-\d{2}$/.test(min) && iso < min) return true;
  if (max && /^\d{4}-\d{2}-\d{2}$/.test(max) && iso > max) return true;
  return false;
}

export function isMonthKeyDisabled(monthKey: string, min?: string, max?: string): boolean {
  const year = Number(monthKey.slice(0, 4));
  if (year < PICKER_MIN_YEAR || year > PICKER_MAX_YEAR) return true;
  if (min && /^\d{4}-\d{2}$/.test(min) && monthKey < min) return true;
  if (max && /^\d{4}-\d{2}$/.test(max) && monthKey > max) return true;
  return false;
}

export interface PopoverCoords {
  top: number;
  left: number;
  placement: 'bottom' | 'top';
}

/**
 * Wylicza bezpieczne położenie `position: fixed` dla popowera w portalu:
 * - domyślnie otwiera się pod polem (`bottom`),
 * - gdy brak miejsca na dole, a na górze jest więcej przestrzeni, odwraca się nad pole (`top`),
 * - utrzymuje margines `margin` px od wszystkich krawędzi ekranu.
 */
export function computePopoverPosition(options: {
  anchorRect: { top: number; bottom: number; left: number; right: number; width: number };
  popoverWidth: number;
  popoverHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  gap?: number;
  margin?: number;
}): PopoverCoords {
  const gap = options.gap ?? 6;
  const margin = options.margin ?? 8;
  const { anchorRect, popoverWidth, popoverHeight, viewportWidth, viewportHeight } = options;

  const spaceBelow = viewportHeight - anchorRect.bottom - margin;
  const spaceAbove = anchorRect.top - margin;

  let placement: 'bottom' | 'top' = 'bottom';
  let top = anchorRect.bottom + gap;

  if (spaceBelow < popoverHeight + gap && spaceAbove > spaceBelow) {
    placement = 'top';
    top = Math.max(margin, anchorRect.top - popoverHeight - gap);
  } else {
    top = Math.min(
      Math.max(margin, top),
      Math.max(margin, viewportHeight - popoverHeight - margin)
    );
  }

  const maxLeft = Math.max(margin, viewportWidth - popoverWidth - margin);
  const left = Math.min(Math.max(margin, anchorRect.left), maxLeft);

  return { top, left, placement };
}
