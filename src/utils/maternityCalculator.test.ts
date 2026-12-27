import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMaternityBenefit,
  calculateMonthlyNetFromGross,
  calculateProRatedParentalFloorPkt192,
  createDefaultSurveyInput,
  generateLast12Months,
  validateSurveyInput,
  type MonthlyBaseEntry,
} from './maternityCalculator';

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

test('PDF pkt 194–195: indywidualna stawka PIT (12%, 32%, 0%) oraz 1/12 kwoty zmniejszającej', () => {
  const r12 = calculateMonthlyNetFromGross(5000, {
    pitRate: 0.12,
    applyTaxReduction: true,
    taxReductionAmount: 300,
    applyMinimumFloor: true,
  });
  assert.equal(r12.pit, 300);
  assert.equal(r12.net, 4700);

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
  assert.equal(res.paternity2Weeks.net14Days, res.paternity2Weeks.gross14Days - res.paternity2Weeks.pit14Days);
});

test('PDF pkt 373 oraz pkt 45/52/348: przerwa w chorobowym między L4 a porodem i zdarzenie po ustaniu tytułu', () => {
  const input = createDefaultSurveyInput();
  input.gapBetweenL4AndBirth = 'sickness_gap_pkt373';
  input.l4TitleEndedBeforeEvent = true;

  const res = calculateMaternityBenefit(input);
  assert.ok(res.basis.warnings.some((w) => w.includes('373')));
  assert.ok(res.basis.warnings.some((w) => w.includes('348') || w.includes('52') || w.includes('366')));
});

