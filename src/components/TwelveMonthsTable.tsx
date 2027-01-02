import React, { useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CalendarRange, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  ContributionPeriod,
  InsuranceCode,
  INSURANCE_CODE_META,
  MAX_ALLOWED_YEAR,
  MIN_ALLOWED_YEAR,
  MonthlyBaseEntry,
  MonthStatus,
  analyzeContributionPeriods,
  deduct1371,
  formatPLN,
  generateLast12Months,
  getDefaultMinBaseForCode,
  getEarliestPeriodMonth,
  getLatestConfiguredYear,
  getReferenceBasesForYear,
  getWindowMonthBounds,
  isMonthKeyInAllowedRange,
  round2,
  sanitizeMoneyInput,
} from '../utils/maternityCalculator';
import { FieldInfoButton } from './FieldInfoButton';
import { MonthPicker } from './ui/MonthPicker';

interface TwelveMonthsTableProps {
  entries: MonthlyBaseEntry[];
  contributionPeriods: ContributionPeriod[];
  insuranceCode: InsuranceCode;
  hasVoluntarySickness: boolean;
  jdgStartDate: string;
  sicknessStartDate: string;
  declaredAtLeast60Always: boolean;
  individualMinBase0590: number;
  referenceDateISO: string;
  onChangeEntries: (entries: MonthlyBaseEntry[]) => void;
  onChangePeriods: (periods: ContributionPeriod[]) => void;
}

const INSURANCE_CODES: InsuranceCode[] = ['0510', '0570', '0590', '0540', 'other'];

export const TwelveMonthsTable: React.FC<TwelveMonthsTableProps> = ({
  entries,
  contributionPeriods,
  insuranceCode,
  hasVoluntarySickness,
  jdgStartDate,
  sicknessStartDate,
  declaredAtLeast60Always,
  individualMinBase0590,
  referenceDateISO,
  onChangeEntries,
  onChangePeriods,
}) => {
  const defaultYear = useMemo(() => {
    const parsedYear = Number(referenceDateISO.slice(0, 4));
    return Number.isFinite(parsedYear) && parsedYear >= MIN_ALLOWED_YEAR && parsedYear <= MAX_ALLOWED_YEAR
      ? parsedYear
      : getLatestConfiguredYear();
  }, [referenceDateISO]);

  const [bulkAmount, setBulkAmount] = useState<string>(() => {
    const covered = entries.find((item) => item.hasSickness);
    return covered ? String(covered.baseAmount) : String(getReferenceBasesForYear(defaultYear).full60);
  });
  const [periodsFeedback, setPeriodsFeedback] = useState<{
    text: string;
    tone: 'info' | 'warning';
  } | null>(null);

  const coveredCount = useMemo(
    () => entries.filter((item) => item.hasSickness).length,
    [entries]
  );
  const fullCount = useMemo(
    () => entries.filter((item) => item.hasSickness && item.monthStatus === 'full').length,
    [entries]
  );
  const firstCoveredIndex = useMemo(
    () => entries.findIndex((item) => item.hasSickness),
    [entries]
  );
  const codeAllowsSickness = INSURANCE_CODE_META[insuranceCode].allowsSickness;

  const excludedHalfSummary = useMemo(() => {
    const coveredNonPartial = entries.filter(
      (item) => item.hasSickness && item.monthStatus !== 'partial'
    );
    const excludedHalf = coveredNonPartial.filter((item) => item.monthStatus === 'excluded_half');
    const zeroExcludedCount = excludedHalf.filter(
      (item) => Number.isFinite(item.baseAmount) && item.baseAmount === 0
    ).length;
    const allExcluded = coveredNonPartial.length > 0 && excludedHalf.length === coveredNonPartial.length;
    const excludedSum = excludedHalf.reduce(
      (sum, item) => sum + (Number.isFinite(item.baseAmount) ? Math.max(0, item.baseAmount) : 0),
      0
    );
    return {
      allExcluded,
      allExcludedZero: allExcluded && excludedSum <= 0,
      zeroExcludedCount,
    };
  }, [entries]);

  const handleEntryUpdate = (index: number, patch: Partial<MonthlyBaseEntry>) => {
    const next = entries.map((entry, idx) => {
      if (idx !== index) return entry;
      return { ...entry, ...patch };
    });
    onChangeEntries(next);
  };

  const minSicknessMonth = useMemo(
    () =>
      getEarliestPeriodMonth({
        jdgStartDate,
        sicknessStartDate,
        hasVoluntarySickness,
        periodHasSickness: true,
      }),
    [jdgStartDate, sicknessStartDate, hasVoluntarySickness]
  );

  const periodsAnalysis = useMemo(
    () =>
      analyzeContributionPeriods(contributionPeriods, {
        jdgStartDate,
        sicknessStartDate,
        hasVoluntarySickness,
      }),
    [contributionPeriods, jdgStartDate, sicknessStartDate, hasVoluntarySickness]
  );

  const periodErrorMessages = useMemo(() => {
    const messages: string[] = [];
    if (periodsAnalysis.invalidMonthPeriods.length > 0) {
      messages.push(
        `W co najmniej jednym okresie brakuje prawidłowego miesiąca „Od” lub „Do” (wymagany format RRRR-MM w latach ${MIN_ALLOWED_YEAR}–${MAX_ALLOWED_YEAR}).`
      );
    }
    if (periodsAnalysis.reversedPeriods.length > 0) {
      messages.push(
        'W co najmniej jednym okresie miesiąc początkowy („Od”) jest późniejszy niż końcowy („Do”).'
      );
    }
    if (periodsAnalysis.overlappingPair) {
      const [a, b] = periodsAnalysis.overlappingPair;
      messages.push(
        `Okresy składek nakładają się na siebie (${a.fromMonth}–${a.toMonth} oraz ${b.fromMonth}–${b.toMonth}) — ustaw rozłączne zakresy.`
      );
    }
    if (periodsAnalysis.beforeStartPeriod) {
      messages.push(
        `Co najmniej jeden okres składek zaczyna się wcześniej (${periodsAnalysis.beforeStartPeriod.period.fromMonth}) niż miesiąc z Kroku 1 (${periodsAnalysis.beforeStartPeriod.earliest}).`
      );
    }
    if (periodsAnalysis.code0540WithSicknessPeriods.length > 0) {
      messages.push(
        'Kod 05 40 (Ulga na start) wyklucza dobrowolne chorobowe — odznacz chorobowe lub zmień kod.'
      );
    }
    if (periodsAnalysis.invalidBasePeriods.length > 0) {
      messages.push(
        'W okresie z włączonym chorobowym podstawa musi być większa od 0 zł (i nieujemna).'
      );
    }
    return messages;
  }, [periodsAnalysis]);

  const handleApplyBulkAmount = () => {
    const trimmed = bulkAmount.trim();
    if (!trimmed) return;
    const numeric = Number(trimmed.replace(',', '.'));
    if (!Number.isFinite(numeric) || numeric < 0) return;
    const rounded = sanitizeMoneyInput(numeric);
    const next = entries.map((entry) =>
      entry.hasSickness ? { ...entry, baseAmount: rounded } : entry
    );
    onChangeEntries(next);
    if (contributionPeriods.length === 1 && contributionPeriods[0]) {
      const single = contributionPeriods[0];
      onChangePeriods([
        {
          ...single,
          baseAmount: single.hasSickness ? rounded : 0,
        },
      ]);
    }
  };

  const handleResetToMinimum = () => {
    const defaultMin = getDefaultMinBaseForCode(insuranceCode, defaultYear, {
      declaredAtLeast60Always,
      individualMinBase0590,
    });
    const next = entries.map((entry) => {
      const year = Number(entry.monthKey.slice(0, 4)) || defaultYear;
      const minBase = getDefaultMinBaseForCode(insuranceCode, year, {
        declaredAtLeast60Always,
        individualMinBase0590,
      });
      return {
        ...entry,
        minStatutoryBase: minBase,
        baseAmount: entry.hasSickness ? minBase : 0,
      };
    });
    setBulkAmount(String(defaultMin));
    onChangeEntries(next);
    if (contributionPeriods.length === 1 && contributionPeriods[0]) {
      const single = contributionPeriods[0];
      const periodYear = Number(single.fromMonth.slice(0, 4)) || defaultYear;
      const periodMin = getDefaultMinBaseForCode(single.code, periodYear, {
        declaredAtLeast60Always,
        individualMinBase0590,
      });
      onChangePeriods([
        {
          ...single,
          minStatutoryBase: periodMin,
          baseAmount: single.hasSickness ? periodMin : 0,
        },
      ]);
    }
  };

  const handleToggleAllSickness = (active: boolean) => {
    const next = entries.map((entry) => {
      const year = Number(entry.monthKey.slice(0, 4)) || defaultYear;
      const minBase =
        entry.minStatutoryBase > 0
          ? entry.minStatutoryBase
          : getDefaultMinBaseForCode(insuranceCode, year, {
              declaredAtLeast60Always,
              individualMinBase0590,
            });
      return {
        ...entry,
        hasSickness: active,
        monthStatus: active ? (entry.hasSickness ? entry.monthStatus : 'full') : 'partial',
        baseAmount: active ? (entry.baseAmount > 0 ? entry.baseAmount : minBase) : 0,
        minStatutoryBase: minBase,
      };
    });
    onChangeEntries(next);
  };

  const handleAddPeriod = () => {
    const { windowStart, windowEnd } = getWindowMonthBounds(referenceDateISO);
    const activeSickness = INSURANCE_CODE_META[insuranceCode].allowsSickness && hasVoluntarySickness;
    const minForNew = getEarliestPeriodMonth({
      jdgStartDate,
      sicknessStartDate,
      hasVoluntarySickness,
      periodHasSickness: activeSickness,
    });
    const startMonth = minForNew || entries[0]?.monthKey || windowStart;
    const endMonth = windowEnd >= startMonth ? windowEnd : startMonth;
    const startYear = Number(startMonth.slice(0, 4)) || defaultYear;
    const minBase = getDefaultMinBaseForCode(insuranceCode, startYear, {
      declaredAtLeast60Always,
      individualMinBase0590,
    });
    const newPeriod: ContributionPeriod = {
      id: `period-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fromMonth: startMonth,
      toMonth: endMonth,
      code: insuranceCode,
      hasSickness: activeSickness,
      baseAmount: activeSickness ? minBase : 0,
      minStatutoryBase: minBase,
    };
    onChangePeriods([...contributionPeriods, newPeriod]);
    setPeriodsFeedback(null);
  };

  const handleUpdatePeriod = (id: string, patch: Partial<ContributionPeriod>) => {
    let clampedMessage: string | null = null;
    const next = contributionPeriods.map((period) => {
      if (period.id !== id) return period;
      const updated = { ...period, ...patch };
      if (patch.code) {
        const year = Number(updated.fromMonth.slice(0, 4)) || defaultYear;
        const suggestedMin = getDefaultMinBaseForCode(patch.code, year, {
          declaredAtLeast60Always,
          individualMinBase0590,
        });
        updated.minStatutoryBase = suggestedMin;
        if (!INSURANCE_CODE_META[patch.code].allowsSickness) {
          updated.hasSickness = false;
          updated.baseAmount = 0;
        } else if (updated.baseAmount === 0) {
          updated.baseAmount = suggestedMin;
        }
      }

      const periodMinMonth = getEarliestPeriodMonth({
        jdgStartDate,
        sicknessStartDate,
        hasVoluntarySickness,
        periodHasSickness: updated.hasSickness,
      });

      if (periodMinMonth) {
        if (isMonthKeyInAllowedRange(updated.fromMonth) && updated.fromMonth < periodMinMonth) {
          updated.fromMonth = periodMinMonth;
          clampedMessage = `Okres składek nie może zaczynać się wcześniej niż miesiąc z Kroku 1 (${periodMinMonth}).`;
        }
        if (isMonthKeyInAllowedRange(updated.toMonth) && updated.toMonth < periodMinMonth) {
          updated.toMonth = periodMinMonth;
          clampedMessage = `Koniec okresu składek nie może być wcześniejszy niż miesiąc z Kroku 1 (${periodMinMonth}).`;
        }
        if (
          isMonthKeyInAllowedRange(updated.fromMonth) &&
          isMonthKeyInAllowedRange(updated.toMonth) &&
          updated.toMonth < updated.fromMonth
        ) {
          updated.toMonth = updated.fromMonth;
        }
      }

      return updated;
    });
    onChangePeriods(next);
    setPeriodsFeedback(clampedMessage ? { text: clampedMessage, tone: 'warning' } : null);
  };

  const handleRemovePeriod = (id: string) => {
    onChangePeriods(contributionPeriods.filter((period) => period.id !== id));
    setPeriodsFeedback(null);
  };

  const handleApplyPeriodsToTable = () => {
    if (periodsAnalysis.hasAnyError) return;
    const regenerated = generateLast12Months(referenceDateISO, {
      hasVoluntarySickness,
      sicknessStartDate,
      insuranceCode,
      declaredAtLeast60Always,
      individualMinBase0590,
      periods: contributionPeriods,
    });
    onChangeEntries(regenerated);

    const sicknessStartMonth =
      hasVoluntarySickness && sicknessStartDate.trim().length >= 7
        ? sicknessStartDate.trim().slice(0, 7)
        : '';
    const uncoveredMonths = regenerated.filter(
      (entry) =>
        entry.hasSickness &&
        (!sicknessStartMonth || entry.monthKey >= sicknessStartMonth) &&
        !contributionPeriods.some(
          (p) =>
            p.fromMonth &&
            p.toMonth &&
            p.fromMonth <= entry.monthKey &&
            entry.monthKey <= p.toMonth
        )
    );

    if (uncoveredMonths.length > 0) {
      const missingKeys = uncoveredMonths.map((entry) => entry.monthKey);
      const formattedMissing =
        missingKeys.length <= 5
          ? missingKeys.join(', ')
          : `${missingKeys.slice(0, 3).join(', ')} … ${missingKeys[missingKeys.length - 1]} (${missingKeys.length} mies.)`;
      setPeriodsFeedback({
        text: `Zastosowano okresy do tabeli 12 miesięcy. Uwaga: niepokryte miesiące (${formattedMissing}) wypełniono domyślną najniższą podstawą dla aktualnego kodu — sprawdź je w tabeli poniżej.`,
        tone: 'warning',
      });
    } else {
      setPeriodsFeedback({
        text: 'Zastosowano okresy składek do tabeli 12 miesięcy.',
        tone: 'info',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Sekcja 1: Okresy opłacania składek (zmiana kodu/podstawy w ciągu 12 mies.) */}
      <section
        id="contribution-periods-section"
        tabIndex={-1}
        className="border border-[#E1E6EF] bg-[#F3F5F8] p-4 focus:outline-none"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-[#1C244B]">
              <CalendarRange className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
              <span>Okresy opłacania składek (zmiany kodu lub podstawy)</span>
              <FieldInfoButton helpKey="contributionPeriods" />
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#69727D]">
              Jeśli w ostatnich 12 miesiącach zmieniałaś kod ZUS (np. z 05 70 na 05 10 lub 05 90)
              albo wysokość podstawy, wpisz okresy i przenieś je do tabeli (pkt 354 przykład 2).
              {minSicknessMonth && (
                <>
                  {' '}
                  Najwcześniejszy miesiąc okresu składek (wg Kroku 1):{' '}
                  <strong className="whitespace-nowrap font-mono text-[#1C244B]">
                    {minSicknessMonth}
                  </strong>
                  .
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddPeriod}
            className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#0141E4] bg-white px-3.5 py-2 text-xs font-medium text-[#0141E4] transition-colors hover:bg-[#0141E4] hover:text-white"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Dodaj okres
          </button>
        </div>

        {contributionPeriods.length > 0 && (
          <div className="mt-4 space-y-3">
            {contributionPeriods.map((period) => {
              const periodMinMonth = getEarliestPeriodMonth({
                jdgStartDate,
                sicknessStartDate,
                hasVoluntarySickness,
                periodHasSickness: period.hasSickness,
              });
              const toMinMonth =
                period.fromMonth && (!periodMinMonth || period.fromMonth >= periodMinMonth)
                  ? period.fromMonth
                  : periodMinMonth;

              const hasRowError = periodsAnalysis.errorIds.includes(period.id);

              return (
              <div
                key={period.id}
                className={`grid grid-cols-1 gap-2.5 border bg-white p-3 sm:grid-cols-12 sm:items-end ${
                  hasRowError ? 'border-red-400' : 'border-[#E1E6EF]'
                }`}
              >
                <div className="sm:col-span-3">
                  <label
                    htmlFor={`period-from-${period.id}`}
                    className="block text-xs font-medium text-[#69727D]"
                  >
                    Od (MM.RRRR)
                  </label>
                  <MonthPicker
                    id={`period-from-${period.id}`}
                    min={periodMinMonth || undefined}
                    value={period.fromMonth}
                    ariaInvalid={hasRowError && !period.fromMonth}
                    onChange={(monthKey) => handleUpdatePeriod(period.id, { fromMonth: monthKey })}
                    onBlur={(monthKey) => {
                      if (periodMinMonth && monthKey && monthKey < periodMinMonth) {
                        handleUpdatePeriod(period.id, { fromMonth: periodMinMonth });
                      }
                    }}
                    className="mt-1 w-full"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label
                    htmlFor={`period-to-${period.id}`}
                    className="block text-xs font-medium text-[#69727D]"
                  >
                    Do (MM.RRRR)
                  </label>
                  <MonthPicker
                    id={`period-to-${period.id}`}
                    min={toMinMonth || undefined}
                    value={period.toMonth}
                    ariaInvalid={
                      hasRowError &&
                      (!period.toMonth ||
                        (Boolean(period.fromMonth) && period.toMonth < period.fromMonth))
                    }
                    onChange={(monthKey) => handleUpdatePeriod(period.id, { toMonth: monthKey })}
                    onBlur={(monthKey) => {
                      if (toMinMonth && monthKey && monthKey < toMinMonth) {
                        handleUpdatePeriod(period.id, { toMonth: toMinMonth });
                      }
                    }}
                    className="mt-1 w-full"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor={`period-code-${period.id}`}
                    className="block text-xs font-medium text-[#69727D]"
                  >
                    Kod ZUS
                  </label>
                  <select
                    id={`period-code-${period.id}`}
                    value={period.code}
                    onChange={(e) =>
                      handleUpdatePeriod(period.id, { code: e.target.value as InsuranceCode })
                    }
                    className="mt-1 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-2 text-base text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
                  >
                    {INSURANCE_CODES.map((code) => (
                      <option key={code} value={code}>
                        {INSURANCE_CODE_META[code].codeLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor={`period-base-${period.id}`}
                    className="block text-xs font-medium text-[#69727D]"
                  >
                    Podstawa (zł)
                  </label>
                  <input
                    id={`period-base-${period.id}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="0.01"
                    value={round2(period.baseAmount)}
                    onWheel={(e) => e.currentTarget.blur()}
                    onChange={(e) =>
                      handleUpdatePeriod(period.id, {
                        baseAmount: sanitizeMoneyInput(e.target.value),
                      })
                    }
                    className="mt-1 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-2.5 text-right font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 sm:col-span-2 sm:justify-end">
                  <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 text-xs text-[#1F242E]">
                    <input
                      type="checkbox"
                      checked={period.hasSickness}
                      disabled={!INSURANCE_CODE_META[period.code].allowsSickness}
                      onChange={(e) =>
                        handleUpdatePeriod(period.id, { hasSickness: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#0141E4]"
                    />
                    Chorobowe
                  </label>
                  <button
                    type="button"
                    onClick={() => handleRemovePeriod(period.id)}
                    title="Usuń okres składek"
                    aria-label="Usuń okres składek"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#E1E6EF] text-[#525B66] hover:border-red-600 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              );
            })}

            {periodErrorMessages.length > 0 && (
              <div
                role="alert"
                className="space-y-1.5 border border-red-300 bg-red-50 p-3 text-xs text-red-900"
              >
                {periodErrorMessages.map((msg) => (
                  <div key={msg} className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                    <span>{msg}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={periodsAnalysis.hasAnyError}
                onClick={handleApplyPeriodsToTable}
                className="min-h-[44px] bg-[#1C244B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0141E4] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Zastosuj okresy do 12 miesięcy
              </button>
              {periodsFeedback && periodsFeedback.tone === 'info' && (
                <p className="text-xs font-medium text-[#0141E4]">{periodsFeedback.text}</p>
              )}
            </div>
            {periodsFeedback && periodsFeedback.tone === 'warning' && (
              <div
                role="status"
                className="flex items-start gap-2 border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>{periodsFeedback.text}</span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Sekcja 2: Szybkie wypełnianie tabeli 12 miesięcy */}
      <section className="border border-[#E1E6EF] bg-white p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label
                htmlFor="bulk-base-amount"
                className="block text-xs font-medium text-[#69727D]"
              >
                Ustaw jedną podstawę dla zaznaczonych miesięcy (zł)
              </label>
              <input
                id="bulk-base-amount"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={bulkAmount}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) => setBulkAmount(e.target.value)}
                className="mt-1 min-h-[44px] w-40 border border-[#E1E6EF] bg-white px-3 text-right font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyBulkAmount}
              className="min-h-[44px] bg-[#0141E4] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1C244B]"
            >
              Wypełnij zaznaczone
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetToMinimum}
              className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#E1E6EF] bg-white px-3 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Ustaw najniższe dla kodu
            </button>
            <button
              type="button"
              disabled={!codeAllowsSickness}
              onClick={() => handleToggleAllSickness(true)}
              title={
                !codeAllowsSickness
                  ? 'Kod 05 40 (Ulga na start) wyklucza dobrowolne ubezpieczenie chorobowe.'
                  : undefined
              }
              className="min-h-[44px] border border-[#E1E6EF] bg-white px-3 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-[#E1E6EF] disabled:hover:text-[#1C244B]"
            >
              Zaznacz 12/12
            </button>
            <button
              type="button"
              onClick={() => handleToggleAllSickness(false)}
              className="min-h-[44px] border border-[#E1E6EF] bg-white px-3 py-2 text-xs font-medium text-[#69727D] hover:border-[#1C244B] hover:text-[#1C244B]"
            >
              Odznacz wszystkie
            </button>
          </div>
        </div>

        <p className="mt-3 text-xs text-[#69727D]">
          Objęte chorobowym: <span className="font-mono font-medium text-[#1C244B]">{coveredCount}/12</span>
          {' · '}
          Pełne kalendarzowe (pkt 353):{' '}
          <span className="font-mono font-medium text-[#1C244B]">{fullCount}</span>
          {' · '}
          Odliczenie ustawowe: <span className="font-mono">13,71%</span> (pkt 340)
        </p>
      </section>

      {/* Legenda metodologiczna statusów i kolumny Najniższa (JDG) */}
      <section
        aria-label="Legenda statusów miesięcy ZUS"
        className="border border-[#E1E6EF] bg-[#F3F5F8] p-3.5 text-xs"
      >
        <p className="font-display text-xs font-semibold text-[#1C244B]">
          Jak oznaczać miesiące i kolumnę „Najniższa” (ZUS JDG)
        </p>
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="border border-[#E1E6EF] bg-white p-2.5">
            <p className="font-semibold text-[#1C244B]">Pełny kalendarzowy</p>
            <p className="mt-0.5 leading-relaxed text-[#69727D]">
              Ubezpieczenie trwa od 1. dnia kalendarzowego (nawet gdy 1. dzień to weekend lub
              święto) — wlicza się do średniej i mnożnika 1/12.
            </p>
          </div>
          <div className="border border-[#E1E6EF] bg-white p-2.5">
            <p className="font-semibold text-[#1C244B]">Niepełny (pkt 353)</p>
            <p className="mt-0.5 leading-relaxed text-[#69727D]">
              Przystąpienie od 2. lub kolejnego dnia — miesiąc jest wyłączany z podstawy (wyjątek:
              ciągłość ≤ 30 dni w 1. miesiącu, pkt 358/361).
            </p>
          </div>
          <div className="border border-[#E1E6EF] bg-white p-2.5">
            <p className="font-semibold text-[#1C244B]">Wyłączony &lt; 1/2 (pkt 343)</p>
            <p className="mt-0.5 leading-relaxed text-[#69727D]">
              JDG prowadzona przez mniej niż połowę dni kalendarzowych z powodu zasiłku — wyłączany
              ze średniej (zmniejsza mianownik).
            </p>
          </div>
        </div>
        <p className="mt-2.5 leading-relaxed text-[#69727D]">
          <strong className="font-semibold text-[#1C244B]">Kolumna „Najniższa (pkt 354)”:</strong>{' '}
          przy stażu krótszym niż 12 pełnych miesięcy oddziela część minimalną (wchodzącą w 100% po
          −13,71%) od nadwyżki ponad minimum (wchodzącej po 1/12 za każdy pełny miesiąc).
        </p>
      </section>

      {/* Ostrzeżenia / błędy dotyczące statusu < 1/2 mies. (pkt 343–344) */}
      {excludedHalfSummary.allExcludedZero ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 border border-red-300 bg-red-50 p-3.5 text-xs text-red-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>
            Wszystkie aktywne miesiące oznaczono jako wyłączone (&lt; ½ mies.) i suma ich podstaw
            wynosi 0 zł — wpisz faktyczne podstawy z ZUS DRA albo skoryguj statusy (pkt 344).
          </span>
        </div>
      ) : (
        (excludedHalfSummary.allExcluded || excludedHalfSummary.zeroExcludedCount > 0) && (
          <div
            role="status"
            className="space-y-2 border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950"
          >
            {excludedHalfSummary.allExcluded && (
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <span>
                  Wszystkie aktywne miesiące oznaczono jako wyłączone (&lt; ½ mies., pkt 343) —
                  zgodnie z pkt 344 ZUS nie wyłączy tych miesięcy, lecz przyjmie faktyczny przychód
                  ze wszystkich.
                </span>
              </div>
            )}
            {excludedHalfSummary.zeroExcludedCount > 0 && (
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <span>
                  W {excludedHalfSummary.zeroExcludedCount} mies. wyłączonych (&lt; ½ mies.)
                  podstawa wynosi 0 zł — to poprawne przy L4 przez cały miesiąc, a przy częściowej
                  pracy wpisz kwotę proporcjonalną z ZUS DRA.
                </span>
              </div>
            )}
          </div>
        )
      )}

      {/* Sekcja 3: Lista 12 miesięcy (responsywne wiersze — czytelne na desktopie i telefonie) */}
      <div className="space-y-2.5">
        {entries.map((entry, idx) => {
          const year = Number(entry.monthKey.slice(0, 4)) || defaultYear;
          const refYear = getReferenceBasesForYear(year);
          const exceedsCap = entry.hasSickness && entry.baseAmount > refYear.max250;
          const effectiveCapped = Math.min(entry.baseAmount, refYear.max250);
          const after1371 = entry.hasSickness ? deduct1371(effectiveCapped) : 0;

          return (
            <div
              key={entry.monthKey}
              className={`border p-3.5 transition-colors ${
                entry.hasSickness
                  ? 'border-[#E1E6EF] bg-white'
                  : 'border-[#E1E6EF] bg-[#F3F5F8]/70'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={entry.hasSickness}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      handleEntryUpdate(idx, {
                        hasSickness: checked,
                        monthStatus: checked ? 'full' : 'partial',
                        baseAmount: checked
                          ? entry.baseAmount > 0
                            ? entry.baseAmount
                            : entry.minStatutoryBase
                          : 0,
                      });
                    }}
                    className="h-4 w-4 accent-[#0141E4]"
                  />
                  <span className="font-display text-sm font-semibold text-[#1C244B]">
                    {idx + 1}. {entry.fullLabel}
                  </span>
                </label>

                <div className="text-right text-xs text-[#69727D]">
                  {entry.hasSickness ? (
                    <span>
                      Po −13,71%:{' '}
                      <strong className="font-mono tabular-nums text-[#1C244B]">
                        {formatPLN(after1371)}
                      </strong>
                    </span>
                  ) : (
                    <span>Bez chorobowego</span>
                  )}
                </div>
              </div>

              {entry.hasSickness && (
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <div className="flex items-center gap-1.5">
                      <label
                        htmlFor={`status-${entry.monthKey}`}
                        className="block text-xs text-[#69727D]"
                      >
                        Status miesiąca (pkt 343, 353)
                      </label>
                      {idx === firstCoveredIndex && <FieldInfoButton helpKey="monthStatus" />}
                    </div>
                    <select
                      id={`status-${entry.monthKey}`}
                      value={entry.monthStatus}
                      onChange={(e) =>
                        handleEntryUpdate(idx, { monthStatus: e.target.value as MonthStatus })
                      }
                      className="mt-1 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-2.5 text-base text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-xs"
                    >
                      <option value="full">Pełny kalendarzowy (od 1. dnia)</option>
                      <option value="partial">Niepełny kalendarzowy (pkt 353)</option>
                      <option value="excluded_half">Wyłączony: &lt;1/2 mies. z powodu zasiłku (pkt 343)</option>
                    </select>
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor={`base-${entry.monthKey}`}
                      className="block text-xs text-[#69727D]"
                    >
                      Zadeklarowana podstawa (zł)
                    </label>
                    <input
                      id={`base-${entry.monthKey}`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="0.01"
                      value={round2(entry.baseAmount)}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={(e) =>
                        handleEntryUpdate(idx, {
                          baseAmount: sanitizeMoneyInput(e.target.value),
                        })
                      }
                      className="mt-1 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-2.5 text-right font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <div className="flex items-center gap-1.5">
                      <label
                        htmlFor={`min-${entry.monthKey}`}
                        className="block text-xs text-[#69727D]"
                      >
                        Najniższa (pkt 354)
                      </label>
                      {idx === firstCoveredIndex && <FieldInfoButton helpKey="minStatutoryBase" />}
                    </div>
                    <input
                      id={`min-${entry.monthKey}`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="0.01"
                      value={round2(entry.minStatutoryBase)}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={(e) =>
                        handleEntryUpdate(idx, {
                          minStatutoryBase: sanitizeMoneyInput(e.target.value),
                        })
                      }
                      className="mt-1 min-h-[44px] w-full border border-[#E1E6EF] bg-[#F3F5F8] px-2.5 text-right font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:bg-white focus:outline-none sm:text-sm"
                    />
                  </div>
                </div>
              )}

              {exceedsCap && (
                <p className="mt-2 text-xs text-amber-800">
                  Kwota przekracza limit 250% prognozowanego wynagrodzenia dla {year} r. (
                  <span className="font-mono tabular-nums">{formatPLN(refYear.max250)}</span>) —
                  ZUS ograniczy podstawę w tym miesiącu do limitu (pkt 346).
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
