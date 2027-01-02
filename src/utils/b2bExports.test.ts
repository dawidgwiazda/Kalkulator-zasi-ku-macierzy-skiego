import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MonthlyPayoutRow,
  addDaysISO,
  calculateMaternityBenefit,
  createDefaultSurveyInput,
} from './maternityCalculator';
import {
  buildScheduleCsv,
  buildZusDeadlinesIcs,
  slugifyFilenamePart,
} from './b2bExports';
import { sumScheduleRows } from './scheduleSummary';
import { buildZusDocumentsChecklist } from './zusDocuments';

test('buildScheduleCsv generuje UTF-8 BOM, separator średnik, polskie przecinki i wiersz Razem zgodny z sumą', () => {
  const input = createDefaultSurveyInput();
  const result = calculateMaternityBenefit(input);
  const rows = result.selected.schedule;
  const csv = buildScheduleCsv(rows, {
    variantLabel: '81,5% przez cały okres',
    includeTopUpColumn: false,
  });

  // Prefiks UTF-8 BOM oraz CRLF końce linii
  assert.ok(csv.startsWith('\uFEFF'), 'Brak prefiksu UTF-8 BOM');
  assert.ok(csv.includes('\r\n'), 'Brak końców linii CRLF');

  const withoutBom = csv.slice(1);
  const lines = withoutBom.trimEnd().split('\r\n');
  assert.equal(lines.length, rows.length + 2, 'Nagłówek + wiersze + Razem');

  assert.equal(
    lines[0],
    'Miesiąc;Etap;Stawka;Dni zasiłku;Dni w miesiącu;Brutto (zł);Zaliczka PIT (zł);Netto (zł)'
  );

  // Pierwszy wiersz z polskim przecinkiem dziesiętnym i bez symbolu zł / spacji tysięcy
  const firstRow = rows[0]!;
  const firstCols = lines[1]!.split(';');
  assert.equal(firstCols.length, 8);
  assert.equal(firstCols[0], firstRow.monthLabel);
  assert.equal(firstCols[5], firstRow.gross.toFixed(2).replace('.', ','));
  assert.equal(firstCols[6], firstRow.pit.toFixed(2).replace('.', ','));
  assert.equal(firstCols[7], firstRow.net.toFixed(2).replace('.', ','));
  assert.ok(!firstCols[7]!.includes('zł'));
  assert.ok(!firstCols[7]!.includes(' '));

  // Wiersz Razem zgodny z sumScheduleRows
  const totals = sumScheduleRows(rows);
  const totalCols = lines[lines.length - 1]!.split(';');
  assert.equal(totalCols[0], 'Razem');
  assert.equal(totalCols[3], String(totals.days));
  assert.equal(totalCols[5], totals.gross.toFixed(2).replace('.', ','));
  assert.equal(totalCols[6], totals.pit.toFixed(2).replace('.', ','));
  assert.equal(totalCols[7], totals.net.toFixed(2).replace('.', ','));
});

test('buildScheduleCsv uwzględnia opcjonalną kolumnę dopłaty i neutralizuje CSV formula injection', () => {
  const rows: MonthlyPayoutRow[] = [
    {
      monthKey: '2026-10',
      monthLabel: 'Październik 2026',
      phase: 'maternity',
      phases: ['maternity'],
      phaseLabel: '=SUM(A1:A2); "test"',
      rateLabel: '81,5%',
      days: 31,
      daysInMonth: 31,
      gross: 900.5,
      pit: 108,
      topUp: 207.5,
      net: 1000,
      includesSecondParent: false,
    },
    {
      monthKey: '2026-11',
      monthLabel: '+GroźnyMiesiąc',
      phase: 'parental',
      phases: ['parental'],
      phaseLabel: '@CMD|calc',
      rateLabel: '-100%',
      days: 30,
      daysInMonth: 30,
      gross: 850,
      pit: 102,
      topUp: 252,
      net: 1000,
      includesSecondParent: false,
    },
  ];

  const csv = buildScheduleCsv(rows, {
    variantLabel: '81,5%',
    includeTopUpColumn: true,
  });

  const lines = csv.slice(1).trimEnd().split('\r\n');
  assert.equal(
    lines[0],
    'Miesiąc;Etap;Stawka;Dni zasiłku;Dni w miesiącu;Brutto (zł);Zaliczka PIT (zł);Dopłata do 1 000 zł (zł);Netto (zł)'
  );

  // Neutralizacja formuły zaczynającej się od = oraz poprawne escapowanie ; i "
  assert.ok(lines[1]!.includes('"\'=SUM(A1:A2); ""test"""'));
  assert.ok(lines[1]!.endsWith(';900,50;108,00;207,50;1000,00'));

  // Neutralizacja +, @, -
  assert.ok(lines[2]!.startsWith("'+GroźnyMiesiąc;'@CMD|calc;'-100%;"));

  // Suma dopłaty w wierszu Razem
  assert.ok(lines[3]!.endsWith(';1750,50;210,00;459,50;2000,00'));
});

test('buildZusDeadlinesIcs generuje poprawny plik RFC 5545 z terminami ZUS, VALARM i escapowaniem caseReference', () => {
  const input = createDefaultSurveyInput();
  const result = calculateMaternityBenefit(input);

  const ics = buildZusDeadlinesIcs(input, result, {
    caseReference: 'Kowalska, Anna; JDG\\2026\nPriorytet',
    nowDate: new Date('2026-07-01T08:30:00.000Z'),
  });

  assert.ok(ics.includes('\r\n'));
  const lines = ics.trimEnd().split('\r\n');
  assert.equal(lines[0], 'BEGIN:VCALENDAR');
  assert.equal(lines[lines.length - 1], 'END:VCALENDAR');
  assert.ok(lines.includes('VERSION:2.0'));
  assert.ok(lines.includes('PRODID:-//Jedna z Mam//Kalkulator Macierzynski JDG//PL'));
  assert.ok(lines.includes('CALSCALE:GREGORIAN'));
  assert.ok(lines.includes('DTSTAMP:20260701T083000Z'));

  // 4 wydarzenia: 21 dni po porodzie, wniosek o rodzicielski (-1 dzień), planowane L4, powrót do JDG
  const eventStarts = lines.filter((line) => line === 'BEGIN:VEVENT');
  assert.equal(eventStarts.length, 4);

  const deadline21 = result.milestones.longApplicationDeadline.replace(/-/g, '');
  const deadline21Next = addDaysISO(result.milestones.longApplicationDeadline, 1).replace(/-/g, '');
  assert.ok(lines.includes(`DTSTART;VALUE=DATE:${deadline21}`));
  assert.ok(lines.includes(`DTEND;VALUE=DATE:${deadline21Next}`));

  const parentalAppDate = addDaysISO(result.milestones.parentalStart, -1).replace(/-/g, '');
  assert.ok(lines.includes(`DTSTART;VALUE=DATE:${parentalAppDate}`));

  const plannedL4Compact = input.plannedL4Date.replace(/-/g, '');
  assert.ok(lines.includes(`DTSTART;VALUE=DATE:${plannedL4Compact}`));

  const returnCompact = result.milestones.returnToWorkDate.replace(/-/g, '');
  assert.ok(lines.includes(`DTSTART;VALUE=DATE:${returnCompact}`));

  // Przypomnienie VALARM na 3 dni przed każdym terminem
  const alarms = lines.filter((line) => line === 'TRIGGER:-P3D');
  assert.equal(alarms.length, 4);
  assert.ok(lines.includes('ACTION:DISPLAY'));

  // Poprawne escapowanie znaków specjalnych w caseReference (przecinek, średnik, backslash, nowa linia)
  const expectedEscapedRef = 'Kowalska\\, Anna\\; JDG\\\\2026\\nPriorytet';
  assert.ok(ics.includes(`[Sprawa: ${expectedEscapedRef}]`));
  assert.ok(ics.includes(`Sprawa: ${expectedEscapedRef}\\n`));
});

test('buildZusDeadlinesIcs pomija termin 81,5% i L4, gdy nie dotyczą bieżącego scenariusza', () => {
  const input = {
    ...createDefaultSurveyInput(),
    activeVariant: 'split100_70' as const,
    selectedVariants: {
      flat815: false,
      split100_70: true,
      l4Pregnancy: false,
      secondParent9Weeks: false,
    },
    plannedL4Date: '',
  };
  const result = calculateMaternityBenefit(input);
  const ics = buildZusDeadlinesIcs(input, result);

  const eventStarts = ics.split('\r\n').filter((line) => line === 'BEGIN:VEVENT');
  // Tylko wniosek o rodzicielski + powrót do JDG
  assert.equal(eventStarts.length, 2);
  assert.ok(!ics.includes('81\\,5%'));
  assert.ok(!ics.includes('e-ZLA'));
});

test('slugifyFilenamePart zamienia polskie znaki i znaki specjalne na bezpieczny slug', () => {
  assert.equal(
    slugifyFilenamePart('Sprawa: Żółta Łódź / 04.2026!'),
    'sprawa-zolta-lodz-04-2026'
  );
  assert.equal(slugifyFilenamePart('   '), '');
});

test('buildScheduleCsv dodaje 3 wiersze rozliczenia rezygnacji M2 z neutralizacją formuł i zgodnymi kwotami', () => {
  const input = {
    ...createDefaultSurveyInput(),
    activeVariant: 'flat815' as const,
    resignFullParental: true,
    selectedVariants: {
      flat815: true,
      split100_70: false,
      l4Pregnancy: false,
      secondParent9Weeks: false,
    },
  };
  const result = calculateMaternityBenefit(input);
  const rows = result.selected.schedule;
  const eq = result.resignationEqualization;
  assert.equal(eq.enabled, true);

  const csv = buildScheduleCsv(rows, {
    variantLabel: '81,5% — rezygnacja z rodzicielskiego',
    resignationEqualization: eq,
  });

  const lines = csv.slice(1).trimEnd().split('\r\n');
  // Nagłówek + wiersze harmonogramu + Razem + 3 wiersze rezygnacji
  assert.equal(lines.length, rows.length + 5);

  // Wiersze po rezygnacji mają oznaczenie rezygnacji i 0,00 netto
  const resignedLine = lines.find((line) => line.includes('Rodzicielski (Rezygnacja)'));
  assert.ok(resignedLine, 'Brak wiersza z oznaczeniem Rodzicielski (Rezygnacja)');
  assert.ok(resignedLine!.endsWith(';0,00'));

  // 3 wiersze podsumowania rezygnacji
  const eqLine = lines[lines.length - 3]!;
  const afterResignationLine = lines[lines.length - 2]!;
  const forfeitedLine = lines[lines.length - 1]!;

  // Neutralizacja znaku '+' na początku etykiety (ochrona przed CSV formula injection)
  assert.ok(eqLine.startsWith("'+ Jednorazowe wyrównanie do 100%;"));
  assert.ok(eqLine.endsWith(`;${eq.netDifferenceAfterTopUp.toFixed(2).replace('.', ',')}`));

  assert.ok(afterResignationLine.startsWith('Razem po rezygnacji;'));
  assert.ok(
    afterResignationLine.endsWith(
      `;${eq.effectiveTotalNetAfterResignation.toFixed(2).replace('.', ',')}`
    )
  );

  assert.ok(forfeitedLine.startsWith('Kwota utracona (rezygnacja z rodzicielskiego);'));
  assert.ok(
    forfeitedLine.includes(`;${(-eq.forfeitedParentalGross).toFixed(2).replace('.', ',')};`)
  );
  assert.ok(forfeitedLine.endsWith(`;${(-eq.forfeitedParentalNet).toFixed(2).replace('.', ',')}`));
});

test('buildZusDeadlinesIcs dla przysposobienia używa opisu „21 dni po przyjęciu dziecka” i wniosku ZAS-53', () => {
  const input = {
    ...createDefaultSurveyInput(),
    leaveBasisType: 'adoption_foster' as const,
  };
  const result = calculateMaternityBenefit(input);
  const ics = buildZusDeadlinesIcs(input, result);

  assert.ok(ics.includes('21 dni po przyjęciu dziecka'));
  assert.ok(!ics.includes('21 dni po porodzie'));
  assert.ok(ics.includes('wniosku ZAS-53 przez eZUS'));
});

test('buildZusDeadlinesIcs dla rezygnacji z rodzicielskiego pomija wniosek o rodzicielski i opisuje skrócony powrót ZWUA -> ZUA', () => {
  const input = {
    ...createDefaultSurveyInput(),
    activeVariant: 'flat815' as const,
    resignFullParental: true,
    plannedL4Date: '',
    selectedVariants: {
      flat815: true,
      split100_70: false,
      l4Pregnancy: false,
      secondParent9Weeks: false,
    },
  };
  const result = calculateMaternityBenefit(input);
  const ics = buildZusDeadlinesIcs(input, result);

  const eventStarts = ics.split('\r\n').filter((line) => line === 'BEGIN:VEVENT');
  // Tylko termin 21 dni na 81,5% + skrócony powrót do JDG (bez wniosku o rodzicielski i bez L4)
  assert.equal(eventStarts.length, 2);
  assert.ok(!ics.includes('parental-application'));
  assert.ok(ics.includes('po rezygnacji z rodzicielskiego'));
  assert.ok(ics.includes('ZWUA'));
  assert.ok(ics.includes('05 80 / 05 81'));
});

test('BUG-01: buildZusDeadlinesIcs przy kodzie 05 40 (brak chorobowego) nie generuje wydarzeń zasiłkowych, a przy zadłużeniu ZUS zachowuje termin 21 dni z uwagą art. 2a', () => {
  // 1. Brak dobrowolnego ubezpieczenia chorobowego (05 40 — Ulga na start) mimo zaznaczonej rezygnacji
  const ulgaInput = {
    ...createDefaultSurveyInput(),
    insuranceCode: '0540' as const,
    hasVoluntarySickness: false,
    activeVariant: 'flat815' as const,
    resignFullParental: true,
  };
  const ulgaResult = calculateMaternityBenefit(ulgaInput);
  assert.equal(ulgaResult.basis.eligibleForMaternityZus, false);
  assert.equal(ulgaResult.basis.blockedByDebt, false);
  assert.equal(ulgaResult.resignationEqualization.enabled, false);

  const ulgaIcs = buildZusDeadlinesIcs(ulgaInput, ulgaResult);
  const ulgaEvents = ulgaIcs.split('\r\n').filter((line) => line === 'BEGIN:VEVENT');
  assert.equal(ulgaEvents.length, 0);
  assert.ok(!ulgaIcs.includes('81\\,5%'));
  assert.ok(!ulgaIcs.includes('po rezygnacji'));

  // 2. Zadłużenie ZUS > 1% (blockedByDebt): termin 21 dni nadal obowiązuje z uwagą o 6 mies. spłaty (art. 2a)
  const debtInput = {
    ...createDefaultSurveyInput(),
    hasZusDebtOver1Percent: true,
    activeVariant: 'flat815' as const,
    resignFullParental: true,
    plannedL4Date: '',
    selectedVariants: {
      flat815: true,
      split100_70: false,
      l4Pregnancy: false,
      secondParent9Weeks: false,
    },
  };
  const debtResult = calculateMaternityBenefit(debtInput);
  assert.equal(debtResult.basis.blockedByDebt, true);
  assert.equal(debtResult.resignationEqualization.enabled, false);

  const debtIcs = buildZusDeadlinesIcs(debtInput, debtResult);
  const debtEvents = debtIcs.split('\r\n').filter((line) => line === 'BEGIN:VEVENT');
  assert.ok(debtEvents.length >= 2);
  assert.ok(debtIcs.includes('81\\,5%'));
  assert.ok(debtIcs.includes('art. 2a ustawy zasiłkowej'));
  assert.ok(debtIcs.includes('6 miesięcy'));
  // Ponieważ resignationEqualization.enabled === false, nie opisuje skróconego powrotu po rezygnacji
  assert.ok(!debtIcs.includes('po rezygnacji z rodzicielskiego'));
});

test('BUG-03: buildZusDocumentsChecklist wyłącza wnioski zasiłkowe przy kodzie 05 40 i respektuje result.resignationEqualization.enabled (z zachowaniem id z3b i owner ksiegowa)', () => {
  // 1. Kod 05 40 (brak chorobowego) -> 0 wymaganych wniosków zasiłkowych, ale z3b zachowuje id i owner
  const ulgaInput = {
    ...createDefaultSurveyInput(),
    insuranceCode: '0540' as const,
    hasVoluntarySickness: false,
    activeVariant: 'flat815' as const,
    resignFullParental: true,
  };
  const ulgaResult = calculateMaternityBenefit(ulgaInput);
  const ulgaDocs = buildZusDocumentsChecklist(ulgaInput, ulgaResult);
  assert.equal(ulgaDocs[0]?.id, 'z3b');
  assert.equal(ulgaDocs[0]?.owner, 'ksiegowa');
  assert.equal(ulgaDocs.filter((d) => d.appliesNow).length, 0);

  // 2. Aktywna rezygnacja z rodzicielskiego (81,5%) -> rezygnacja wymagana, rodzicielski-jdg wyłączony
  const resignedInput = {
    ...createDefaultSurveyInput(),
    activeVariant: 'flat815' as const,
    resignFullParental: true,
  };
  const resignedResult = calculateMaternityBenefit(resignedInput);
  assert.equal(resignedResult.resignationEqualization.enabled, true);
  const resignedDocs = buildZusDocumentsChecklist(resignedInput, resignedResult);
  const byId = new Map(resignedDocs.map((d) => [d.id, d]));
  assert.equal(byId.get('z3b')?.appliesNow, true);
  assert.equal(byId.get('z3b')?.owner, 'ksiegowa');
  assert.equal(byId.get('rezygnacja')?.appliesNow, true);
  assert.equal(byId.get('rodzicielski-jdg')?.appliesNow, false);
});


