import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCalendarMonthGrid,
  computePopoverPosition,
  formatISOToPolishDate,
  formatMonthKeyToPolish,
  isISODateDisabled,
  isMonthKeyDisabled,
  parsePolishDateInput,
  parsePolishMonthInput,
  resolveInitialDateView,
  resolveInitialMonthViewYear,
} from './datePickerUtils';

test('formatISOToPolishDate i parsePolishDateInput obsługują DD.MM.RRRR, separatory, ISO oraz 8 cyfr DDMMRRRR', () => {
  assert.equal(formatISOToPolishDate('2026-10-15'), '15.10.2026');
  assert.equal(formatISOToPolishDate(''), '');
  assert.equal(formatISOToPolishDate('2027-02-29'), '');

  assert.deepEqual(parsePolishDateInput('15.10.2026'), { ok: true, iso: '2026-10-15' });
  assert.deepEqual(parsePolishDateInput('1.6.2024'), { ok: true, iso: '2024-06-01' });
  assert.deepEqual(parsePolishDateInput('15-10-2026'), { ok: true, iso: '2026-10-15' });
  assert.deepEqual(parsePolishDateInput('15/10/2026'), { ok: true, iso: '2026-10-15' });
  assert.deepEqual(parsePolishDateInput('2026-10-15'), { ok: true, iso: '2026-10-15' });
  assert.deepEqual(parsePolishDateInput('15102026'), { ok: true, iso: '2026-10-15' });
});

test('parsePolishDateInput odrzuca nieistniejące daty kalendarzowe (29.02.2027, 31.04.2026) i lata poza 1990–2050', () => {
  assert.deepEqual(parsePolishDateInput('29.02.2028'), { ok: true, iso: '2028-02-29' });
  assert.deepEqual(parsePolishDateInput('29.02.2027'), { ok: false, reason: 'calendar' });
  assert.deepEqual(parsePolishDateInput('31.04.2026'), { ok: false, reason: 'calendar' });
  assert.deepEqual(parsePolishDateInput('15.10.1989'), { ok: false, reason: 'range' });
  assert.deepEqual(parsePolishDateInput('01.01.2051'), { ok: false, reason: 'range' });
  assert.deepEqual(parsePolishDateInput('15.10'), { ok: false, reason: 'format' });
  assert.deepEqual(parsePolishDateInput('   '), { ok: false, reason: 'empty' });
});

test('formatMonthKeyToPolish i parsePolishMonthInput obsługują MM.RRRR, RRRR-MM oraz 6 cyfr MMRRRR', () => {
  assert.equal(formatMonthKeyToPolish('2026-01'), '01.2026');
  assert.equal(formatMonthKeyToPolish(''), '');

  assert.deepEqual(parsePolishMonthInput('01.2026'), { ok: true, monthKey: '2026-01' });
  assert.deepEqual(parsePolishMonthInput('6.2025'), { ok: true, monthKey: '2025-06' });
  assert.deepEqual(parsePolishMonthInput('07-2026'), { ok: true, monthKey: '2026-07' });
  assert.deepEqual(parsePolishMonthInput('2026-01'), { ok: true, monthKey: '2026-01' });
  assert.deepEqual(parsePolishMonthInput('012026'), { ok: true, monthKey: '2026-01' });

  assert.deepEqual(parsePolishMonthInput('13.2026'), { ok: false, reason: 'format' });
  assert.deepEqual(parsePolishMonthInput('00.2026'), { ok: false, reason: 'format' });
  assert.deepEqual(parsePolishMonthInput('01.1989'), { ok: false, reason: 'range' });
  assert.deepEqual(parsePolishMonthInput('12.2051'), { ok: false, reason: 'range' });
});

test('buildCalendarMonthGrid buduje 42 komórki (6 tyg.) zaczynając od poniedziałku i uwzględnia rok przestępny', () => {
  // Luty 2028 (rok przestępny): 1.02.2028 to wtorek -> 1 dzień stycznia (31.01.2028 Pn) na początku
  const feb2028 = buildCalendarMonthGrid(2028, 2);
  assert.equal(feb2028.length, 42);
  assert.equal(feb2028[0]?.iso, '2028-01-31');
  assert.equal(feb2028[0]?.inCurrentMonth, false);
  assert.equal(feb2028[1]?.iso, '2028-02-01');
  assert.equal(feb2028[1]?.inCurrentMonth, true);
  assert.equal(
    feb2028.some((cell) => cell.iso === '2028-02-29' && cell.inCurrentMonth),
    true
  );

  // Luty 2027 (nieprzestępny): 1.02.2027 to poniedziałek -> pierwsza komórka to 01.02.2027, brak 29.02
  const feb2027 = buildCalendarMonthGrid(2027, 2);
  assert.equal(feb2027[0]?.iso, '2027-02-01');
  assert.equal(
    feb2027.some((cell) => cell.iso === '2027-02-29'),
    false
  );
});

test('resolveInitialDateView i resolveInitialMonthViewYear dla pustego pola otwierają bieżący miesiąc dopasowany do min–max (nigdy 1990)', () => {
  // Dzisiaj w granicach [min, max]
  assert.deepEqual(
    resolveInitialDateView({
      value: '',
      min: '2024-06-01',
      max: '2026-10-15',
      todayISO: '2026-07-10',
    }),
    { year: 2026, month: 7 }
  );

  // Dzisiaj po max -> przycina do max (np. puste plannedL4Date po terminie porodu)
  assert.deepEqual(
    resolveInitialDateView({
      value: '',
      min: '2024-06-01',
      max: '2026-10-15',
      todayISO: '2026-12-30',
    }),
    { year: 2026, month: 10 }
  );

  // Dzisiaj przed min -> przycina do min
  assert.deepEqual(
    resolveInitialDateView({
      value: '',
      min: '2027-03-01',
      todayISO: '2026-12-30',
    }),
    { year: 2027, month: 3 }
  );

  // MonthPicker z pustą wartością i min w 2027 -> otwiera 2027
  assert.equal(
    resolveInitialMonthViewYear({
      value: '',
      min: '2027-01',
      currentMonthKey: '2026-12',
    }),
    2027
  );
});

test('isISODateDisabled, isMonthKeyDisabled oraz computePopoverPosition (auto-flip i krawędzie ekranu)', () => {
  assert.equal(isISODateDisabled('2024-05-31', '2024-06-01', '2026-10-15'), true);
  assert.equal(isISODateDisabled('2024-06-01', '2024-06-01', '2026-10-15'), false);
  assert.equal(isISODateDisabled('2026-10-16', '2024-06-01', '2026-10-15'), true);

  assert.equal(isMonthKeyDisabled('2024-12', '2025-01', '2026-07'), true);
  assert.equal(isMonthKeyDisabled('2025-01', '2025-01', '2026-07'), false);
  assert.equal(isMonthKeyDisabled('2026-08', '2025-01', '2026-07'), true);

  // Brak miejsca poniżej -> flip do góry i przycięcie prawej krawędzi
  const pos = computePopoverPosition({
    anchorRect: { top: 760, bottom: 804, left: 300, right: 380, width: 80 },
    popoverWidth: 344,
    popoverHeight: 380,
    viewportWidth: 390,
    viewportHeight: 844,
  });
  assert.equal(pos.placement, 'top');
  assert.ok(pos.top >= 8 && pos.top <= 760 - 380);
  assert.ok(pos.left >= 8 && pos.left + 344 <= 390 - 8);
});
