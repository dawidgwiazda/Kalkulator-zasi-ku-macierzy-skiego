import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysISO,
  buildTextReport,
  calculateMaternityBenefit,
  calculateMonthlyNetFromGross,
  calculateProRatedParentalFloorPkt192,
  createDefaultSurveyInput,
  deduct1371,
  generateLast12Months,
  getEarliestPeriodMonth,
  getEffectiveReferenceDate,
  round2,
  sanitizeMoneyInput,
  syncContributionPeriods,
  validateSurveyInput,
  validateSurveyInputDetailed,
  type MonthlyBaseEntry,
} from './maternityCalculator';
import { sumScheduleRows } from './scheduleSummary';
import { ZUS_LATEST_CONFIGURED_YEAR, getReferenceBasesForYear } from './zusAnnualRates';

test('PDF Przykład 1 z pkt 354 (str. 127–128): 10 pełnych mies., kod 0570, podstawa 1013 zł -> dokładnie 850,18 zł', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0570';
  input.hasVoluntarySickness = true;
  input.sicknessStartDate = '2021-03-30';
  input.plannedL4Date = '2022-02-17';
  input.expectedBirthDate = '2022-05-01';
  input.hasPriorTitleContinuity = false;
  input.declaredAtLeast60Always = false;

  const baseMonths = generateLast12Months('2022-02-17', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2021-03-30',
    insuranceCode: '0570',
  });

  // 2021-02 (brak), 2021-03 (niepełny – od 30 marca), 2021-04..2021-12 (9 mies. min 840), 2022-01 (1 mies. min 903)
  input.monthlyBases = baseMonths.map((m): MonthlyBaseEntry => {
    if (m.monthKey === '2021-02') {
      return { ...m, hasSickness: false, monthStatus: 'partial', baseAmount: 0, minStatutoryBase: 840 };
    }
    if (m.monthKey === '2021-03') {
      return { ...m, hasSickness: true, monthStatus: 'partial', baseAmount: 1013, minStatutoryBase: 840 };
    }
    if (m.monthKey === '2022-01') {
      return { ...m, hasSickness: true, monthStatus: 'full', baseAmount: 1013, minStatutoryBase: 903 };
    }
    return { ...m, hasSickness: true, monthStatus: 'full', baseAmount: 1013, minStatutoryBase: 840 };
  });

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.caseType, 'short_period_pkt352');
  assert.equal(res.basis.countedFullMonths, 10);
  assert.equal(res.basis.averageMinPartAfter1371, 730.28);
  assert.equal(res.basis.averageExcessAfter1371, 143.84);
  assert.equal(res.basis.oneTwelfthExcess, 11.99);
  assert.equal(res.basis.excessProductAdded, 119.9);
  assert.equal(res.basis.allowanceBasis, 850.18);
});

test('PDF Przykład z pkt 355 (str. 129–130): kod 0570 ale deklarowane >= 60% zawsze -> 2.844,26 zł', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0570';
  input.hasVoluntarySickness = true;
  input.sicknessStartDate = '2021-10-10';
  input.plannedL4Date = '2022-01-13';
  input.expectedBirthDate = '2022-04-01';
  input.declaredAtLeast60Always = false; // ustawiamy dokładną min 3155,40 zł z 2021 r. bezpośrednio w tabeli

  const baseMonths = generateLast12Months('2022-01-13', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2021-10-10',
    insuranceCode: '0570',
  });

  input.monthlyBases = baseMonths.map((m): MonthlyBaseEntry => {
    if (m.monthKey === '2021-11' || m.monthKey === '2021-12') {
      return { ...m, hasSickness: true, monthStatus: 'full', baseAmount: 4000, minStatutoryBase: 3155.4 };
    }
    if (m.monthKey === '2021-10') {
      return { ...m, hasSickness: true, monthStatus: 'partial', baseAmount: 4000, minStatutoryBase: 3155.4 };
    }
    return { ...m, hasSickness: false, monthStatus: 'partial', baseAmount: 0, minStatutoryBase: 3155.4 };
  });

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.countedFullMonths, 2);
  // Uwaga matematyczna: w przykładzie PDF str. 130 zapisano 3155,40 * 13,71% = 432,60 (ucięcie zamiast zaokrąglenia 432,60534 -> 432,61),
  // przez co w druku wyszło 2722,80 i 2844,26 (różnica 0,01 zł). Silnik stosuje jednolite zaokrąglenie matematyczne z pkt 354 (str. 127).
  assert.equal(res.basis.averageMinPartAfter1371, 2722.79);
  assert.equal(res.basis.averageExcessAfter1371, 728.81);
  assert.equal(res.basis.oneTwelfthExcess, 60.73);
  assert.equal(res.basis.excessProductAdded, 121.46);
  assert.equal(res.basis.allowanceBasis, 2844.25);
});

test('PDF Przykład z pkt 365 (str. 133): przed upływem 1 pełnego miesiąca bez ciągłości -> najniższa dla kodu po -13,71%', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0570';
  input.hasVoluntarySickness = true;
  input.sicknessStartDate = '2026-09-10';
  input.plannedL4Date = '';
  input.expectedBirthDate = '2026-09-25';
  input.hasPriorTitleContinuity = false;
  input.monthlyBases = generateLast12Months('2026-09-25', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2026-09-10',
    insuranceCode: '0570',
  });

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.caseType, 'under_1_month_no_prior_pkt365');
  // 2026 preferencyjny: 1441.80 - round2(1441.80 * 0.1371 = 197.67) = 1244.13
  assert.equal(res.basis.allowanceBasis, 1244.13);
});

test('PDF Przykład z pkt 192 (str. 52): proporcjonalne świadczenie rodzicielskie za część miesiąca zaokrąglone do 10 gr w górę -> 903,30 zł', () => {
  // 1000 / 31 = 32.26 zł; 32.26 * 28 = 903.28 -> zaokrąglenie do 10 gr w górę = 903.30 zł!
  const floorJan28 = calculateProRatedParentalFloorPkt192(28, 31);
  assert.equal(floorJan28, 903.3);

  // Pełny miesiąc -> 1000 zł
  assert.equal(calculateProRatedParentalFloorPkt192(30, 30), 1000);
});

test('PDF pkt 343: wyłączenie miesięcy z < 1/2 miesiąca działalności dzieli przez pozostałą liczbę miesięcy', () => {
  const input = createDefaultSurveyInput();
  // 8 miesięcy po 6000 zł, 4 miesiące wyłączone (pkt 343) po 1000 zł -> średnia ma wyjść z 8 miesięcy (6000 zł)!
  input.monthlyBases = input.monthlyBases.map((m, idx) => ({
    ...m,
    hasSickness: true,
    monthStatus: idx < 4 ? 'excluded_half' : 'full',
    baseAmount: idx < 4 ? 1000 : 6000,
    minStatutoryBase: 5652,
  }));

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.caseType, 'full_12_months_pkt339');
  assert.equal(res.basis.excludedHalfMonthsCount, 4);
  assert.equal(res.basis.countedFullMonths, 8);
  // 6000 - round2(6000 * 0.1371 = 822.60) = 5177.40
  assert.equal(res.basis.allowanceBasis, 5177.4);
});

test('PDF pkt 356: ciągłość z poprzedniego tytułu (<= 30 dni) powiększa mnożnik nadwyżki (max 12)', () => {
  const input = createDefaultSurveyInput();
  input.hasPriorTitleContinuity = true;
  input.priorTitleFullMonths = 10;
  input.sicknessStartDate = '2026-05-01';
  input.monthlyBases = input.monthlyBases.map((m, idx) => ({
    ...m,
    hasSickness: idx >= 9,
    monthStatus: idx >= 9 ? 'full' : 'partial',
    baseAmount: idx >= 9 ? 12000 : 0,
    minStatutoryBase: 5652,
  }));

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.countedFullMonths, 3);
  // 3 + 10 = 13 -> ograniczone do 12 (pkt 356)
  assert.equal(res.basis.effectiveMonthsForExcess, 12);
});

test('PDF pkt 357: przerwa <= 30 dni przy trwającym tytule JDG wlicza miesiące sprzed i po przerwie', () => {
  const input = createDefaultSurveyInput();
  input.gapType = 'within_30_same_title';
  // Przerwa w 1 miesiącu (indeks 5), pozostałe 11 pełnych miesięcy z chorobowym
  input.monthlyBases = input.monthlyBases.map((m, idx) => ({
    ...m,
    hasSickness: idx !== 5,
    monthStatus: idx !== 5 ? 'full' : 'partial',
    baseAmount: idx !== 5 ? 6000 : 0,
    minStatutoryBase: 5652,
  }));

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.gapDetected, true);
  assert.equal(res.basis.countedFullMonths, 11);
});

test('PDF pkt 25: zadłużenie ZUS > 1% blokuje wypłatę zasiłku do czasu spłaty', () => {
  const input = createDefaultSurveyInput();
  input.hasZusDebtOver1Percent = true;

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.blockedByDebt, true);
  assert.equal(res.selected.phase1MonthlyNet30, 0);
  assert.equal(res.l4.eligible, false);
  assert.equal(res.l4.blockedByDebt, true);
});

test('PDF pkt 194: indywidualna stawka PIT (12%, 32%, 0%) dla JDG ignoruje pracownicze 1/12 kwoty zmniejszającej', () => {
  const r12 = calculateMonthlyNetFromGross(5000, {
    pitRate: 0.12,
    applyTaxReduction: true,
    taxReductionAmount: 300,
    applyMinimumFloor: true,
  });
  // Dla JDG ZUS nie stosuje 1/12 kwoty zmniejszającej podatek (pola legacy są ignorowane)
  assert.equal(r12.pit, 600);
  assert.equal(r12.net, 4400);

  const r32 = calculateMonthlyNetFromGross(5000, {
    pitRate: 0.32,
    applyTaxReduction: false,
    taxReductionAmount: 300,
    applyMinimumFloor: true,
  });
  assert.equal(r32.pit, 1600);
  assert.equal(r32.net, 3400);

  const r0 = calculateMonthlyNetFromGross(5000, {
    pitRate: 0,
    applyTaxReduction: false,
    taxReductionAmount: 0,
    applyMinimumFloor: true,
  });
  assert.equal(r0.pit, 0);
  assert.equal(r0.net, 5000);
});

test('PDF pkt 130: Za życiem wydłuża urlop rodzicielski do 65 / 67 tyg. oraz walidacja dat', () => {
  const input = createDefaultSurveyInput();
  input.zaZyciem = true;
  const res = calculateMaternityBenefit(input);
  assert.equal(res.durations.parentalTotalWeeks, 65);
  assert.equal(res.durations.primaryParentalWeeks, 56);
  assert.equal(res.durations.secondParentWeeks, 9);

  assert.equal(validateSurveyInput(input), null);
  assert.ok(validateSurveyInput({ ...input, plannedL4Date: '2026-12-01' }) !== null);
});

test('PDF pkt 108 i 172: urlop macierzyński 4 tyg. przed porodem przesuwa start, a termin 21 dni liczy się od porodu', () => {
  const input = createDefaultSurveyInput();
  input.expectedBirthDate = '2026-10-15';
  input.plannedL4Date = '';
  input.leaveBasisType = 'birth';
  input.maternityWeeksBeforeBirth = 4;

  const res = calculateMaternityBenefit(input);
  assert.equal(res.milestones.maternityStart, '2026-09-17'); // 28 dni przed 2026-10-15
  assert.equal(res.milestones.longApplicationDeadline, '2026-11-05'); // 21 dni po porodzie
  assert.equal(res.durations.maternityDays, 140);
  assert.ok(res.basis.warnings.some((w) => w.includes('pkt 108') || w.includes('pkt 172')));
});

test('PDF pkt 126 i 132: przysposobienie/rodzina zastępcza przed granicą wieku -> min. 9 + 38 tyg.', () => {
  const input = createDefaultSurveyInput();
  input.leaveBasisType = 'adoption_foster_age_limited';
  input.childrenCount = 1;
  input.zaZyciem = false;

  const res = calculateMaternityBenefit(input);
  assert.equal(res.durations.maternityWeeks, 9);
  assert.equal(res.durations.maternityDays, 63);
  assert.equal(res.durations.parentalTotalWeeks, 38);
  assert.equal(res.durations.primaryParentalWeeks, 29);
  assert.equal(res.durations.secondParentWeeks, 9);
});

test('PDF Przykład z pkt 193 (str. 53): zbieg tytułów przy podwyższeniu do 1.000 zł netto', () => {
  // Płatnik A: 240 brutto - 41 PIT = 199 netto; płatnik B: 398 netto -> 199 + 398 = 597 -> dopłata 403 zł
  const combinedUnder1000 = calculateMonthlyNetFromGross(240, {
    pitRate: 0.17 as Parameters<typeof calculateMonthlyNetFromGross>[1]['pitRate'],
    applyTaxReduction: false,
    taxReductionAmount: 0,
    applyMinimumFloor: true,
    otherTitleMonthlyNet: 398,
  });
  assert.equal(combinedUnder1000.pit, 41);
  assert.equal(combinedUnder1000.topUp, 403);
  assert.equal(combinedUnder1000.net, 602); // 199 + 403 = 602 (razem z 398 = 1000)

  // Gdy łączna kwota netto z obu tytułów >= 1000 zł, dopłata = 0 zł
  const combinedOver1000 = calculateMonthlyNetFromGross(700, {
    pitRate: 0.12,
    applyTaxReduction: false,
    taxReductionAmount: 0,
    applyMinimumFloor: true,
    otherTitleMonthlyNet: 500,
  });
  assert.equal(combinedOver1000.topUp, 0);
});

test('PDF pkt 341: przerwa przypadająca wyłącznie na niedzielę lub święto zachowuje ciągłość', () => {
  const input = createDefaultSurveyInput();
  input.gapType = 'holiday_or_sunday_only';
  input.monthlyBases = input.monthlyBases.map((m) => ({
    ...m,
    hasSickness: true,
    monthStatus: 'full',
    baseAmount: 6000,
    minStatutoryBase: 5652,
  }));

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.gapDetected, false);
  assert.equal(res.basis.countedFullMonths, 12);
});

test('PDF pkt 174–178 i 200–203: rezygnacja z pełnego rodzicielskiego na 81,5% daje wyrównanie do 100%', () => {
  const input = createDefaultSurveyInput();
  input.resignFullParental = true;
  input.activeVariant = 'flat815';

  const res = calculateMaternityBenefit(input);
  assert.equal(res.resignationEqualization.enabled, true);
  assert.equal(res.resignationEqualization.maternityDays, 140);
  assert.ok(res.resignationEqualization.grossDifference > 0);
  assert.ok(res.resignationEqualization.netDifferenceBeforeTopUpCheck > 0);
});

test('PDF pkt 24: wypadek w drodze do pracy lub z pracy -> L4 bez 90-dniowego okresu wyczekiwania', () => {
  const input = createDefaultSurveyInput();
  input.hasVoluntarySickness = true;
  input.sicknessStartDate = '2026-07-15';
  input.plannedL4Date = '2026-08-01'; // tylko 17 dni chorobowego
  input.expectedBirthDate = '2026-10-15';
  input.isWorkCommuteAccident = true;
  input.isRecentGraduate = false;
  input.hasPriorTitleContinuity = false;

  const res = calculateMaternityBenefit(input);
  assert.equal(res.l4.eligible, true);
  assert.equal(res.l4.waitingPeriodDaysLeft, 0);
});

test('PDF pkt 161, 168 i 186: urlop ojcowski 14 dni (100%) bez podwyższenia do 1.000 zł', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0570';
  input.includePaternity2Weeks = true;
  input.monthlyBases = input.monthlyBases.map((m) => ({
    ...m,
    hasSickness: true,
    monthStatus: 'full',
    baseAmount: 1441.8,
    minStatutoryBase: 1441.8,
  }));

  const res = calculateMaternityBenefit(input);
  assert.equal(res.paternity2Weeks.enabled, true);
  assert.equal(res.paternity2Weeks.days, 14);
  assert.ok(res.paternity2Weeks.gross14Days > 0);
  // 14 dni od podstawy ~1244 zł daje < 600 zł — NIE może być podwyższone do proporcjonalnego 1000 zł (pkt 186)
  assert.equal(
    res.paternity2Weeks.net14Days,
    Math.round((res.paternity2Weeks.gross14Days - res.paternity2Weeks.pit14Days) * 100) / 100
  );
});

test('PDF pkt 373 oraz pkt 45/52/348: przerwa w chorobowym między L4 a porodem i zdarzenie po ustaniu tytułu', () => {
  const input = createDefaultSurveyInput();
  input.gapBetweenL4AndBirth = 'sickness_gap_pkt373';
  input.l4TitleEndedBeforeEvent = true;

  const res = calculateMaternityBenefit(input);
  assert.ok(res.basis.warnings.some((w) => w.includes('373')));
  assert.ok(res.basis.warnings.some((w) => w.includes('348') || w.includes('52') || w.includes('366')));
});

test('QA: puste lub błędne daty nie powodują awarii obliczeń ani raportu, a walidacja zwraca listę braków', () => {
  const input = createDefaultSurveyInput();
  input.expectedBirthDate = '';
  input.jdgStartDate = '';
  input.sicknessStartDate = '';
  input.plannedL4Date = 'invalid-date';

  const res = calculateMaternityBenefit(input);
  assert.ok(Number.isFinite(res.basis.allowanceBasis));
  assert.ok(Number.isFinite(res.selected.totalPrimaryNet));
  const report = buildTextReport(input, res);
  assert.ok(report.length > 50);

  const detailed = validateSurveyInputDetailed(input);
  assert.equal(detailed.isValid, false);
  const ids = detailed.issues.map((i) => i.id);
  assert.ok(ids.includes('expected-birth-date'));
  assert.ok(ids.includes('jdg-start-date'));
  assert.ok(ids.includes('sickness-start-date'));
  assert.ok(ids.includes('planned-l4-date-invalid'));
});

test('QA: walidacja chronologii dat wykrywa JDG po porodzie, chorobowe przed JDG oraz L4 po porodzie / przed JDG', () => {
  const base = createDefaultSurveyInput();

  const jdgAfterBirth = validateSurveyInputDetailed({
    ...base,
    jdgStartDate: '2026-12-01',
    expectedBirthDate: '2026-10-15',
  });
  assert.ok(jdgAfterBirth.issues.some((i) => i.id === 'jdg-after-birth'));

  const sicknessBeforeJdg = validateSurveyInputDetailed({
    ...base,
    jdgStartDate: '2025-05-01',
    sicknessStartDate: '2025-01-01',
  });
  assert.ok(sicknessBeforeJdg.issues.some((i) => i.id === 'sickness-before-jdg'));

  const l4AfterBirth = validateSurveyInputDetailed({
    ...base,
    selectedVariants: { ...base.selectedVariants, l4Pregnancy: true },
    plannedL4Date: '2026-11-01',
    expectedBirthDate: '2026-10-15',
  });
  assert.ok(l4AfterBirth.issues.some((i) => i.id === 'l4-after-birth'));

  const l4BeforeJdg = validateSurveyInputDetailed({
    ...base,
    selectedVariants: { ...base.selectedVariants, l4Pregnancy: true },
    jdgStartDate: '2026-05-01',
    sicknessStartDate: '2026-05-01',
    plannedL4Date: '2026-03-01',
  });
  assert.ok(l4BeforeJdg.issues.some((i) => i.id === 'l4-before-jdg'));
});

test('QA: walidacja szczegółowa wykrywa brak najniższej podstawy 0590, zerowe podstawy, zły okres składek, brak wariantu i błędną kwotę PIT', () => {
  const base = createDefaultSurveyInput();

  const missing0590 = validateSurveyInputDetailed({
    ...base,
    insuranceCode: '0590',
    individualMinBase0590: 0,
  });
  assert.ok(missing0590.issues.some((i) => i.id === 'min-base-0590'));

  const zeroBases = validateSurveyInputDetailed({
    ...base,
    monthlyBases: base.monthlyBases.map((m) => ({ ...m, hasSickness: true, monthStatus: 'full', baseAmount: 0 })),
  });
  assert.ok(zeroBases.issues.some((i) => i.id === 'zero-monthly-base'));

  const badPeriod = validateSurveyInputDetailed({
    ...base,
    contributionPeriods: [
      {
        id: 'bad',
        fromMonth: '2026-08',
        toMonth: '2026-02',
        code: '0510',
        hasSickness: true,
        baseAmount: 6000,
        minStatutoryBase: 5652,
      },
    ],
  });
  assert.ok(badPeriod.issues.some((i) => i.id === 'invalid-contribution-period'));

  const noVariant = validateSurveyInputDetailed({
    ...base,
    selectedVariants: { ...base.selectedVariants, flat815: false, split100_70: false },
  });
  assert.ok(noVariant.issues.some((i) => i.id === 'no-variant-selected'));
});

test('JDG bez PIT-2 (pkt 194): podstawa 6 019 zł za 12 mies. 2026 r. i poród 01.01.2027 -> 3 725,00 zł (30 dni) / 3 849,10 zł (31 dni)', () => {
  const input = createDefaultSurveyInput();
  input.jdgStartDate = '2025-01-01';
  input.sicknessStartDate = '2025-01-01';
  input.expectedBirthDate = '2027-01-01';
  input.plannedL4Date = '';
  input.selectedVariants.l4Pregnancy = false;
  input.activeVariant = 'flat815';
  input.pitRate = 0.12;
  // Nawet jeśli stary stan zawierałby applyTaxReduction: true, silnik JDG nie stosuje PIT-2 (pkt 195)
  input.applyTaxReduction = true;
  input.taxReductionAmount = 300;
  input.monthlyBases = generateLast12Months('2027-01-01', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2025-01-01',
    insuranceCode: '0510',
  }).map((m) => ({
    ...m,
    hasSickness: true,
    monthStatus: 'full',
    baseAmount: 6019,
    minStatutoryBase: 5652,
  }));

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.allowanceBasis, 5193.8);
  assert.equal(res.basis.dailyGross100, 173.13);
  assert.equal(res.comparison.flat815.phase1DailyGross, 141.1);
  assert.equal(res.comparison.flat815.phase1MonthlyGross30, 4233);
  assert.equal(res.comparison.flat815.phase1MonthlyPit30, 508);
  assert.equal(res.comparison.flat815.phase1MonthlyNet30, 3725);

  const jan2027 = res.comparison.flat815.schedule.find((row) => row.monthKey === '2027-01');
  assert.ok(jan2027);
  assert.equal(jan2027.days, 31);
  assert.equal(jan2027.gross, 4374.1);
  assert.equal(jan2027.pit, 525);
  assert.equal(jan2027.net, 3849.1);
});

test('QA: L4 nie przysługuje przed datą objęcia dobrowolnym chorobowym nawet przy wyjątku absolwenta/wypadku', () => {
  const input = createDefaultSurveyInput();
  input.hasVoluntarySickness = true;
  input.selectedVariants.l4Pregnancy = true;
  input.jdgStartDate = '2026-01-01';
  input.sicknessStartDate = '2026-08-01';
  input.plannedL4Date = '2026-07-10';
  input.expectedBirthDate = '2026-10-15';
  input.isRecentGraduate = true;
  input.isWorkCommuteAccident = true;

  const res = calculateMaternityBenefit(input);
  assert.equal(res.l4.eligible, false);
  assert.equal(res.l4.l4EligibleDate, '2026-08-01');
  assert.equal(res.l4.estimatedTotalNet, 0);
});

test('QA: L4 kończy się z dniem rozpoczęcia urlopu macierzyńskiego przed porodem (brak nakładania się dni)', () => {
  const input = createDefaultSurveyInput();
  input.expectedBirthDate = '2026-10-15';
  input.plannedL4Date = '2026-09-01';
  input.selectedVariants.l4Pregnancy = true;
  input.maternityWeeksBeforeBirth = 4; // start macierzyńskiego 2026-09-17 (16 dni od 2026-09-01)

  const res = calculateMaternityBenefit(input);
  assert.equal(res.milestones.maternityStart, '2026-09-17');
  assert.equal(res.l4.daysUntilBirth, 16);
  assert.ok(res.l4.estimatedTotalNet > 0);
});

test('QA: getEffectiveReferenceDate przełącza datę odniesienia 12 miesięcy przy wyłączonym L4 lub przerwie', () => {
  const input = createDefaultSurveyInput();
  input.expectedBirthDate = '2026-10-15';
  input.plannedL4Date = '2026-08-01';
  input.selectedVariants.l4Pregnancy = true;
  input.gapBetweenL4AndBirth = 'none_or_under_month';
  assert.equal(getEffectiveReferenceDate(input), '2026-08-01');

  assert.equal(
    getEffectiveReferenceDate({
      ...input,
      selectedVariants: { ...input.selectedVariants, l4Pregnancy: false },
    }),
    '2026-10-15'
  );
  assert.equal(
    getEffectiveReferenceDate({ ...input, gapBetweenL4AndBirth: 'month_or_more' }),
    '2026-10-15'
  );
  assert.equal(
    getEffectiveReferenceDate({
      ...input,
      selectedVariants: { ...input.selectedVariants, l4Pregnancy: false },
      maternityWeeksBeforeBirth: 2,
    }),
    '2026-10-01'
  );
});

test('QA: Za życiem + przysposobienie/rodzina zastępcza przed granicą wieku daje 62 tyg. rodzicielskiego (pkt 133)', () => {
  const input = createDefaultSurveyInput();
  input.leaveBasisType = 'adoption_foster_age_limited';
  input.zaZyciem = true;
  input.childrenCount = 1;

  const res = calculateMaternityBenefit(input);
  assert.equal(res.durations.maternityWeeks, 9);
  assert.equal(res.durations.parentalTotalWeeks, 62);
  assert.equal(res.durations.primaryParentalWeeks, 53);
  assert.equal(res.durations.secondParentWeeks, 9);
});

test('QA: rezygnacja z pełnego rodzicielskiego nie liczy wyrównania gdy wybrany jest wariant 100% + 70%', () => {
  const input = createDefaultSurveyInput();
  input.resignFullParental = true;
  input.activeVariant = 'split100_70';

  const res = calculateMaternityBenefit(input);
  assert.equal(res.resignationEqualization.enabled, false);
  assert.equal(res.resignationEqualization.grossDifference, 0);
});

test('QA: harmonogram oznacza dokładnie fazy w każdym miesiącu (przejście rodzicielski -> 9 tyg. ojca nie ma fazy maternity)', () => {
  const input = createDefaultSurveyInput();
  input.selectedVariants.secondParent9Weeks = true;
  const res = calculateMaternityBenefit(input);

  const mixedRows = res.selected.schedule.filter((r) => r.phase === 'mixed');
  assert.ok(mixedRows.length >= 1);
  // Miesiąc przejścia rodzicielski -> 9 tyg. drugiego rodzica nie powinien zawierać fazy 'maternity'
  const secondParentTransition = mixedRows.find((r) => r.phases.includes('secondParent'));
  assert.ok(secondParentTransition);
  assert.equal(secondParentTransition.phases.includes('maternity'), false);
  assert.equal(secondParentTransition.phases.includes('parental'), true);
});

test('QA: pkt 352 + pkt 343 przy krótkim stażu z miesiącem wyłączonym (<1/2) liczy mnożnik 1/12 od pełnych miesięcy przyjętych do podstawy', () => {
  const input = createDefaultSurveyInput();
  input.sicknessStartDate = '2026-02-01';
  input.plannedL4Date = '2026-08-01';
  input.expectedBirthDate = '2026-10-15';
  input.hasPriorTitleContinuity = false;

  const months = generateLast12Months('2026-08-01', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2026-02-01',
    insuranceCode: '0510',
  });
  // 6 pełnych miesięcy w ciągu (2026-02..2026-07), z czego 1 wyłączony (<1/2 miesiąca)
  input.monthlyBases = months.map((m) => {
    if (m.monthKey === '2026-04') {
      return { ...m, hasSickness: true, monthStatus: 'excluded_half', baseAmount: 1000, minStatutoryBase: 5652 };
    }
    if (m.monthKey >= '2026-02') {
      return { ...m, hasSickness: true, monthStatus: 'full', baseAmount: 8000, minStatutoryBase: 5652 };
    }
    return { ...m, hasSickness: false, monthStatus: 'partial', baseAmount: 0, minStatutoryBase: 5652 };
  });

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.caseType, 'short_period_pkt352');
  assert.equal(res.basis.countedFullMonths, 5);
  assert.equal(res.basis.streakCalendarMonths, 6);
  assert.equal(res.basis.effectiveMonthsForExcess, 5);
});

test('QA: generateLast12Months zachowuje ręcznie wpisane podstawy miesięczne przy przesunięciu daty mimo istnienia periods', () => {
  const periods = [
    {
      id: 'p1',
      fromMonth: '2025-01',
      toMonth: '2026-12',
      code: '0510' as const,
      hasSickness: true,
      baseAmount: 5652,
      minStatutoryBase: 5652,
    },
  ];
  const initial = generateLast12Months('2026-08-01', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2024-01-01',
    insuranceCode: '0510',
    periods,
  });
  const customized = initial.map((m) => ({ ...m, baseAmount: 10000 }));
  const shifted = generateLast12Months('2026-08-20', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2024-01-01',
    insuranceCode: '0510',
    periods,
    existingEntries: customized,
  });

  assert.ok(shifted.every((m) => m.baseAmount === 10000));
});

test('Audyt pkt 348 vs pkt 366: po ustaniu tytułu L4 jest ograniczone do 100% przeciętnego wynagrodzenia, a macierzyński NIE', () => {
  const input = createDefaultSurveyInput();
  input.expectedBirthDate = '2026-10-15';
  input.plannedL4Date = '2026-08-01';
  input.selectedVariants.l4Pregnancy = true;
  input.l4TitleEndedBeforeEvent = true;
  // Bardzo wysoka podstawa: 20 000 zł -> po -13,71% = 17 258,00 zł (> 100% przeciętnego I kw. 2026 = 9 562,88 zł)
  input.monthlyBases = input.monthlyBases.map((m) => ({
    ...m,
    hasSickness: true,
    monthStatus: 'full',
    baseAmount: 20000,
    minStatutoryBase: 5652,
  }));

  const res = calculateMaternityBenefit(input);
  // Macierzyński bez limitu 100% (pkt 366): 20000 - round2(20000*0.1371 = 2742) = 17258
  assert.equal(res.basis.allowanceBasis, 17258);
  assert.equal(res.basis.dailyGross100, 575.27);
  // L4 po ustaniu tytułu (pkt 348) ograniczone do 9 562,88 zł (I kw. 2026) -> dzienna 9562.88 / 30 = 318.76 zł
  assert.equal(res.l4.eligible, true);
  assert.equal(res.l4.dailyGross100, 318.76);
  assert.equal(res.l4.monthlyGross30, 9562.8);
  assert.ok(res.l4.note.includes('9\u00A0562,88\u00A0zł'));
});

test('Audyt chronologii: L4 po dacie rozpoczęcia urlopu macierzyńskiego przed porodem wywołuje błąd walidacji i bezpieczną datę odniesienia', () => {
  const input = createDefaultSurveyInput();
  input.expectedBirthDate = '2026-10-15';
  input.leaveBasisType = 'birth';
  input.maternityWeeksBeforeBirth = 6; // start macierzyńskiego = 2026-09-03
  input.plannedL4Date = '2026-09-20'; // po starcie macierzyńskiego!
  input.selectedVariants.l4Pregnancy = true;

  const detailed = validateSurveyInputDetailed(input);
  assert.equal(detailed.isValid, false);
  assert.ok(detailed.issues.some((i) => i.id === 'l4-after-maternity-start'));
  // getEffectiveReferenceDate nie przyjmuje L4 późniejszego niż początek macierzyńskiego
  assert.equal(getEffectiveReferenceDate(input), '2026-09-03');
});

test('Audyt synchronizacji 12 miesięcy: zmiana sicknessStartDate / pkt 355 zachowuje ręcznie wpisane wyższe podstawy', () => {
  const initial = generateLast12Months('2026-08-01', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2025-01-01',
    insuranceCode: '0570',
  }).map((m) => ({ ...m, baseAmount: 9500 }));

  const synced = generateLast12Months('2026-08-01', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2026-02-10', // niepełny luty (pkt 353), brak przed lutym
    insuranceCode: '0570',
    declaredAtLeast60Always: true,
    existingEntries: initial,
    syncMode: 'sync_coverage_and_min',
    fallbackDeclaredBase: 9500,
  });

  const jan = synced.find((m) => m.monthKey === '2026-01');
  const feb = synced.find((m) => m.monthKey === '2026-02');
  const mar = synced.find((m) => m.monthKey === '2026-03');

  assert.equal(jan?.hasSickness, false);
  assert.equal(jan?.baseAmount, 0);
  assert.equal(feb?.hasSickness, true);
  assert.equal(feb?.monthStatus, 'partial'); // 10. dzień -> niepełny (pkt 353)
  assert.equal(feb?.baseAmount, 9500);
  assert.equal(mar?.hasSickness, true);
  assert.equal(mar?.monthStatus, 'full');
  assert.equal(mar?.baseAmount, 9500);
  assert.equal(mar?.minStatutoryBase, 5652); // zaktualizowana podstawa 60% z pkt 355!
});

test('Audyt założeń: rok > ZUS_LATEST_CONFIGURED_YEAR dodaje przejrzyste ostrzeżenie o progach orientacyjnych, a sam ZUS_LATEST_CONFIGURED_YEAR nie', () => {
  const futureYear = ZUS_LATEST_CONFIGURED_YEAR + 1;
  const inputFuture = createDefaultSurveyInput();
  inputFuture.expectedBirthDate = `${futureYear}-06-15`;
  inputFuture.plannedL4Date = '';
  const resFuture = calculateMaternityBenefit(inputFuture);
  assert.ok(
    resFuture.basis.warnings.some(
      (w) => w.includes(String(futureYear)) && w.includes(String(ZUS_LATEST_CONFIGURED_YEAR))
    )
  );

  const inputLatest = createDefaultSurveyInput();
  inputLatest.expectedBirthDate = `${ZUS_LATEST_CONFIGURED_YEAR}-06-15`;
  inputLatest.plannedL4Date = '';
  const resLatest = calculateMaternityBenefit(inputLatest);
  assert.equal(
    resLatest.basis.warnings.some((w) =>
      w.includes(`Wskaźniki na rok ${ZUS_LATEST_CONFIGURED_YEAR}`)
    ),
    false
  );
});

test('Roczne stawki ZUS: poprawny wpis 2027, nienaruszony 2026 oraz spójny fallback dla roku > ZUS_LATEST_CONFIGURED_YEAR', () => {
  assert.ok(ZUS_LATEST_CONFIGURED_YEAR >= 2027);
  assert.deepEqual(getReferenceBasesForYear(2026), {
    preferential30: 1441.8,
    full60: 5652.0,
    max250: 23550.0,
  });
  assert.deepEqual(getReferenceBasesForYear(2027), {
    preferential30: 1485.0,
    full60: 6019.8,
    max250: 25082.5,
  });
  assert.deepEqual(
    getReferenceBasesForYear(ZUS_LATEST_CONFIGURED_YEAR + 1),
    getReferenceBasesForYear(ZUS_LATEST_CONFIGURED_YEAR)
  );
});

test('Audyt sanitizeMoneyInput: normalizuje przecinki, ujemne, NaN i ekstremalne kwoty', () => {
  assert.equal(sanitizeMoneyInput('5652,50'), 5652.5);
  assert.equal(sanitizeMoneyInput(-500), 0);
  assert.equal(sanitizeMoneyInput('abc'), 0);
  assert.equal(sanitizeMoneyInput(Number.POSITIVE_INFINITY), 0);
  assert.equal(sanitizeMoneyInput(999_999_999), 1_000_000);
});

test('Okresy składek: getEarliestPeriodMonth pilnuje daty JDG i chorobowego', () => {
  assert.equal(
    getEarliestPeriodMonth({
      jdgStartDate: '2026-01-01',
      sicknessStartDate: '2026-01-01',
      hasVoluntarySickness: true,
      periodHasSickness: true,
    }),
    '2026-01'
  );
  // Jeśli chorobowe rozpoczęło się później niż JDG: okres z chorobowym od sicknessStart, bez chorobowego od jdgStart
  assert.equal(
    getEarliestPeriodMonth({
      jdgStartDate: '2025-07-01',
      sicknessStartDate: '2026-01-01',
      hasVoluntarySickness: true,
      periodHasSickness: true,
    }),
    '2026-01'
  );
  assert.equal(
    getEarliestPeriodMonth({
      jdgStartDate: '2025-07-01',
      sicknessStartDate: '2026-01-01',
      hasVoluntarySickness: true,
      periodHasSickness: false,
    }),
    '2025-07'
  );
});

test('Okresy składek: syncContributionPeriods usuwa przestarzałe okresy 2025 i ustawia 1. okres od daty z Kroku 1', () => {
  const defaults = createDefaultSurveyInput();
  const synced = syncContributionPeriods(defaults.contributionPeriods, {
    jdgStartDate: '2026-01-01',
    sicknessStartDate: '2026-01-01',
    hasVoluntarySickness: true,
    insuranceCode: '0510',
    referenceDateISO: '2027-04-01',
    prevReferenceDateISO: '2026-08-01',
    currentMonthDeclaredBase: 5652,
    startDateChanged: true,
    ensureFirstPeriod: true,
  });

  assert.equal(synced.length, 1);
  assert.equal(synced[0]?.fromMonth, '2026-01');
  assert.equal(synced[0]?.toMonth, '2027-03');
  assert.equal(synced[0]?.baseAmount, 5652);
});

test('Okresy składek: syncContributionPeriods tworzy nowy 1. okres gdy start JDG wyprzedza wszystkie poprzednie okresy', () => {
  const defaults = createDefaultSurveyInput();
  const synced = syncContributionPeriods(defaults.contributionPeriods, {
    jdgStartDate: '2026-09-01',
    sicknessStartDate: '2026-09-01',
    hasVoluntarySickness: true,
    insuranceCode: '0510',
    referenceDateISO: '2027-04-01',
    prevReferenceDateISO: '2026-08-01',
    currentMonthDeclaredBase: 5652,
    startDateChanged: true,
    ensureFirstPeriod: true,
  });

  assert.equal(synced.length, 1);
  assert.equal(synced[0]?.fromMonth, '2026-09');
  assert.equal(synced[0]?.toMonth, '2027-03');
});

test('Walidacja wykrywa okres składek wcześniejszy niż start JDG / chorobowego (period-before-start)', () => {
  const input = createDefaultSurveyInput();
  input.jdgStartDate = '2026-01-01';
  input.sicknessStartDate = '2026-01-01';
  input.contributionPeriods = [
    {
      id: 'legacy-early',
      fromMonth: '2025-08',
      toMonth: '2026-05',
      code: '0510',
      hasSickness: true,
      baseAmount: 5652,
      minStatutoryBase: 5652,
    },
  ];
  const res = validateSurveyInputDetailed(input);
  assert.equal(res.isValid, false);
  assert.ok(res.issues.some((i) => i.id === 'period-before-start'));
});

test('Rozbicie na 28 / 29 / 30 / 31 dni dla podstawy 6 019 zł (81,5% oraz 100% + 70%)', () => {
  const input = createDefaultSurveyInput();
  input.jdgStartDate = '2025-01-01';
  input.sicknessStartDate = '2025-01-01';
  input.expectedBirthDate = '2027-01-01';
  input.plannedL4Date = '';
  input.selectedVariants.l4Pregnancy = false;
  input.activeVariant = 'flat815';
  input.pitRate = 0.12;
  input.monthlyBases = generateLast12Months('2027-01-01', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2025-01-01',
    insuranceCode: '0510',
  }).map((m) => ({
    ...m,
    hasSickness: true,
    monthStatus: 'full',
    baseAmount: 6019,
    minStatutoryBase: 5652,
  }));

  const res = calculateMaternityBenefit(input);
  const flatRows = res.comparison.flat815.phase1MonthLengths;
  assert.deepEqual(
    flatRows.map((r) => r.days),
    [28, 29, 30, 31]
  );
  assert.deepEqual(
    flatRows.map((r) => ({ days: r.days, gross: r.gross, pit: r.pit, topUp: r.topUp, net: r.net })),
    [
      { days: 28, gross: 3950.8, pit: 474, topUp: 0, net: 3476.8 },
      { days: 29, gross: 4091.9, pit: 491, topUp: 0, net: 3600.9 },
      { days: 30, gross: 4233, pit: 508, topUp: 0, net: 3725 },
      { days: 31, gross: 4374.1, pit: 525, topUp: 0, net: 3849.1 },
    ]
  );

  // Dla wariantu 100% + 70% obie fazy mają po 4 wiersze, a 30 dni pokrywa się z phase1MonthlyNet30 / phase2MonthlyNet30
  const split = res.comparison.split100_70;
  assert.equal(split.phase1MonthLengths.length, 4);
  assert.equal(split.phase2MonthLengths.length, 4);
  const splitP1_30 = split.phase1MonthLengths.find((r) => r.days === 30);
  const splitP2_30 = split.phase2MonthLengths.find((r) => r.days === 30);
  assert.equal(splitP1_30?.net, split.phase1MonthlyNet30);
  assert.equal(splitP2_30?.net, split.phase2MonthlyNet30);
  assert.ok((split.phase1MonthLengths[3]?.net ?? 0) > (split.phase1MonthLengths[0]?.net ?? 0));
  assert.ok((split.phase2MonthLengths[3]?.net ?? 0) > (split.phase2MonthLengths[0]?.net ?? 0));
});

test('Suma za cały okres urlopu (phaseTotals): macierzyński + rodzicielski = razem co do grosza (również z dopłatą 1 000 zł i 9 tyg. drugiego rodzica)', () => {
  const round2Local = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

  // 1. Standardowy przypadek z przejściem w połowie miesiąca + 9 tyg. drugiego rodzica
  const stdInput = createDefaultSurveyInput();
  stdInput.selectedVariants.secondParent9Weeks = true;
  const stdRes = calculateMaternityBenefit(stdInput);

  for (const variant of [stdRes.comparison.flat815, stdRes.comparison.split100_70]) {
    const { maternity, parental, totalPrimary, secondParent } = variant.phaseTotals;
    assert.equal(maternity.weeks + parental.weeks, totalPrimary.weeks);
    assert.equal(maternity.days + parental.days, totalPrimary.days);
    assert.equal(round2Local(maternity.gross + parental.gross), totalPrimary.gross);
    assert.equal(round2Local(maternity.pit + parental.pit), totalPrimary.pit);
    assert.equal(round2Local(maternity.topUp + parental.topUp), totalPrimary.topUp);
    assert.equal(round2Local(maternity.net + parental.net), totalPrimary.net);
    assert.equal(totalPrimary.gross, variant.totalPrimaryGross);
    assert.equal(totalPrimary.pit, variant.totalPrimaryPit);
    assert.equal(totalPrimary.topUp, variant.totalPrimaryTopUp);
    assert.equal(totalPrimary.net, variant.totalPrimaryNet);
    assert.ok(secondParent !== null);
    assert.equal(secondParent.weeks, 9);
    assert.equal(secondParent.days, 63);
    assert.equal(round2Local(totalPrimary.net + secondParent.net), variant.totalWithSecondParentNet);
  }

  // 2. Niska podstawa (0570) z podwyższeniem do 1 000 zł netto
  const lowInput = createDefaultSurveyInput();
  lowInput.insuranceCode = '0570';
  lowInput.selectedVariants.secondParent9Weeks = false;
  lowInput.monthlyBases = lowInput.monthlyBases.map((m) => ({
    ...m,
    hasSickness: true,
    monthStatus: 'full',
    baseAmount: 1441.8,
    minStatutoryBase: 1441.8,
  }));
  const lowRes = calculateMaternityBenefit(lowInput);
  const lowTotals = lowRes.selected.phaseTotals;
  assert.ok(lowTotals.totalPrimary.topUp > 0);
  assert.equal(lowTotals.secondParent, null);
  assert.equal(
    round2Local(lowTotals.maternity.topUp + lowTotals.parental.topUp),
    lowTotals.totalPrimary.topUp
  );
  assert.equal(
    round2Local(lowTotals.maternity.net + lowTotals.parental.net),
    lowTotals.totalPrimary.net
  );
});

test('Raport tekstowy zawiera rozbicie 28/29/30/31 dni oraz sumę za cały okres (macierzyński, rodzicielski, razem)', () => {
  const input = createDefaultSurveyInput();
  input.activeVariant = 'split100_70';
  input.selectedVariants.secondParent9Weeks = true;
  const res = calculateMaternityBenefit(input);
  const report = buildTextReport(input, res);

  assert.ok(report.includes('4. WYPŁATA MIESIĘCZNA WG DŁUGOŚCI MIESIĄCA'));
  assert.ok(report.includes('28 dni'));
  assert.ok(report.includes('29 dni'));
  assert.ok(report.includes('30 dni'));
  assert.ok(report.includes('31 dni'));
  assert.ok(report.includes('Faza I — urlop macierzyński (100%):'));
  assert.ok(report.includes('Faza II — urlop rodzicielski (70%):'));
  assert.ok(report.includes('5. SUMA ZA CAŁY OKRES URLOPU'));
  assert.ok(report.includes('Urlop macierzyński'));
  assert.ok(report.includes('Urlop rodzicielski'));
  assert.ok(report.includes('RAZEM cały urlop'));
  assert.ok(report.includes('ŁĄCZNIE rodzina'));
  assert.ok(report.includes('6. KLUCZOWE DATY I DOKUMENTY'));
});

test('JDG pkt 360: niezdolność przez cały 2. miesiąc wymaga ciągłości ≤ 30 dni (pkt 361), a bez ciągłości wraca do pkt 365', () => {
  const buildPkt360Input = (hasContinuity: boolean, priorMonths: number) => {
    const input = createDefaultSurveyInput();
    input.insuranceCode = '0510';
    input.hasVoluntarySickness = true;
    input.sicknessStartDate = '2026-02-10';
    input.plannedL4Date = '2026-03-01';
    input.expectedBirthDate = '2026-06-15';
    input.gapBetweenL4AndBirth = 'none_or_under_month';
    input.hasPriorTitleContinuity = hasContinuity;
    input.priorTitleFullMonths = priorMonths;
    input.secondMonthFullIncapacityPkt360 = true;

    const months = generateLast12Months('2026-03-01', {
      hasVoluntarySickness: true,
      sicknessStartDate: '2026-02-10',
      insuranceCode: '0510',
    });
    input.monthlyBases = months.map((m) =>
      m.monthKey === '2026-02'
        ? { ...m, hasSickness: true, monthStatus: 'partial', baseAmount: 8000, minStatutoryBase: 5652 }
        : { ...m, hasSickness: false, monthStatus: 'partial', baseAmount: 0, minStatutoryBase: 5652 }
    );
    return input;
  };

  // Bez ciągłości z poprzedniego tytułu -> pkt 365 (najniższa podstawa dla 0510 w 2026 r.: 5652 - 13,71% = 4877,11)
  const resNoContinuity = calculateMaternityBenefit(buildPkt360Input(false, 0));
  assert.equal(resNoContinuity.basis.caseType, 'under_1_month_no_prior_pkt365');
  assert.equal(resNoContinuity.basis.allowanceBasis, 4877.11);

  // Z ciągłością ≤ 30 dni (2 pełne mies. z poprzedniego tytułu + 1 za 1. mies. = 3/12 nadwyżki wg pkt 361)
  // minAfter = 4877,11; excessAfter = 2348 * 0,8629 = 2026,09; 1/12 = 168,84; * 3 = 506,52 -> 5383,63
  const resWithContinuity = calculateMaternityBenefit(buildPkt360Input(true, 2));
  assert.equal(resWithContinuity.basis.caseType, 'second_month_full_incapacity_pkt360');
  assert.equal(resWithContinuity.basis.effectiveMonthsForExcess, 3);
  assert.equal(resWithContinuity.basis.allowanceBasis, 5383.63);
});

test('JDG pkt 354 Przykład 2 + pkt 355: mieszane kody 0510 i 0590 oraz wybiórcze nadpisanie 60% dla 0570/0590', () => {
  const makeInput = (declared60: boolean) => {
    const input = createDefaultSurveyInput();
    input.insuranceCode = '0590';
    input.hasVoluntarySickness = true;
    input.sicknessStartDate = '2025-07-01';
    input.plannedL4Date = '2026-02-04';
    input.expectedBirthDate = '2026-05-15';
    input.gapBetweenL4AndBirth = 'none_or_under_month';
    input.hasPriorTitleContinuity = false;
    input.declaredAtLeast60Always = declared60;
    input.contributionPeriods = [
      {
        id: 'p1',
        fromMonth: '2025-07',
        toMonth: '2025-12',
        code: '0510',
        hasSickness: true,
        baseAmount: 10000,
        minStatutoryBase: 5203.8,
      },
      {
        id: 'p2',
        fromMonth: '2026-01',
        toMonth: '2026-12',
        code: '0590',
        hasSickness: true,
        baseAmount: 10000,
        minStatutoryBase: 2000,
      },
    ];
    input.monthlyBases = generateLast12Months('2026-02-04', {
      hasVoluntarySickness: true,
      sicknessStartDate: '2025-07-01',
      insuranceCode: '0590',
      periods: input.contributionPeriods,
    });
    return input;
  };

  const resBase = calculateMaternityBenefit(makeInput(false));
  const resWithPkt355 = calculateMaternityBenefit(makeInput(true));

  assert.equal(resBase.basis.caseType, 'short_period_pkt352');
  assert.equal(resBase.basis.countedFullMonths, 7);
  assert.equal(resWithPkt355.basis.caseType, 'short_period_pkt352');
  assert.ok(
    resWithPkt355.basis.allowanceBasis > resBase.basis.allowanceBasis,
    'pkt 355 powinien podnieść najniższą podstawę za miesiąc 0590 do 60% przeciętnego wynagrodzenia'
  );
  // W miesiącach 0510 (2025-07..2025-12) podstawa min pozostaje 5203,80 (nie zmienia się)
  assert.ok(
    resWithPkt355.basis.averageMinPartAfter1371 > resBase.basis.averageMinPartAfter1371,
    'Średnia najniższa podstawa rośnie tylko o różnicę w miesiącu 0590'
  );
});

test('JDG pkt 365: przy zdarzeniu przed 1. pełnym miesiącem bez ciągłości pkt 355 NIE zastępuje najniższej 30% dla kodu 0570', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0570';
  input.hasVoluntarySickness = true;
  input.sicknessStartDate = '2026-03-10';
  input.plannedL4Date = '';
  input.expectedBirthDate = '2026-03-25';
  input.hasPriorTitleContinuity = false;
  input.declaredAtLeast60Always = true;
  input.monthlyBases = generateLast12Months('2026-03-25', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2026-03-10',
    insuranceCode: '0570',
  });

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.caseType, 'under_1_month_no_prior_pkt365');
  // 2026 kod 0570 = 1441,80 - 13,71% = 1244,13 (NIE 60% z pkt 355)
  assert.equal(res.basis.allowanceBasis, 1244.13);
});

test('JDG pkt 26 + pkt 365: nabycie prawa do L4 w 91. dniu w nowym roku kalendarzowym (2026) bierze najniższą podstawę z 2026 r.', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0570';
  input.hasVoluntarySickness = true;
  input.sicknessStartDate = '2025-11-10';
  input.plannedL4Date = '2025-11-20';
  input.selectedVariants.l4Pregnancy = true;
  input.expectedBirthDate = '2026-06-15';
  input.hasPriorTitleContinuity = false;
  input.gapBetweenL4AndBirth = 'month_or_more';
  input.monthlyBases = generateLast12Months('2026-06-15', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2025-11-10',
    insuranceCode: '0570',
  });

  const res = calculateMaternityBenefit(input);
  // 91. dzień od 2025-11-10 wypada w lutym 2026 -> 0570 za 2026 = 1441,80 -> netto 1244,13 -> dzienna 41,47 zł
  assert.ok(res.l4.l4EligibleDate?.startsWith('2026-02'), '91. dzień wyczekiwania powinien przypaść w lutym 2026');
  assert.equal(res.l4.dailyGross100, 41.47);
});

test('JDG pkt 348 + pkt 366: po ustaniu tytułu L4 ograniczone do 100% przeciętnego kwartalnego (2025-Q4), a macierzyński bez limitu', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0510';
  input.hasVoluntarySickness = true;
  input.sicknessStartDate = '2024-01-01';
  input.plannedL4Date = '2026-03-15';
  input.selectedVariants.l4Pregnancy = true;
  input.expectedBirthDate = '2026-06-15';
  input.gapBetweenL4AndBirth = 'none_or_under_month';
  input.l4TitleEndedBeforeEvent = true;
  input.monthlyBases = generateLast12Months('2026-03-15', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2024-01-01',
    insuranceCode: '0510',
  }).map((m) => ({ ...m, hasSickness: true, monthStatus: 'full', baseAmount: 20000, minStatutoryBase: 5652 }));

  const res = calculateMaternityBenefit(input);
  // 2026-03-15 korzysta z limitu kwartalnego 2025-Q4 = 9197,79 zł
  assert.equal(res.l4.eligible, true);
  assert.equal(res.l4.dailyGross100, 306.59);
  assert.equal(res.l4.monthlyGross30, 9197.7);
  assert.ok(
    res.l4.note.includes('9\u00A0197,79\u00A0zł') || res.l4.note.includes('9 197,79 zł'),
    `Notatka L4 powinna wskazywać limit kwartalny 9 197,79 zł, otrzymano: ${res.l4.note}`
  );
  // Macierzyński po ustaniu tytułu NIE podlega ograniczeniu do 100% (pkt 366)
  assert.equal(res.basis.allowanceBasis, 17258);
});

test('JDG pkt 368: przerwa >= 1 miesiąca między L4 a porodem ustala odrębną podstawę dla L4 i dla macierzyńskiego', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0510';
  input.hasVoluntarySickness = true;
  input.sicknessStartDate = '2024-01-01';
  input.plannedL4Date = '2026-05-10';
  input.selectedVariants.l4Pregnancy = true;
  input.expectedBirthDate = '2026-10-15';
  input.gapBetweenL4AndBirth = 'month_or_more';
  input.contributionPeriods = [
    {
      id: 'p1',
      fromMonth: '2024-01',
      toMonth: '2025-09',
      code: '0510',
      hasSickness: true,
      baseAmount: 6000,
      minStatutoryBase: 5203.8,
    },
    {
      id: 'p2',
      fromMonth: '2025-10',
      toMonth: '2026-12',
      code: '0510',
      hasSickness: true,
      baseAmount: 10000,
      minStatutoryBase: 5652,
    },
  ];
  input.monthlyBases = generateLast12Months('2026-10-15', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2024-01-01',
    insuranceCode: '0510',
    periods: input.contributionPeriods,
  });

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.allowanceBasis, 8629);
  assert.ok(
    res.l4.dailyGross100 < res.basis.dailyGross100,
    'Stawka dzienna L4 z wcześniejszego okna 12 mies. powinna być niższa niż nowa podstawa macierzyńskiego'
  );
});

test('Walidacja JDG: pkt355-below-60 zgłasza ostrzeżenie przy kodzie 0570, zaznaczonym pkt 355 i podstawie poniżej 60%', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0570';
  input.declaredAtLeast60Always = true;
  input.contributionPeriods = [];
  input.monthlyBases = input.monthlyBases.map((m) => ({
    ...m,
    insuranceCode: '0570',
    hasSickness: true,
    monthStatus: 'full',
    baseAmount: 2000,
    minStatutoryBase: 1441.8,
  }));

  const { issues } = validateSurveyInputDetailed(input);
  const found = issues.find((i) => i.id === 'pkt355-below-60');
  assert.ok(found, 'Powinno pojawić się ostrzeżenie pkt355-below-60');
  assert.equal(found?.fieldId, 'declared-at-least-60-always');
});

test('JDG pkt 346 + 356 + 361: zaokrąglenie 1/12 nadwyżek przy 12 mies. nigdy nie przekracza limitu 250% po −13,71%', () => {
  // Przypadek A: pkt 361 (1. niepełny miesiąc + 11 pełnych mies. z poprzedniego tytułu = 12/12)
  const input361 = createDefaultSurveyInput();
  input361.insuranceCode = '0510';
  input361.hasVoluntarySickness = true;
  input361.sicknessStartDate = '2026-05-10';
  input361.plannedL4Date = '';
  input361.expectedBirthDate = '2026-05-25';
  input361.hasPriorTitleContinuity = true;
  input361.priorTitleFullMonths = 11;
  input361.currentMonthDeclaredBase = 23550; // 250% w 2026 r.
  input361.monthlyBases = generateLast12Months('2026-05-25', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2026-05-10',
    insuranceCode: '0510',
  });

  const res361 = calculateMaternityBenefit(input361);
  assert.equal(res361.basis.caseType, 'under_1_month_with_prior_pkt361');
  assert.ok(
    res361.basis.allowanceBasis <= 20321.29,
    `Podstawa pkt 361 (${res361.basis.allowanceBasis}) nie może przekraczać 20321,29 zł (250% − 13,71%)`
  );

  // Przypadek B: pkt 352 + 356 (3 pełne mies. JDG na max 250% + 9 pełnych mies. z poprzedniego tytułu = 12/12)
  const input352 = createDefaultSurveyInput();
  input352.insuranceCode = '0510';
  input352.hasVoluntarySickness = true;
  input352.sicknessStartDate = '2026-01-01';
  input352.plannedL4Date = '';
  input352.expectedBirthDate = '2026-04-15';
  input352.hasPriorTitleContinuity = true;
  input352.priorTitleFullMonths = 9;
  input352.monthlyBases = generateLast12Months('2026-04-15', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2026-01-01',
    insuranceCode: '0510',
  }).map((m) =>
    m.hasSickness
      ? { ...m, monthStatus: 'full', baseAmount: 23550, minStatutoryBase: 5652 }
      : m
  );

  const res352 = calculateMaternityBenefit(input352);
  assert.equal(res352.basis.caseType, 'short_period_pkt352');
  assert.ok(
    res352.basis.allowanceBasis <= 20321.29,
    `Podstawa pkt 352+356 (${res352.basis.allowanceBasis}) nie może przekraczać 20321,29 zł (250% − 13,71%)`
  );
});

test('JDG pkt 357 + pkt 13: przerwa > 30 dni lub ustanie tytułu wyłącza priorTitleFullMonths i zeruje L4 nawet przy 0 pełnych mies. po przerwie', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0510';
  input.hasVoluntarySickness = true;
  input.sicknessStartDate = '2024-01-01';
  input.plannedL4Date = '2026-04-15';
  input.selectedVariants.l4Pregnancy = true;
  input.expectedBirthDate = '2026-08-15';
  input.gapBetweenL4AndBirth = 'none_or_under_month';
  input.gapType = 'over_30_or_title_ended';
  input.hasPriorTitleContinuity = true;
  input.priorTitleFullMonths = 10;

  // Ostatni miesiąc okna (2026-07) bez chorobowego -> streak po przerwie = 0 pełnych mies.
  input.monthlyBases = generateLast12Months('2026-08-15', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2024-01-01',
    insuranceCode: '0510',
  }).map((m) =>
    m.monthKey === '2026-07'
      ? { ...m, hasSickness: false, monthStatus: 'partial', baseAmount: 0 }
      : { ...m, hasSickness: true, monthStatus: 'full', baseAmount: 10000 }
  );

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.effectiveMonthsForExcess, 0);
  assert.equal(res.basis.caseType, 'under_1_month_no_prior_pkt365');
  assert.equal(res.l4.eligible, false);
  assert.equal(
    res.l4.waitingPeriodDaysLeft,
    90,
    'Po przerwie > 30 dni z zerowym ciągiem L4 musi wymagać nowego 90-dniowego wyczekiwania'
  );
});

test('JDG pkt 368 + pkt 355: referenceDateOverride zachowuje declaredAtLeast60Always i ręczne monthlyBases dla osobnego L4', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0570';
  input.hasVoluntarySickness = true;
  input.sicknessStartDate = '2025-10-01';
  input.plannedL4Date = '2026-02-10';
  input.selectedVariants.l4Pregnancy = true;
  input.expectedBirthDate = '2026-06-15';
  input.gapBetweenL4AndBirth = 'month_or_more';
  input.declaredAtLeast60Always = false;
  input.contributionPeriods = [];
  input.monthlyBases = generateLast12Months('2026-06-15', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2025-10-01',
    insuranceCode: '0570',
    declaredAtLeast60Always: false,
  }).map((m) =>
    m.hasSickness
      ? { ...m, baseAmount: 10000 }
      : m
  );

  const resWithout355 = calculateMaternityBenefit(input);
  const resWith355 = calculateMaternityBenefit({ ...input, declaredAtLeast60Always: true });

  assert.equal(resWith355.l4.eligible, true);
  assert.ok(
    resWith355.l4.dailyGross100 > resWithout355.l4.dailyGross100,
    'Osobna podstawa L4 (referenceDateOverride) musi uwzględniać zasadę pkt 355 (60% zamiast 30%)'
  );
  // Sprawdzenie, że zachowano też ręczną podstawę 10 000 zł (a nie zresetowano do 30%/60% minimum)
  assert.ok(
    resWithout355.l4.dailyGross100 > 100,
    'Osobna podstawa L4 musi zachowywać ręcznie wpisane podstawy z monthlyBases (10 000 zł)'
  );
});

test('getEffectiveReferenceDate: zwraca datę macierzyńskiego, gdy L4 nie spełnia 90 dni wyczekiwania przed urlopem macierzyńskim', () => {
  const input = createDefaultSurveyInput();
  input.hasVoluntarySickness = true;
  input.insuranceCode = '0510';
  input.sicknessStartDate = '2026-05-01';
  input.plannedL4Date = '2026-05-15';
  input.expectedBirthDate = '2026-06-20';
  input.selectedVariants.l4Pregnancy = true;
  input.gapBetweenL4AndBirth = 'none_or_under_month';
  input.hasPriorTitleContinuity = false;

  // 90 dni od 2026-05-01 upływa dopiero pod koniec lipca 2026 (po porodzie 2026-06-20)
  assert.equal(getEffectiveReferenceDate(input), '2026-06-20');

  // Jeśli start chorobowego jest późniejszy niż planowane L4 -> również data macierzyńskiego
  const lateSickness = { ...input, sicknessStartDate: '2026-06-01', plannedL4Date: '2026-05-15' };
  assert.equal(getEffectiveReferenceDate(lateSickness), '2026-06-20');
});

test('Walidacja JDG: nowe reguły (sprzeczność przerwy > 30 dni z ciągłością, pkt 360 bez ciągłości, niepełny miesiąc oznaczony jako pełny, brak fałszywego alarmu pkt 355 na przełomie roku)', () => {
  // 1. Sprzeczność gapType === 'over_30_or_title_ended' z hasPriorTitleContinuity
  const conflictGap = createDefaultSurveyInput();
  conflictGap.gapType = 'over_30_or_title_ended';
  conflictGap.hasPriorTitleContinuity = true;
  const gapIssues = validateSurveyInputDetailed(conflictGap).issues;
  assert.ok(
    gapIssues.some((i) => i.id === 'gap-over-30-prior-continuity-conflict'),
    'Powinien pojawić się błąd gap-over-30-prior-continuity-conflict'
  );

  // 2. Zaznaczenie secondMonthFullIncapacityPkt360 bez ciągłości
  const conflictPkt360 = createDefaultSurveyInput();
  conflictPkt360.hasPriorTitleContinuity = false;
  conflictPkt360.secondMonthFullIncapacityPkt360 = true;
  const pkt360Issues = validateSurveyInputDetailed(conflictPkt360).issues;
  assert.ok(
    pkt360Issues.some((i) => i.id === 'pkt360-requires-prior-continuity'),
    'Powinien pojawić się błąd pkt360-requires-prior-continuity'
  );

  // 3. Ręczne ustawienie 'full' dla miesiąca przystąpienia do chorobowego od dnia > 1
  const partialMarkedFull = createDefaultSurveyInput();
  partialMarkedFull.jdgStartDate = '2025-11-15';
  partialMarkedFull.sicknessStartDate = '2025-11-15';
  partialMarkedFull.expectedBirthDate = '2026-06-15';
  partialMarkedFull.plannedL4Date = '';
  partialMarkedFull.monthlyBases = generateLast12Months('2026-06-15', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2025-11-15',
    insuranceCode: '0510',
  }).map((m) => (m.monthKey === '2025-11' ? { ...m, hasSickness: true, monthStatus: 'full' } : m));
  const partialIssues = validateSurveyInputDetailed(partialMarkedFull).issues;
  assert.ok(
    partialIssues.some((i) => i.id === 'partial-start-month-marked-full'),
    'Powinien pojawić się błąd partial-start-month-marked-full'
  );

  // 4. Przełom roku 2025/2026 przy pkt 355: 5203,80 zł w 2025 (60% dla 2025) + 5652 zł w 2026 (60% dla 2026) -> brak fałszywego błędu
  const crossYear355 = createDefaultSurveyInput();
  crossYear355.insuranceCode = '0570';
  crossYear355.declaredAtLeast60Always = true;
  crossYear355.jdgStartDate = '2025-07-01';
  crossYear355.sicknessStartDate = '2025-07-01';
  crossYear355.expectedBirthDate = '2026-06-15';
  crossYear355.plannedL4Date = '';
  crossYear355.contributionPeriods = [
    {
      id: 'cy-2025',
      fromMonth: '2025-07',
      toMonth: '2025-12',
      code: '0570',
      hasSickness: true,
      baseAmount: 5203.8,
      minStatutoryBase: 5203.8,
    },
    {
      id: 'cy-2026',
      fromMonth: '2026-01',
      toMonth: '2026-05',
      code: '0570',
      hasSickness: true,
      baseAmount: 5652,
      minStatutoryBase: 5652,
    },
  ];
  crossYear355.monthlyBases = generateLast12Months('2026-06-15', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2025-07-01',
    insuranceCode: '0570',
    declaredAtLeast60Always: true,
    periods: crossYear355.contributionPeriods,
  });
  const crossYearIssues = validateSurveyInputDetailed(crossYear355).issues;
  assert.equal(
    crossYearIssues.some((i) => i.id === 'pkt355-below-60'),
    false,
    'Przełom roku 2025 (5203,80) / 2026 (5652,00) nie powinien wywoływać fałszywego błędu pkt355-below-60'
  );
});

test('JDG pkt 170 + 192: miesiąc przejścia między urlopem matki a 9 tyg. drugiego rodzica na kodzie 0570 liczy PIT i dopłatę do 1 000 zł odrębnie dla każdego rodzica', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0570';
  input.hasVoluntarySickness = true;
  input.jdgStartDate = '2024-01-01';
  input.sicknessStartDate = '2024-01-01';
  input.expectedBirthDate = '2026-08-15';
  input.plannedL4Date = '';
  input.selectedVariants.l4Pregnancy = false;
  input.selectedVariants.secondParent9Weeks = true;
  input.activeVariant = 'flat815';
  input.pitRate = 0.12;
  input.otherTitleMonthlyMaternityNet = 0;

  input.contributionPeriods = [
    {
      id: 'low-0570-2025',
      fromMonth: '2025-08',
      toMonth: '2025-12',
      code: '0570',
      hasSickness: true,
      baseAmount: 1399.8,
      minStatutoryBase: 1399.8,
    },
    {
      id: 'low-0570-2026',
      fromMonth: '2026-01',
      toMonth: '2026-07',
      code: '0570',
      hasSickness: true,
      baseAmount: 1441.8,
      minStatutoryBase: 1441.8,
    },
  ];
  input.monthlyBases = generateLast12Months('2026-08-15', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2024-01-01',
    insuranceCode: '0570',
    periods: input.contributionPeriods,
  });

  const res = calculateMaternityBenefit(input);
  // parentalEnd = 2027-08-13, secondParentStart = 2027-08-14 -> sierpień 2027 (31 dni): 13 dni matki + 18 dni drugiego rodzica
  assert.equal(res.milestones.parentalEnd, '2027-08-13');
  assert.equal(res.milestones.secondParentStart, '2027-08-14');

  const transitionRow = res.comparison.flat815.schedule.find((r) => r.monthKey === '2027-08');
  assert.ok(transitionRow, 'Miesiąc przejścia 2027-08 powinien istnieć w harmonogramie');
  assert.equal(transitionRow.days, 31);
  assert.equal(transitionRow.daysInMonth, 31);
  assert.equal(transitionRow.includesSecondParent, true);

  // Niezależne wyliczenie części matki (13/31 dni, 81,5%) oraz części drugiego rodzica (18/31 dni, 70%)
  const motherDaily = res.comparison.flat815.phase2DailyGross;
  const secondDaily = Math.round(res.basis.dailyGross100 * 0.7 * 100) / 100;
  const motherGross = Math.round(motherDaily * 13 * 100) / 100;
  const secondGross = Math.round(secondDaily * 18 * 100) / 100;

  const motherCalc = calculateMonthlyNetFromGross(motherGross, {
    pitRate: 0.12,
    applyTaxReduction: false,
    taxReductionAmount: 0,
    applyMinimumFloor: true,
    daysCovered: 13,
    daysInMonth: 31,
  });
  const secondCalc = calculateMonthlyNetFromGross(secondGross, {
    pitRate: 0.12,
    applyTaxReduction: false,
    taxReductionAmount: 0,
    applyMinimumFloor: true,
    daysCovered: 18,
    daysInMonth: 31,
  });

  // Dla 13/31 + 18/31 zaokrąglane w górę do 10 gr (pkt 192): 419,40 + 580,70 = 1000,10 zł (dowód rozdzielenia progów)
  assert.equal(calculateProRatedParentalFloorPkt192(13, 31), 419.4);
  assert.equal(calculateProRatedParentalFloorPkt192(18, 31), 580.7);
  assert.equal(motherCalc.net, 419.4);
  assert.equal(secondCalc.net, 580.7);

  assert.equal(transitionRow.gross, Math.round((motherGross + secondGross) * 100) / 100);
  assert.equal(transitionRow.pit, Math.round((motherCalc.pit + secondCalc.pit) * 100) / 100);
  assert.equal(transitionRow.topUp, Math.round((motherCalc.topUp + secondCalc.topUp) * 100) / 100);
  assert.equal(transitionRow.net, Math.round((motherCalc.net + secondCalc.net) * 100) / 100);
  assert.equal(transitionRow.net, 1000.1);
});

test('generateLast12Months (sync_coverage_and_min): zachowuje historyczne kody ZUS (0570 -> 0510), wyższe podstawy, excluded_half oraz matchedPeriod.hasSickness', () => {
  const periods = [
    {
      id: 'p-0540',
      fromMonth: '2025-08',
      toMonth: '2025-08',
      code: '0540' as const,
      hasSickness: false,
      baseAmount: 0,
      minStatutoryBase: 0,
    },
    {
      id: 'p-0570',
      fromMonth: '2025-09',
      toMonth: '2025-12',
      code: '0570' as const,
      hasSickness: true,
      baseAmount: 1399.8,
      minStatutoryBase: 1399.8,
    },
    {
      id: 'p-0510',
      fromMonth: '2026-01',
      toMonth: '2026-07',
      code: '0510' as const,
      hasSickness: true,
      baseAmount: 5652,
      minStatutoryBase: 5652,
    },
  ];

  const initial = generateLast12Months('2026-08-15', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2025-09-01',
    insuranceCode: '0510',
    periods,
  }).map((m) => {
    if (m.monthKey === '2025-10') {
      return { ...m, baseAmount: 8000 }; // ręcznie wpisana wyższa podstawa na 0570
    }
    if (m.monthKey === '2025-11') {
      return { ...m, monthStatus: 'excluded_half' as const };
    }
    return m;
  });

  // Synchronizacja po zmianie daty startu chorobowego na 2025-09-10 (niepełny wrzesień) przy bieżącym kodzie 0510
  const syncedWithoutPkt355 = generateLast12Months('2026-08-15', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2025-09-10',
    insuranceCode: '0510',
    declaredAtLeast60Always: false,
    periods,
    existingEntries: initial,
    syncMode: 'sync_coverage_and_min',
    fallbackDeclaredBase: 5652,
  });

  const aug25 = syncedWithoutPkt355.find((m) => m.monthKey === '2025-08');
  const sep25 = syncedWithoutPkt355.find((m) => m.monthKey === '2025-09');
  const oct25 = syncedWithoutPkt355.find((m) => m.monthKey === '2025-10');
  const nov25 = syncedWithoutPkt355.find((m) => m.monthKey === '2025-11');
  const dec25 = syncedWithoutPkt355.find((m) => m.monthKey === '2025-12');
  const jan26 = syncedWithoutPkt355.find((m) => m.monthKey === '2026-01');

  assert.equal(aug25?.insuranceCode, '0540');
  assert.equal(aug25?.hasSickness, false);

  assert.equal(sep25?.insuranceCode, '0570');
  assert.equal(sep25?.hasSickness, true);
  assert.equal(sep25?.monthStatus, 'partial'); // start 10. dnia
  assert.equal(sep25?.minStatutoryBase, 1399.8);
  assert.equal(sep25?.baseAmount, 1399.8); // nie nadpisano przez fallback 5652 z kodu 0510!

  assert.equal(oct25?.insuranceCode, '0570');
  assert.equal(oct25?.minStatutoryBase, 1399.8);
  assert.equal(oct25?.baseAmount, 8000); // ręcznie wpisana wyższa podstawa zachowana

  assert.equal(nov25?.insuranceCode, '0570');
  assert.equal(nov25?.monthStatus, 'excluded_half'); // status <1/2 zachowany

  assert.equal(dec25?.insuranceCode, '0570');
  assert.equal(dec25?.minStatutoryBase, 1399.8);

  assert.equal(jan26?.insuranceCode, '0510');
  assert.equal(jan26?.minStatutoryBase, 5652);

  // Włączenie pkt 355 (declaredAtLeast60Always = true): historyczne 0570 zachowuje kod '0570', ale minStatutoryBase rośnie do 60% za 2025 r. (5203,80)
  const syncedWithPkt355 = generateLast12Months('2026-08-15', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2025-09-10',
    insuranceCode: '0510',
    declaredAtLeast60Always: true,
    periods,
    existingEntries: syncedWithoutPkt355,
    syncMode: 'sync_coverage_and_min',
    fallbackDeclaredBase: 5652,
  });

  const oct25Pkt355 = syncedWithPkt355.find((m) => m.monthKey === '2025-10');
  const dec25Pkt355 = syncedWithPkt355.find((m) => m.monthKey === '2025-12');
  assert.equal(oct25Pkt355?.insuranceCode, '0570');
  assert.equal(oct25Pkt355?.minStatutoryBase, 5203.8);
  assert.equal(oct25Pkt355?.baseAmount, 8000);
  assert.equal(dec25Pkt355?.insuranceCode, '0570');
  assert.equal(dec25Pkt355?.minStatutoryBase, 5203.8);
});

test('JDG pkt 200–203: rezygnacja z rodzicielskiego na 81,5% przy niskiej podstawie (0570 / 1 020 zł) potrąca nadpłatę podwyższenia do 1 000 zł', () => {
  const buildLowBaseInput = (declaredBase: number) => {
    const input = createDefaultSurveyInput();
    input.insuranceCode = '0570';
    input.hasVoluntarySickness = true;
    input.jdgStartDate = '2024-01-01';
    input.sicknessStartDate = '2024-01-01';
    input.expectedBirthDate = '2026-08-14';
    input.plannedL4Date = '';
    input.selectedVariants.l4Pregnancy = false;
    input.activeVariant = 'flat815';
    input.resignFullParental = true;
    input.pitRate = 0.12;
    input.otherTitleMonthlyMaternityNet = 0;
    input.contributionPeriods = [
      {
        id: 'p-low-2025',
        fromMonth: '2025-08',
        toMonth: '2026-07',
        code: '0570',
        hasSickness: true,
        baseAmount: declaredBase,
        minStatutoryBase: declaredBase,
      },
    ];
    input.monthlyBases = generateLast12Months('2026-08-14', {
      hasVoluntarySickness: true,
      sicknessStartDate: '2024-01-01',
      insuranceCode: '0570',
      periods: input.contributionPeriods,
    }).map((m) => ({
      ...m,
      baseAmount: declaredBase,
      minStatutoryBase: declaredBase,
    }));
    return input;
  };

  // Przypadek A: podstawa 1 020 zł -> nawet 100% netto < 1 000 zł, więc całe wyrównanie pochłania nadpłata podwyższenia
  const res1020 = calculateMaternityBenefit(buildLowBaseInput(1020));
  assert.equal(res1020.resignationEqualization.enabled, true);
  assert.equal(res1020.resignationEqualization.hadTopUpReconciliation, true);
  assert.ok(res1020.resignationEqualization.topUpReconciliationDeduction > 0);
  assert.equal(res1020.resignationEqualization.netDifferenceAfterTopUp, 0);
  assert.match(res1020.resignationEqualization.note, /potrącono nadpłatę podwyższenia do 1 000 zł/);

  // Przypadek B: podstawa 1 441,80 zł -> 81,5% miało dopłatę do 1 000 zł, 100% przekracza 1 000 zł -> częściowe potrącenie
  const res1441 = calculateMaternityBenefit(buildLowBaseInput(1441.8));
  assert.equal(res1441.resignationEqualization.enabled, true);
  assert.equal(res1441.resignationEqualization.hadTopUpReconciliation, true);
  assert.ok(res1441.resignationEqualization.topUpReconciliationDeduction > 0);
  assert.ok(res1441.resignationEqualization.netDifferenceAfterTopUp > 0);
  assert.ok(
    res1441.resignationEqualization.netDifferenceAfterTopUp <
      res1441.resignationEqualization.netDifferenceBeforeTopUpCheck
  );
});

test('JDG pkt 362 w zw. z pkt 355 i 361: 0570 + ciągłość ≤ 30 dni + deklaracja ≥ 60% przed 1. pełnym miesiącem podnosi część minimalną do 60%', () => {
  const buildPkt362Input = (declaredAtLeast60Always: boolean) => {
    const input = createDefaultSurveyInput();
    input.insuranceCode = '0570';
    input.hasVoluntarySickness = true;
    input.jdgStartDate = '2026-07-10';
    input.sicknessStartDate = '2026-07-10';
    input.expectedBirthDate = '2026-07-25';
    input.plannedL4Date = '';
    input.selectedVariants.l4Pregnancy = false;
    input.hasPriorTitleContinuity = true;
    input.priorTitleFullMonths = 2;
    input.declaredAtLeast60Always = declaredAtLeast60Always;
    input.currentMonthDeclaredBase = 10000;
    input.contributionPeriods = [];
    input.monthlyBases = generateLast12Months('2026-07-25', {
      hasVoluntarySickness: true,
      sicknessStartDate: '2026-07-10',
      insuranceCode: '0570',
      declaredAtLeast60Always,
    });
    return input;
  };

  const without355 = calculateMaternityBenefit(buildPkt362Input(false));
  const with355 = calculateMaternityBenefit(buildPkt362Input(true));

  assert.equal(without355.basis.caseType, 'under_1_month_with_prior_pkt361');
  assert.equal(with355.basis.caseType, 'under_1_month_with_prior_pkt361');
  // 30% płacy min. w 2026 r. = 1 441,80 zł -> po -13,71% = 1 244,13 zł
  assert.equal(without355.basis.averageMinPartAfter1371, 1244.13);
  // 60% prognozowanego w 2026 r. = 5 652,00 zł -> po -13,71% = 4 877,11 zł
  assert.equal(with355.basis.averageMinPartAfter1371, 4877.11);
  assert.ok(with355.basis.allowanceBasis > without355.basis.allowanceBasis);
});

test('JDG pkt 198: zmienne długości miesięcy przy progu 1 000 zł — podstawa ~1 200 zł (100%, PIT 12%) daje dopłatę 14,00 zł dla 28 dni i 0,00 zł dla 29/30/31 dni', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0570';
  input.hasVoluntarySickness = true;
  input.jdgStartDate = '2024-01-01';
  input.sicknessStartDate = '2024-01-01';
  input.expectedBirthDate = '2026-08-15';
  input.plannedL4Date = '';
  input.selectedVariants.l4Pregnancy = false;
  input.activeVariant = 'split100_70';
  input.pitRate = 0.12;
  input.otherTitleMonthlyMaternityNet = 0;

  // 1 390,66 × (1 - 0,1371) = 1 200,00 zł -> stawka dzienna 100% = 40,00 zł
  const declaredBase = 1390.66;
  input.contributionPeriods = [
    {
      id: 'p-198',
      fromMonth: '2025-08',
      toMonth: '2026-07',
      code: '0570',
      hasSickness: true,
      baseAmount: declaredBase,
      minStatutoryBase: declaredBase,
    },
  ];
  input.monthlyBases = generateLast12Months('2026-08-15', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2024-01-01',
    insuranceCode: '0570',
    periods: input.contributionPeriods,
  }).map((m) => ({
    ...m,
    baseAmount: declaredBase,
    minStatutoryBase: declaredBase,
  }));

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.allowanceBasis, 1200);
  assert.equal(res.basis.dailyGross100, 40);

  const rows = res.comparison.split100_70.phase1MonthLengths;
  const row28 = rows.find((r) => r.days === 28);
  const row29 = rows.find((r) => r.days === 29);
  const row30 = rows.find((r) => r.days === 30);
  const row31 = rows.find((r) => r.days === 31);

  assert.equal(row28?.topUp, 14);
  assert.equal(row28?.net, 1000);
  assert.equal(row29?.topUp, 0);
  assert.equal(row30?.topUp, 0);
  assert.equal(row31?.topUp, 0);
});

test('JDG przełom roku pkt 26 + 365 + 368: L4 przed 1. pełnym miesiącem z 91. dniem w 2026 r. przenosi stawkę 2026 r. (1 244,13 zł / 41,47 zł) także na macierzyński', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0570';
  input.hasVoluntarySickness = true;
  input.jdgStartDate = '2025-11-10';
  input.sicknessStartDate = '2025-11-10';
  input.plannedL4Date = '2025-11-20';
  input.expectedBirthDate = '2026-06-15';
  input.selectedVariants.l4Pregnancy = true;
  input.gapBetweenL4AndBirth = 'none_or_under_month';
  input.hasPriorTitleContinuity = false;
  input.priorTitleFullMonths = 0;
  input.contributionPeriods = [];
  input.monthlyBases = generateLast12Months('2025-11-20', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2025-11-10',
    insuranceCode: '0570',
  });

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.caseType, 'under_1_month_no_prior_pkt365');
  assert.equal(res.l4.l4EligibleDate?.slice(0, 4), '2026');
  assert.equal(res.l4.dailyGross100, 41.47);
  assert.equal(res.basis.allowanceBasis, 1244.13);
  assert.equal(res.basis.dailyGross100, 41.47);
});

test('JDG przełom roku pkt 26 + 365: poród w 2025 r. przed upływem 90 dni wyczekiwania na L4 (91. dzień w 2026 r.) zachowuje stawkę macierzyńskiego z 2025 r. (1 207,89 zł)', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0570';
  input.hasVoluntarySickness = true;
  input.jdgStartDate = '2025-11-10';
  input.sicknessStartDate = '2025-11-10';
  input.plannedL4Date = '2025-11-20';
  input.expectedBirthDate = '2025-12-20';
  input.selectedVariants.l4Pregnancy = true;
  input.gapBetweenL4AndBirth = 'none_or_under_month';
  input.hasPriorTitleContinuity = false;
  input.priorTitleFullMonths = 0;
  input.contributionPeriods = [];
  input.monthlyBases = generateLast12Months('2025-12-20', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2025-11-10',
    insuranceCode: '0570',
  });

  const res = calculateMaternityBenefit(input);
  assert.equal(res.basis.caseType, 'under_1_month_no_prior_pkt365');
  assert.equal(res.l4.l4EligibleDate?.slice(0, 4), '2026');
  assert.equal(res.basis.allowanceBasis, 1207.89);
  assert.equal(res.basis.dailyGross100, 40.26);
});

test('Proces 1 / M1.2: calculateProRatedParentalFloorPkt192(0, 31) zwraca dodatnie 0 (bez -0)', () => {
  const resZero = calculateProRatedParentalFloorPkt192(0, 31);
  assert.equal(Object.is(resZero, 0), true);
  assert.equal(Object.is(resZero, -0), false);

  const resNeg = calculateProRatedParentalFloorPkt192(-5, 30);
  assert.equal(Object.is(resNeg, 0), true);
});

test('Proces 1 / Decyzja 1A: przy pitRate = 0% L4 w ciąży ma zaliczkę 12% PIT, a zasiłek macierzyński i ojcowski 0 zł PIT', () => {
  const input = createDefaultSurveyInput();
  input.insuranceCode = '0510';
  input.hasVoluntarySickness = true;
  input.jdgStartDate = '2024-01-01';
  input.sicknessStartDate = '2024-01-01';
  input.plannedL4Date = '2026-07-01';
  input.expectedBirthDate = '2026-09-01';
  input.selectedVariants.l4Pregnancy = true;
  input.gapBetweenL4AndBirth = 'none_or_under_month';
  input.includePaternity2Weeks = true;
  input.pitRate = 0;
  input.contributionPeriods = [];
  input.monthlyBases = generateLast12Months('2026-07-01', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2024-01-01',
    insuranceCode: '0510',
  }).map((m) => ({
    ...m,
    hasSickness: true,
    monthStatus: 'full',
    baseAmount: 12000,
  }));

  const res = calculateMaternityBenefit(input);
  assert.equal(res.l4.eligible, true);
  assert.equal(res.l4.monthlyGross30, 10354.8);
  assert.equal(res.l4.monthlyPit30, 1243);
  assert.equal(res.l4.monthlyNet30, 9111.8);

  // Macierzyński i ojcowski korzystają ze zwolnienia 0% PIT
  assert.equal(res.comparison.flat815.totalPrimaryPit, 0);
  assert.equal(res.comparison.split100_70.totalPrimaryPit, 0);
  assert.equal(res.paternity2Weeks.enabled, true);
  assert.equal(res.paternity2Weeks.pit14Days, 0);
  assert.equal(res.paternity2Weeks.net14Days, res.paternity2Weeks.gross14Days);
});

test('Proces 1 / M1.4: ostrzeżenie o rocznym limicie 85 528 zł brutto przy 0% PIT (przekroczenie w jednym roku vs rozbicie na 2 lata)', () => {
  // Przypadek A: poród 2026-01-10, podstawa 15 000 zł -> w samym 2026 r. przekracza 85 528 zł
  const inputSingleYear = createDefaultSurveyInput();
  inputSingleYear.insuranceCode = '0510';
  inputSingleYear.hasVoluntarySickness = true;
  inputSingleYear.jdgStartDate = '2024-01-01';
  inputSingleYear.sicknessStartDate = '2024-01-01';
  inputSingleYear.plannedL4Date = '';
  inputSingleYear.selectedVariants.l4Pregnancy = false;
  inputSingleYear.expectedBirthDate = '2026-01-10';
  inputSingleYear.pitRate = 0;
  inputSingleYear.contributionPeriods = [];
  inputSingleYear.monthlyBases = generateLast12Months('2026-01-10', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2024-01-01',
    insuranceCode: '0510',
  }).map((m) => ({
    ...m,
    hasSickness: true,
    monthStatus: 'full',
    baseAmount: 15000,
  }));

  const resSingleYear = calculateMaternityBenefit(inputSingleYear);
  const exceedWarning = resSingleYear.basis.warnings.find((w) =>
    w.includes('przekroczenie rocznego limitu 85 528 zł')
  );
  assert.ok(exceedWarning, 'Powinno pojawić się ostrzeżenie o przekroczeniu limitu 85 528 zł w roku kalendarzowym');
  assert.ok(exceedWarning.includes('2026 r.'), 'Ostrzeżenie powinno wskazać konkretny rok przekroczenia (2026 r.)');
  assert.ok(exceedWarning.includes('12%/32%'), 'Ostrzeżenie powinno wspomnieć o skali 12%/32%');
  assert.ok(exceedWarning.includes('12%'), 'Ostrzeżenie powinno wskazać brak 0% PIT dla L4');

  // Przypadek B: poród 2026-09-01, podstawa 12 000 zł -> suma > 85 528 zł, ale żaden pojedynczy rok > 85 528 zł
  const inputTwoYears = createDefaultSurveyInput();
  inputTwoYears.insuranceCode = '0510';
  inputTwoYears.hasVoluntarySickness = true;
  inputTwoYears.jdgStartDate = '2024-01-01';
  inputTwoYears.sicknessStartDate = '2024-01-01';
  inputTwoYears.plannedL4Date = '2026-07-01';
  inputTwoYears.selectedVariants.l4Pregnancy = true;
  inputTwoYears.expectedBirthDate = '2026-09-01';
  inputTwoYears.pitRate = 0;
  inputTwoYears.contributionPeriods = [];
  inputTwoYears.monthlyBases = generateLast12Months('2026-07-01', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2024-01-01',
    insuranceCode: '0510',
  }).map((m) => ({
    ...m,
    hasSickness: true,
    monthStatus: 'full',
    baseAmount: 12000,
  }));

  const resTwoYears = calculateMaternityBenefit(inputTwoYears);
  const reminderWarning = resTwoYears.basis.warnings.find((w) =>
    w.includes('przypomnienie o rocznym limicie 85 528 zł')
  );
  assert.ok(reminderWarning, 'Dla sumy > 85 528 zł rozłożonej na 2 lata powinno pojawić się łagodniejsze przypomnienie');
  assert.ok(reminderWarning.includes('art. 21 ust. 44'), 'Przypomnienie powinno powoływać art. 21 ust. 44 ustawy o PIT');
  assert.equal(
    resTwoYears.basis.warnings.some((w) => w.includes('przekroczenie rocznego limitu 85 528 zł')),
    false
  );
});

test('Proces 1 / M1.3: getEffectiveReferenceDate uwzględnia przerwę > 30 dni (gapType over_30_or_title_ended) w monthlyBases', () => {
  // Przypadek A: przerwa w ostatnim miesiącu przed L4 (2026-05 bez chorobowego -> 0 pełnych mies. po przerwie)
  // L4 2026-06-15 + 90 dni = 2026-09-13 >= poród 2026-08-15 -> datą referencyjną musi być poród (2026-08-15)
  const inputZeroStreak = createDefaultSurveyInput();
  inputZeroStreak.insuranceCode = '0510';
  inputZeroStreak.hasVoluntarySickness = true;
  inputZeroStreak.jdgStartDate = '2024-01-01';
  inputZeroStreak.sicknessStartDate = '2024-01-01';
  inputZeroStreak.plannedL4Date = '2026-06-15';
  inputZeroStreak.expectedBirthDate = '2026-08-15';
  inputZeroStreak.selectedVariants.l4Pregnancy = true;
  inputZeroStreak.gapBetweenL4AndBirth = 'none_or_under_month';
  inputZeroStreak.gapType = 'over_30_or_title_ended';
  inputZeroStreak.monthlyBases = generateLast12Months('2026-06-15', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2024-01-01',
    insuranceCode: '0510',
  }).map((m) =>
    m.monthKey === '2026-05'
      ? { ...m, hasSickness: false, monthStatus: 'partial', baseAmount: 0 }
      : { ...m, hasSickness: true, monthStatus: 'full', baseAmount: 10000 }
  );

  assert.equal(getEffectiveReferenceDate(inputZeroStreak), '2026-08-15');

  // Przypadek B: 1 pełny miesiąc po przerwie (2026-04 przerwa, 2026-05 pełny -> effectiveStart = 2026-05-01)
  // 2026-05-01 + 90 dni = 2026-07-30 >= poród 2026-07-20 -> datą referencyjną jest poród (2026-07-20)
  const inputShortPostGap = {
    ...inputZeroStreak,
    expectedBirthDate: '2026-07-20',
    monthlyBases: generateLast12Months('2026-06-15', {
      hasVoluntarySickness: true,
      sicknessStartDate: '2024-01-01',
      insuranceCode: '0510',
    }).map(
      (m): MonthlyBaseEntry =>
        m.monthKey === '2026-04'
          ? { ...m, hasSickness: false, monthStatus: 'partial', baseAmount: 0 }
          : { ...m, hasSickness: true, monthStatus: 'full', baseAmount: 10000 }
    ),
  };
  assert.equal(getEffectiveReferenceDate(inputShortPostGap), '2026-07-20');

  // Przypadek C: 1 pełny miesiąc po przerwie (effectiveStart = 2026-05-01, 91. dzień = 2026-07-30 < poród 2026-09-01)
  // Prawo do L4 powstaje przed porodem -> datą referencyjną pozostaje plannedL4Date (2026-06-15)
  const inputEligibleBeforeBirth = {
    ...inputShortPostGap,
    expectedBirthDate: '2026-09-01',
  };
  assert.equal(getEffectiveReferenceDate(inputEligibleBeforeBirth), '2026-06-15');
});

test('Proces 2 / M2 + Decyzja 2A: rezygnacja z rodzicielskiego na 81,5% domyka rachunek co do 0,00 zł (standard + dopłata 1 000 zł)', () => {
  // 1. Przypadek standardowy (0510) z miesiącem przejściowym (poród 2026-10-15 -> macierzyński kończy się 2027-03-03)
  const stdInput = createDefaultSurveyInput();
  stdInput.activeVariant = 'flat815';
  stdInput.resignFullParental = true;
  stdInput.selectedVariants.secondParent9Weeks = false;

  const stdRes = calculateMaternityBenefit(stdInput);
  const eq = stdRes.resignationEqualization;

  assert.equal(eq.enabled, true);
  assert.equal(eq.maternityDays, 140);
  assert.equal(
    round2(eq.maternityPaidInScheduleNet + eq.netDifferenceAfterTopUp),
    eq.effectiveTotalNetAfterResignation
  );
  assert.equal(
    round2(eq.maternityPaidInScheduleNet + eq.forfeitedParentalNet),
    stdRes.comparison.flat815.totalPrimaryNet
  );
  assert.equal(
    round2(eq.netDifferenceAfterTopUp - eq.forfeitedParentalNet),
    eq.netBalanceVsFullLeave
  );
  assert.equal(stdRes.selected.totalPrimaryNet, eq.effectiveTotalNetAfterResignation);
  assert.equal(stdRes.selected.phaseTotals.parental.net, 0);
  assert.equal(stdRes.selected.phaseTotals.parental.gross, 0);

  // Data powrotu po rezygnacji = dzień po końcu macierzyńskiego
  const expectedReturn = addDaysISO(stdRes.milestones.maternityEnd, 1);
  assert.equal(stdRes.milestones.returnToWorkDate, expectedReturn);
  assert.equal(eq.effectiveReturnToWorkDate, expectedReturn);

  // Miesiąc przejściowy (2027-03): 3 dni macierzyńskiego + 28 dni rezygnacji; kolejne miesiące isResigned: true i days: 0
  const transitionRow = stdRes.selected.schedule.find((r) => r.monthKey === '2027-03');
  assert.ok(transitionRow);
  assert.equal(transitionRow.days, 3);
  assert.equal(transitionRow.resignedDays, 28);
  assert.equal(transitionRow.phaseLabel, 'Macierzyński + rezygnacja');
  assert.equal(Boolean(transitionRow.isResigned), false);

  const resignedRows = stdRes.selected.schedule.filter((r) => r.isResigned);
  assert.ok(resignedRows.length >= 6);
  for (const row of resignedRows) {
    assert.equal(row.days, 0);
    assert.ok((row.resignedDays ?? 0) > 0);
    assert.equal(row.gross, 0);
    assert.equal(row.pit, 0);
    assert.equal(row.topUp, 0);
    assert.equal(row.net, 0);
  }

  // sumScheduleRows nie zawyża dni wypłaty i sumuje resignedDays
  const totals = sumScheduleRows(stdRes.selected.schedule);
  assert.equal(totals.days, 140);
  assert.equal(totals.resignedDays, 224);
  assert.equal(totals.net, eq.maternityPaidInScheduleNet);

  // Wskaźnik zastąpienia liczony od maternityDays (140 / 30), nie od 52 tygodni
  const expectedAvgMonthly = round2(eq.effectiveTotalNetAfterResignation / (140 / 30));
  assert.equal(stdRes.selected.averageMonthlyPrimaryNet, expectedAvgMonthly);
  assert.equal(
    stdRes.incomeComparison.replacementRatioPercent,
    round2((expectedAvgMonthly / stdInput.averageMonthlyIncome) * 100)
  );

  // 2. Przypadek z niską podstawą 0570 (1 441,80 zł) — dopłata do 1 000 zł i potrącenie nadpłaty
  const lowInput = createDefaultSurveyInput();
  lowInput.insuranceCode = '0570';
  lowInput.expectedBirthDate = '2026-10-15';
  lowInput.plannedL4Date = '';
  lowInput.selectedVariants.l4Pregnancy = false;
  lowInput.activeVariant = 'flat815';
  lowInput.resignFullParental = true;
  lowInput.contributionPeriods = [];
  lowInput.monthlyBases = generateLast12Months('2026-10-15', {
    hasVoluntarySickness: true,
    sicknessStartDate: '2025-01-01',
    insuranceCode: '0570',
  }).map((m) => ({
    ...m,
    hasSickness: true,
    monthStatus: 'full',
    baseAmount: 1441.8,
    minStatutoryBase: 1441.8,
  }));

  const lowRes = calculateMaternityBenefit(lowInput);
  const lowEq = lowRes.resignationEqualization;
  assert.equal(lowEq.enabled, true);
  assert.equal(lowEq.hadTopUpReconciliation, true);
  assert.ok(lowEq.topUpReconciliationDeduction > 0);
  assert.match(lowEq.note, /potrącono nadpłatę podwyższenia do 1 000 zł/);
  assert.equal(
    round2(lowEq.maternityPaidInScheduleNet + lowEq.netDifferenceAfterTopUp),
    lowEq.effectiveTotalNetAfterResignation
  );
  assert.equal(
    round2(lowEq.maternityPaidInScheduleNet + lowEq.forfeitedParentalNet),
    lowRes.comparison.flat815.totalPrimaryNet
  );
  assert.equal(
    round2(lowEq.netDifferenceAfterTopUp - lowEq.forfeitedParentalNet),
    lowEq.netBalanceVsFullLeave
  );
});

test('Proces 2 / M3: odrębna podstawa (z limitem 250%) i PIT drugiego rodzica oraz odcięcie od innego tytułu matki w obu gałęziach harmonogramu', () => {
  const buildBaseM3Input = () => {
    const input = createDefaultSurveyInput();
    input.insuranceCode = '0570';
    input.jdgStartDate = '2024-01-01';
    input.sicknessStartDate = '2024-01-01';
    input.expectedBirthDate = '2026-08-15'; // parentalEnd 2027-08-13, secondParentStart 2027-08-14 -> 2027-08 przejściowy, 2027-09 czysty 2. rodzic
    input.plannedL4Date = '';
    input.selectedVariants.l4Pregnancy = false;
    input.selectedVariants.secondParent9Weeks = true;
    input.activeVariant = 'flat815';
    input.pitRate = 0.12;
    input.otherTitleMonthlyMaternityNet = 400;
    input.contributionPeriods = [];
    input.monthlyBases = generateLast12Months('2026-08-15', {
      hasVoluntarySickness: true,
      sicknessStartDate: '2024-01-01',
      insuranceCode: '0570',
    }).map((m) => ({
      ...m,
      hasSickness: true,
      monthStatus: 'full',
      baseAmount: 1441.8,
      minStatutoryBase: 1441.8,
    }));
    return input;
  };

  // 1. Gdy useSeparateSecondParentBasis = false, pola secondParent* nie mogą mieć żadnego wpływu
  const offDefault = calculateMaternityBenefit(buildBaseM3Input());
  const offWithUnusedFieldsInput = buildBaseM3Input();
  offWithUnusedFieldsInput.useSeparateSecondParentBasis = false;
  offWithUnusedFieldsInput.secondParentMonthlyBase = 25000;
  offWithUnusedFieldsInput.secondParentPitRate = 0.32;
  const offWithUnusedFields = calculateMaternityBenefit(offWithUnusedFieldsInput);
  assert.deepEqual(
    offWithUnusedFields.comparison.flat815.schedule,
    offDefault.comparison.flat815.schedule
  );
  assert.equal(
    offWithUnusedFields.comparison.flat815.secondParentMonthlyNet30,
    offDefault.comparison.flat815.secondParentMonthlyNet30
  );

  // 2. Odrębna niska podstawa 2. rodzica (1 485 zł, PIT 12%) przy otherTitleMonthlyMaternityNet = 400 matki:
  //    2. rodzic musi dostać pełne podwyższenie do 1 000 zł (nie obcięte o 400 zł matki!)
  //    zarówno w miesiącu przejściowym (2027-08), jak i w czystym miesiącu 2. rodzica (2027-09).
  const lowSpInput = buildBaseM3Input();
  lowSpInput.useSeparateSecondParentBasis = true;
  lowSpInput.secondParentMonthlyBase = 1485;
  lowSpInput.secondParentPitRate = 0.12;
  const lowSpRes = calculateMaternityBenefit(lowSpInput);

  assert.equal(lowSpRes.comparison.flat815.secondParentMonthlyNet30, 1000);
  const pureSpMonth = lowSpRes.comparison.flat815.schedule.find((r) => r.monthKey === '2027-09');
  assert.ok(pureSpMonth, 'Czysty miesiąc 2. rodzica (2027-09) musi istnieć');
  assert.equal(pureSpMonth.days, 30);
  assert.equal(pureSpMonth.net, 1000);
  assert.ok(pureSpMonth.topUp > 200);

  // W miesiącu przejściowym (2027-08: 13 dni matki + 18 dni 2. rodzica) część 2. rodzica ma próg 18/31 z 1 000 zł (bez -400 zł matki!)
  const transitionMonth = lowSpRes.comparison.flat815.schedule.find((r) => r.monthKey === '2027-08');
  assert.ok(transitionMonth);
  const spDaily100 = round2(deduct1371(1485) / 30);
  const spDaily70 = round2(spDaily100 * 0.7);
  const expectedSp18Calc = calculateMonthlyNetFromGross(round2(spDaily70 * 18), {
    pitRate: 0.12,
    applyTaxReduction: false,
    taxReductionAmount: 0,
    applyMinimumFloor: true,
    daysCovered: 18,
    daysInMonth: 31,
    otherTitleMonthlyNet: 0,
  });
  const mother13Gross = round2(lowSpRes.comparison.flat815.phase1DailyGross * 13);
  const expectedMother13Calc = calculateMonthlyNetFromGross(mother13Gross, {
    pitRate: 0.12,
    applyTaxReduction: false,
    taxReductionAmount: 0,
    applyMinimumFloor: true,
    daysCovered: 13,
    daysInMonth: 31,
    otherTitleMonthlyNet: 400,
  });
  assert.equal(transitionMonth.net, round2(expectedMother13Calc.net + expectedSp18Calc.net));
  assert.equal(transitionMonth.topUp, round2(expectedMother13Calc.topUp + expectedSp18Calc.topUp));

  // 3. Odrębna wysoka podstawa powyżej limitu 250% oraz własny PIT (32% vs 0%)
  const highSp32Input = buildBaseM3Input();
  highSp32Input.useSeparateSecondParentBasis = true;
  highSp32Input.secondParentMonthlyBase = 50000; // znacznie powyżej limitu 250%
  highSp32Input.secondParentPitRate = 0.32;
  const highSp32Res = calculateMaternityBenefit(highSp32Input);

  const spYear = Number(highSp32Res.milestones.secondParentStart!.slice(0, 4));
  const max250 = getReferenceBasesForYear(spYear).max250;
  const cappedDaily70 = round2(round2(deduct1371(max250) / 30) * 0.7);
  const expected30Gross = round2(cappedDaily70 * 30);
  const expected32Calc = calculateMonthlyNetFromGross(expected30Gross, {
    pitRate: 0.32,
    applyTaxReduction: false,
    taxReductionAmount: 0,
    applyMinimumFloor: true,
    otherTitleMonthlyNet: 0,
  });
  assert.equal(highSp32Res.comparison.flat815.secondParentMonthlyNet30, expected32Calc.net);

  const highSp0Input = buildBaseM3Input();
  highSp0Input.useSeparateSecondParentBasis = true;
  highSp0Input.secondParentMonthlyBase = 50000;
  highSp0Input.secondParentPitRate = 0;
  const highSp0Res = calculateMaternityBenefit(highSp0Input);
  const pureSp0Month = highSp0Res.comparison.flat815.schedule.find((r) => r.monthKey === '2027-09');
  assert.ok(pureSp0Month);
  assert.equal(pureSp0Month.pit, 0);
  assert.equal(pureSp0Month.net, expected30Gross);
  assert.equal(highSp0Res.comparison.flat815.secondParentMonthlyNet30, expected30Gross);
});

test('Proces 2 / M3: syncContributionPeriods aktualizuje minStatutoryBase (i dopasowane baseAmount) dla okresów 0590', () => {
  const periods = [
    {
      id: 'p-min',
      fromMonth: '2026-01',
      toMonth: '2026-06',
      code: '0590' as const,
      hasSickness: true,
      baseAmount: 2500,
      minStatutoryBase: 2500,
    },
    {
      id: 'p-custom',
      fromMonth: '2026-07',
      toMonth: '2026-09',
      code: '0590' as const,
      hasSickness: true,
      baseAmount: 6000,
      minStatutoryBase: 2500,
    },
  ];
  const synced = syncContributionPeriods(periods, {
    jdgStartDate: '2025-01-01',
    sicknessStartDate: '2025-01-01',
    hasVoluntarySickness: true,
    insuranceCode: '0590',
    individualMinBase0590: 3200,
    referenceDateISO: '2026-10-15',
  });

  assert.equal(synced[0]?.minStatutoryBase, 3200);
  assert.equal(synced[0]?.baseAmount, 3200);
  assert.equal(synced[1]?.minStatutoryBase, 3200);
  assert.equal(synced[1]?.baseAmount, 6000);
});

test('M1.4: roczny limit 85 528 zł (0% PIT) matki wyłącza 9 tyg. drugiego rodzica i zachowuje brutto matki w miesiącu przejściowym', () => {
  const buildInputWithBase = (monthlyBase: number) => {
    const base = createDefaultSurveyInput();
    base.jdgStartDate = '2024-01-01';
    base.sicknessStartDate = '2024-01-01';
    base.hasVoluntarySickness = true;
    base.insuranceCode = '0510';
    base.expectedBirthDate = '2025-11-15';
    base.plannedL4Date = '';
    base.childrenCount = 1;
    base.activeVariant = 'flat815';
    base.pitRate = 0;
    base.selectedVariants = {
      ...base.selectedVariants,
      l4Pregnancy: false,
      secondParent9Weeks: true,
    };
    base.useSeparateSecondParentBasis = false;
    base.contributionPeriods = [];
    base.monthlyBases = generateLast12Months('2025-11-15', {
      hasVoluntarySickness: true,
      sicknessStartDate: '2024-01-01',
      insuranceCode: '0510',
    }).map((m) => ({
      ...m,
      hasSickness: true,
      monthStatus: 'full',
      baseAmount: monthlyBase,
    }));
    return base;
  };

  // 1. Brutto samej matki w 2026 r. ≈ 80 255 zł (< 85 528 zł), ale z 9 tyg. 2. rodzica (od 2026-11-14) łącznie w 2026 r. > 85 528 zł
  const resUnderCap = calculateMaternityBenefit(buildInputWithBase(10800));
  const combined2026Gross = round2(
    resUnderCap.selected.schedule
      .filter((r) => r.monthKey.startsWith('2026-'))
      .reduce((sum, r) => sum + r.gross, 0)
  );
  const transitionNov2026 = resUnderCap.selected.schedule.find((r) => r.monthKey === '2026-11');
  assert.ok(transitionNov2026 && transitionNov2026.includesSecondParent);
  assert.ok(
    combined2026Gross > 85528,
    `Oczekiwano łącznego brutto 2026 > 85 528 zł (z 2. rodzicem), otrzymano ${combined2026Gross}`
  );
  assert.ok(
    !resUnderCap.basis.warnings.some((w) => w.includes('przekroczenie rocznego limitu 85 528 zł')),
    'Wypłata 9 tyg. drugiego rodzica nie może wywoływać ostrzeżenia o przekroczeniu rocznego limitu 85 528 zł u matki'
  );

  // 2. Miesiąc przejściowy (2026-11): bez niego matka ma w 2026 r. ≈ 82 664 zł (< 85 528 zł), a z własnymi 13 dniami w 2026-11 ≈ 86 199 zł (> 85 528 zł)
  const resOverCapWithTransition = calculateMaternityBenefit(buildInputWithBase(11600));
  assert.ok(
    resOverCapWithTransition.basis.warnings.some(
      (w) => w.includes('przekroczenie rocznego limitu 85 528 zł') && w.includes('2026 r.')
    ),
    'Brutto matki z miesiąca przejściowego (z 2. rodzicem) musi pozostać wliczone do jej rocznego limitu 85 528 zł'
  );
});

test('BUG-04: niepoprawna podstawa baseAmount: NaN jest bezpiecznie normalizowana do 0 i nie propaguje NaN do wyniku', () => {
  const input = createDefaultSurveyInput();
  input.monthlyBases = input.monthlyBases.map((m, idx) =>
    idx === 0 ? { ...m, baseAmount: Number.NaN } : m
  );

  const result = calculateMaternityBenefit(input);
  assert.equal(Number.isFinite(result.basis.allowanceBasis), true);
  assert.equal(Number.isFinite(result.basis.dailyGross100), true);
  assert.equal(Number.isFinite(result.selected.totalPrimaryNet), true);
  assert.equal(Number.isFinite(result.selected.phase1MonthlyNet30), true);
  assert.ok(result.selected.schedule.every((row) => Number.isFinite(row.net)));
});

