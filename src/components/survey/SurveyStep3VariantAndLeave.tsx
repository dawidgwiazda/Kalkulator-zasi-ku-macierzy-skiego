import React from 'react';
import { AlertCircle, AlertTriangle, ArrowLeft, ArrowRight, Calendar, FileText } from 'lucide-react';
import {
  BenefitVariant,
  ChildrenCount,
  PitRateOption,
  SurveyCalculatorInput,
  ValidationIssue,
  addDaysISO,
  deduct1371,
  formatPLN,
  getLatestConfiguredYear,
  getLeaveDurations,
  getReferenceBasesForYear,
  isValidISODate,
  round2,
  sanitizeMoneyInput,
} from '../../utils/maternityCalculator';
import {
  countActiveDrawerExceptions,
  formatDrawerExceptionLabel,
} from '../../utils/drawerExceptionCounts';
import { FieldInfoButton } from '../FieldInfoButton';

const CHILDREN_OPTIONS: { value: ChildrenCount; label: string }[] = [
  { value: 1, label: '1 dziecko' },
  { value: 2, label: '2 (bliźnięta)' },
  { value: 3, label: '3 (trojaczki)' },
  { value: 4, label: '4 (czworaczki)' },
  { value: 5, label: '5 lub więcej' },
];

function formatIssuesPlural(count: number): string {
  if (count === 1) return 'problem do poprawy';
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return 'problemy do poprawy';
  }
  return 'problemów do poprawy';
}

export interface SurveyStep3VariantAndLeaveProps {
  input: SurveyCalculatorInput;
  issues: ValidationIssue[];
  stepWarnings: ValidationIssue[];
  onUpdate: (patch: Partial<SurveyCalculatorInput>) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onOpenDrawer: (drawer: 'months' | 'specialCases' | 'leaveTax') => void;
}

export const SurveyStep3VariantAndLeave: React.FC<SurveyStep3VariantAndLeaveProps> = ({
  input,
  issues,
  stepWarnings,
  onUpdate,
  onPrevStep,
  onNextStep,
  onOpenDrawer,
}) => {
  const { leaveTax: leaveTaxCount } = countActiveDrawerExceptions(input);
  const stepIssues = issues.filter((i) => i.step === 3);
  const hasPlannedL4 = Boolean(input.plannedL4Date && input.plannedL4Date.trim().length > 0);

  const spPreview = (() => {
    const fallbackYear =
      (isValidISODate(input.expectedBirthDate)
        ? Number(input.expectedBirthDate.slice(0, 4))
        : getLatestConfiguredYear()) || getLatestConfiguredYear();
    let spYear = fallbackYear;
    if (isValidISODate(input.expectedBirthDate)) {
      const durations = getLeaveDurations(
        input.childrenCount,
        input.zaZyciem,
        input.leaveBasisType
      );
      const preBirthWeeks =
        input.leaveBasisType === 'birth'
          ? Math.max(0, Math.min(6, Math.floor(Number(input.maternityWeeksBeforeBirth) || 0)))
          : 0;
      const maternityStartISO = addDaysISO(input.expectedBirthDate.trim(), -preBirthWeeks * 7);
      const spStartISO = addDaysISO(maternityStartISO, durations.totalPrimaryDays);
      spYear = Number(spStartISO.slice(0, 4)) || fallbackYear;
    }
    const max250 = getReferenceBasesForYear(spYear).max250;
    const rawBase = Number.isFinite(input.secondParentMonthlyBase)
      ? Math.max(0, input.secondParentMonthlyBase ?? 0)
      : 0;
    const capped = Math.min(rawBase, max250);
    const basisAfter1371 = deduct1371(capped);
    const daily70 = round2(round2(basisAfter1371 / 30) * 0.7);
    return { spYear, max250, basisAfter1371, daily70 };
  })();

  const leaveTaxSummary = (() => {
    const parts: string[] = [];
    if (input.leaveBasisType === 'adoption_foster') {
      parts.push('przysposobienie / rodzina zastępcza');
    }
    if (input.leaveBasisType === 'adoption_foster_age_limited') {
      parts.push('skrócony wiekiem (9+38 tyg.)');
    }
    if (input.leaveBasisType === 'birth' && input.maternityWeeksBeforeBirth > 0) {
      parts.push(`${input.maternityWeeksBeforeBirth} tyg. przed porodem`);
    }
    if (input.zaZyciem) {
      parts.push(
        input.leaveBasisType === 'adoption_foster_age_limited'
          ? '„Za życiem” (62 tyg.)'
          : '„Za życiem” (65/67 tyg.)'
      );
    }
    if (input.resignFullParental) parts.push('rezygnacja z rodzicielskiego');
    if (input.includePaternity2Weeks) parts.push('ojcowski 2 tyg.');
    if (input.pitRate === 0 && hasPlannedL4) {
      parts.push('PIT 0% macierzyński (L4: 12%)');
    } else {
      parts.push(`PIT ${Math.round(input.pitRate * 100)}% (JDG)`);
    }
    if (input.otherTitleMonthlyMaternityNet > 0) {
      parts.push(`inny tytuł ${formatPLN(input.otherTitleMonthlyMaternityNet, 0)}`);
    }
    return parts.join(' · ');
  })();

  return (
    <div className="p-5 sm:p-7">
      <div className="border-b border-[#E1E6EF] pb-4">
        <p className="text-xs font-medium text-[#0141E4]">Krok 3 z 4 · Wariant i urlop</p>
        <h2 className="mt-1 font-display text-xl font-semibold text-[#1C244B] sm:text-2xl">
          Wariant wypłaty zasiłku i liczba dzieci
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#69727D]">
          Wybierz preferowany sposób wypłaty (81,5% lub 100% + 70%) oraz liczbę dzieci. W wyniku i
          tak pokażemy porównanie obu wariantów obok siebie.
        </p>

        <div className="mt-3.5 flex items-start gap-2.5 border border-[#E1E6EF] border-l-4 border-l-[#0141E4] bg-[#F3F5F8] px-3.5 py-2.5 text-xs leading-relaxed text-[#1F242E]">
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
          <p>
            <strong className="font-semibold text-[#1C244B]">Co ustala ten krok:</strong> wariant
            wypłaty (długi wniosek o 81,5% składany do 21 dni po porodzie albo 100% + 70%) oraz
            liczba dzieci wyznaczają długość zasiłku i miesięczny harmonogram przelewów z ZUS.
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        {/* Wariant główny */}
        <fieldset>
          <div className="flex items-center gap-2">
            <legend className="font-display text-sm font-semibold text-[#1C244B]">
              Główny wariant wypłaty zasiłku (pkt 168, 170–171)
            </legend>
            <FieldInfoButton helpKey="activeVariant" />
          </div>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              [
                {
                  value: 'flat815' as BenefitVariant,
                  title: '81,5% przez cały okres',
                  desc: 'Długi wniosek złożony do 21 dni po porodzie (macierzyński + rodzicielski).',
                },
                {
                  value: 'split100_70' as BenefitVariant,
                  title: '100% macierzyński + 70% rodzicielski',
                  desc: 'Oddzielne wnioski lub wniosek złożony po upływie 21 dni od porodu.',
                },
              ] as const
            ).map((option) => {
              const active = input.activeVariant === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onUpdate({ activeVariant: option.value })}
                  aria-pressed={active}
                  className={`min-h-[44px] border p-4 text-left transition-colors ${
                    active
                      ? 'border-[#0141E4] bg-[#0141E4] text-white'
                      : 'border-[#E1E6EF] bg-white text-[#1C244B] hover:border-[#0141E4]'
                  }`}
                >
                  <span className="block font-display text-sm font-semibold">{option.title}</span>
                  <span
                    className={`mt-1 block text-xs leading-relaxed ${
                      active ? 'text-white/90' : 'text-[#69727D]'
                    }`}
                  >
                    {option.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Liczba dzieci */}
        <fieldset>
          <div className="flex items-center gap-2">
            <legend className="font-display text-sm font-semibold text-[#1C244B]">
              Liczba dzieci przy jednym porodzie / przyjęciu (pkt 108, 129)
            </legend>
            <FieldInfoButton helpKey="childrenCount" />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {CHILDREN_OPTIONS.map((option) => {
              const active = input.childrenCount === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onUpdate({ childrenCount: option.value })}
                  aria-pressed={active}
                  className={`min-h-[44px] border px-3 py-2.5 text-center text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#1C244B] bg-[#1C244B] text-white'
                      : 'border-[#E1E6EF] bg-white text-[#1C244B] hover:border-[#0141E4]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Jakie warianty uwzględnić w wyliczeniach */}
        <fieldset
          id="variant-selection-group"
          tabIndex={-1}
          className="border-t border-[#E1E6EF] pt-5 focus:outline-none"
        >
          <legend className="font-display text-sm font-semibold text-[#1C244B]">
            Jakie elementy uwzględnić w raporcie i porównaniu?
          </legend>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 border border-[#E1E6EF] bg-white px-3.5 py-2.5 text-sm text-[#1F242E]">
              <input
                type="checkbox"
                checked={input.selectedVariants.flat815}
                onChange={(e) =>
                  onUpdate({
                    selectedVariants: {
                      ...input.selectedVariants,
                      flat815: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 accent-[#0141E4]"
              />
              <span>Wariant 81,5% (wniosek do 21 dni)</span>
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 border border-[#E1E6EF] bg-white px-3.5 py-2.5 text-sm text-[#1F242E]">
              <input
                type="checkbox"
                checked={input.selectedVariants.split100_70}
                onChange={(e) =>
                  onUpdate({
                    selectedVariants: {
                      ...input.selectedVariants,
                      split100_70: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 accent-[#0141E4]"
              />
              <span>Wariant 100% + 70%</span>
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 border border-[#E1E6EF] bg-white px-3.5 py-2.5 text-sm text-[#1F242E]">
              <input
                type="checkbox"
                checked={input.selectedVariants.l4Pregnancy}
                onChange={(e) =>
                  onUpdate({
                    selectedVariants: {
                      ...input.selectedVariants,
                      l4Pregnancy: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 accent-[#0141E4]"
              />
              <span>Zasiłek chorobowy L4 w ciąży (100%)</span>
            </label>

            <div className="flex min-h-[44px] items-center justify-between gap-2 border border-[#E1E6EF] bg-white px-3.5 py-2.5 text-sm text-[#1F242E]">
              <label className="flex flex-1 cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={input.selectedVariants.secondParent9Weeks}
                  onChange={(e) =>
                    onUpdate({
                      selectedVariants: {
                        ...input.selectedVariants,
                        secondParent9Weeks: e.target.checked,
                      },
                    })
                  }
                  className="h-4 w-4 accent-[#0141E4]"
                />
                <span>9 tygodni dla drugiego rodzica (70%, pkt 170)</span>
              </label>
              <FieldInfoButton helpKey="secondParent9Weeks" />
            </div>
          </div>

          {input.selectedVariants.secondParent9Weeks && (
            <div className="mt-3 border border-[#E1E6EF] border-l-4 border-l-[#0141E4] bg-[#F3F5F8] p-4">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-medium text-[#1C244B]">
                <input
                  type="checkbox"
                  checked={Boolean(input.useSeparateSecondParentBasis)}
                  onChange={(e) =>
                    onUpdate({
                      useSeparateSecondParentBasis: e.target.checked,
                      secondParentPitRate: input.secondParentPitRate ?? 0.12,
                    })
                  }
                  className="h-4 w-4 shrink-0 accent-[#0141E4]"
                />
                <span>Inna podstawa wymiaru i stawka PIT drugiego rodzica (opcjonalnie)</span>
              </label>

              {input.useSeparateSecondParentBasis && (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="second-parent-monthly-base"
                      className="block font-display text-xs font-semibold text-[#1C244B]"
                    >
                      Miesięczna podstawa składek drugiego rodzica przed −13,71% (zł)
                    </label>
                    <input
                      id="second-parent-monthly-base"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="0.01"
                      value={input.secondParentMonthlyBase ?? 0}
                      aria-invalid={
                        issues.some((i) => i.fieldId === 'second-parent-monthly-base')
                          ? 'true'
                          : undefined
                      }
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={(e) =>
                        onUpdate({
                          secondParentMonthlyBase: sanitizeMoneyInput(e.target.value),
                        })
                      }
                      className={`mt-1.5 min-h-[44px] w-full border bg-white px-3.5 text-right font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm ${
                        issues.some((i) => i.fieldId === 'second-parent-monthly-base')
                          ? 'border-red-500'
                          : 'border-[#E1E6EF]'
                      }`}
                    />
                    <p className="mt-1.5 text-[11px] leading-snug text-[#525B66]">
                      Po limicie 250% ({spPreview.spYear} r.:{' '}
                      <span className="font-mono tabular-nums">
                        {formatPLN(spPreview.max250)}
                      </span>
                      ) i −13,71%:{' '}
                      <strong className="font-mono tabular-nums text-[#1C244B]">
                        {formatPLN(spPreview.basisAfter1371)}
                      </strong>{' '}
                      · stawka dzienna 70%:{' '}
                      <strong className="font-mono tabular-nums text-[#1C244B]">
                        {formatPLN(spPreview.daily70)}
                      </strong>
                    </p>
                  </div>

                  <div>
                    <span className="block font-display text-xs font-semibold text-[#1C244B]">
                      Stawka PIT drugiego rodzica
                    </span>
                    <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { value: 0.12 as PitRateOption, label: '12%' },
                          { value: 0.32 as PitRateOption, label: '32%' },
                          { value: 0 as PitRateOption, label: '0% (ulga)' },
                        ] as const
                      ).map((opt) => {
                        const active = (input.secondParentPitRate ?? 0.12) === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => onUpdate({ secondParentPitRate: opt.value })}
                            aria-pressed={active}
                            className={`min-h-[44px] border px-2 py-2 text-center text-xs font-medium transition-colors ${
                              active
                                ? 'border-[#0141E4] bg-[#0141E4] text-white'
                                : 'border-[#E1E6EF] bg-white text-[#1C244B] hover:border-[#0141E4]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              <p className="mt-2.5 text-xs leading-relaxed text-[#525B66]">
                Podwyższenie do 1 000 zł netto dla 9 tyg. drugiego rodzica liczone jest niezależnie
                od zasiłków matki (art. 31 ust. 3f ustawy zasiłkowej, pkt 190 Komentarza ZUS).
              </p>
            </div>
          )}
        </fieldset>

        {stepIssues.length > 0 && (
          <div
            role="alert"
            className="space-y-2 border border-red-300 bg-red-50 p-3.5 text-xs text-red-900"
          >
            {stepIssues.map((issue) => (
              <div key={issue.id} className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                <div>
                  <span>{issue.message}</span>
                  {issue.legalBasis && (
                    <span className="mt-0.5 block font-mono text-[11px] opacity-85">
                      Podstawa: {issue.legalBasis}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {issues.length > 0 && (
          <div
            role="alert"
            className="flex items-start gap-2.5 border border-red-300 bg-red-50 p-3.5 text-xs text-red-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            <span>
              Wykryto {issues.length} {formatIssuesPlural(issues.length)} — kliknij „Oblicz i
              zobacz wynik”, aby zobaczyć dokładną listę brakujących pól.
            </span>
          </div>
        )}

        {stepWarnings.length > 0 && (
          <div
            role="status"
            className="space-y-2 border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950"
          >
            {stepWarnings.map((warning) => (
              <div key={warning.id} className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <div className="flex-1">
                  <span>{warning.message}</span>
                  {warning.legalBasis && (
                    <span className="mt-0.5 block font-mono text-[11px] opacity-85">
                      Podstawa: {warning.legalBasis}
                    </span>
                  )}
                  {warning.id === 'l4-with-adoption' && (
                    <button
                      type="button"
                      onClick={() => onUpdate({ plannedL4Date: '' })}
                      className="mt-2 inline-flex min-h-[36px] items-center border border-amber-700 bg-white px-3 py-1 text-xs font-medium text-amber-950 transition-colors hover:bg-amber-900 hover:text-white"
                    >
                      Wyczyść datę L4
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Odnośnik do okna bocznego: Urlopy specjalne i podatki PIT */}
        <div className="border-t border-[#E1E6EF] pt-5">
          <button
            type="button"
            onClick={() => onOpenDrawer('leaveTax')}
            className="flex min-h-[44px] w-full items-center justify-between gap-3 border border-[#E1E6EF] bg-[#F3F5F8] p-4 text-left transition-colors hover:border-[#0141E4] hover:bg-white"
          >
            <div className="flex items-start gap-3">
              <Calendar className="mt-0.5 h-5 w-5 shrink-0 text-[#0141E4]" aria-hidden="true" />
              <div>
                <span className="block font-display text-sm font-semibold text-[#1C244B]">
                  Urlopy specjalne i podatki PIT („Za życiem”, ojcowski, stawka PIT)
                </span>
                <span className="mt-0.5 block text-xs text-[#69727D]">{leaveTaxSummary}</span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <span
                data-testid="step3-leave-tax-count"
                className={`border px-2 py-0.5 font-mono text-[11px] font-semibold whitespace-nowrap ${
                  leaveTaxCount > 0
                    ? 'border-[#0141E4]/35 bg-[#EEF3FF] text-[#0141E4]'
                    : 'border-[#E1E6EF] bg-white text-[#69727D]'
                }`}
              >
                {formatDrawerExceptionLabel(leaveTaxCount)}
              </span>
              <ArrowRight className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
            </div>
          </button>
        </div>
      </div>

      {/* Nawigacja krok 3 */}
      <div className="mt-7 flex flex-col-reverse gap-3 border-t border-[#E1E6EF] pt-5 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onPrevStep}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 border border-[#E1E6EF] bg-white px-5 py-3 text-sm font-medium text-[#1C244B] transition-colors hover:border-[#1C244B]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Wstecz</span>
        </button>
        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-[#0141E4] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[#1C244B]"
        >
          <span>Oblicz i zobacz wynik</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
