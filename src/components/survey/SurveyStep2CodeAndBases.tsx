import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  FileText,
  SlidersHorizontal,
  Table2,
} from 'lucide-react';
import {
  InsuranceCode,
  INSURANCE_CODE_META,
  SurveyCalculatorInput,
  ValidationIssue,
  formatPLN,
  getLatestConfiguredYear,
  getReferenceBasesForYear,
  sanitizeMoneyInput,
} from '../../utils/maternityCalculator';
import {
  countActiveDrawerExceptions,
  formatDrawerExceptionLabel,
} from '../../utils/drawerExceptionCounts';
import { FieldInfoButton } from '../FieldInfoButton';

const INSURANCE_CODE_LIST: InsuranceCode[] = ['0510', '0570', '0590', '0540', 'other'];

export interface SurveyStep2CodeAndBasesProps {
  input: SurveyCalculatorInput;
  issues: ValidationIssue[];
  stepIssues: ValidationIssue[];
  stepWarnings: ValidationIssue[];
  onUpdate: (patch: Partial<SurveyCalculatorInput>) => void;
  onQuickBaseChange: (amount: number) => void;
  onCodeChange: (code: InsuranceCode) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onOpenDrawer: (drawer: 'months' | 'specialCases' | 'leaveTax') => void;
}

export const SurveyStep2CodeAndBases: React.FC<SurveyStep2CodeAndBasesProps> = ({
  input,
  issues,
  stepIssues,
  stepWarnings,
  onUpdate,
  onQuickBaseChange,
  onCodeChange,
  onPrevStep,
  onNextStep,
  onOpenDrawer,
}) => {
  const birthYear = Number(input.expectedBirthDate.slice(0, 4)) || getLatestConfiguredYear();
  const yearRef = getReferenceBasesForYear(birthYear);

  const coveredMonths = input.monthlyBases.filter((m) => m.hasSickness);
  const coveredYears = Array.from(
    new Set(coveredMonths.map((m) => m.monthKey.slice(0, 4)).filter(Boolean))
  ).sort();
  const hasMixedYears = coveredYears.length > 1;
  const hasVaryingBases = new Set(coveredMonths.map((m) => m.baseAmount)).size > 1;
  const showMixedBaseExplanation =
    input.hasVoluntarySickness &&
    input.insuranceCode !== '0540' &&
    coveredMonths.length > 1 &&
    (hasMixedYears || hasVaryingBases);
  const averageDeclared =
    coveredMonths.length > 0
      ? Math.round(
          (coveredMonths.reduce((sum, item) => sum + item.baseAmount, 0) / coveredMonths.length) *
            100
        ) / 100
      : input.hasVoluntarySickness && INSURANCE_CODE_META[input.insuranceCode].allowsSickness
        ? input.currentMonthDeclaredBase
        : 0;

  const { specialCases: specialCasesCount } = countActiveDrawerExceptions(input);

  const specialCasesSummary = (() => {
    const parts: string[] = [];
    const hasPlannedL4 = Boolean(input.plannedL4Date && input.plannedL4Date.trim().length > 0);
    if (input.hasPriorTitleContinuity) {
      parts.push(`poprzedni tytuł (${input.priorTitleFullMonths} mies.)`);
    }
    if (input.secondMonthFullIncapacityPkt360) parts.push('pkt 360 (cały 2. mies.)');
    if (input.gapType !== 'none') parts.push('przerwa w chorobowym');
    if (hasPlannedL4 && input.gapBetweenL4AndBirth !== 'none_or_under_month') {
      parts.push('przerwa L4–poród');
    }
    if (input.hasZusDebtOver1Percent) parts.push('zadłużenie ZUS > 1%');
    if (input.declaredAtLeast60Always) parts.push('pkt 355 (≥ 60%)');
    if (input.l4TitleEndedBeforeEvent) parts.push('po ustaniu tytułu');
    if (input.isRecentGraduate) parts.push('absolwent');
    if (input.isWorkCommuteAccident) parts.push('wypadek w drodze');
    return parts.length > 0 ? parts.join(' · ') : 'Standardowa sytuacja bez przerw i zaległości';
  })();

  return (
    <div className="p-5 sm:p-7">
      <div className="border-b border-[#E1E6EF] pb-4">
        <p className="text-xs font-medium text-[#0141E4]">Krok 2 z 4 · Składki i dochód</p>
        <h2 className="mt-1 font-display text-xl font-semibold text-[#1C244B] sm:text-2xl">
          Kod tytułu ubezpieczenia i podstawa składek
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#525B66]">
          Wybierz aktualny kod ZUS i wpisz zadeklarowaną miesięczną podstawę. Jeśli podstawa
          zmieniała się w ciągu 12 miesięcy lub były przerwy, otwórz okno boczne poniżej.
        </p>

        <div className="mt-3.5 flex items-start gap-2.5 border border-[#E1E6EF] border-l-4 border-l-[#0141E4] bg-[#F3F5F8] px-3.5 py-2.5 text-xs leading-relaxed text-[#1F242E]">
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
          <p>
            <strong className="font-semibold text-[#1C244B]">Co przygotować:</strong> deklaracje{' '}
            <span className="font-medium text-[#1C244B]">ZUS DRA</span> z ostatnich 12 miesięcy.
            Wpisuj <strong className="font-semibold text-[#1C244B]">podstawę wymiaru składek</strong>{' '}
            (blok IV/V, np. 6 019,80 zł w 2027 r.), a{' '}
            <strong className="font-semibold text-[#1C244B]">nie</strong> kwotę miesięcznej składki
            do zapłaty przelewem. Za miesiąc „wakacji składkowych” (art. 17a, 18d u.s.u.s.) ZUS
            wlicza najniższą podstawę dla kodu; raz zadeklarowanej wyższej podstawy nie można wstecz
            obniżyć po złożeniu deklaracji za dany miesiąc (art. 18 ust. 8a u.s.u.s.).
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        {/* Pytanie 3: Kod tytułu ubezpieczenia */}
        <fieldset id="insurance-code-group" tabIndex={-1} className="focus:outline-none">
          <div className="flex items-center gap-2">
            <legend className="font-display text-sm font-semibold text-[#1C244B]">
              Aktualny kod tytułu ubezpieczenia ZUS
            </legend>
            <FieldInfoButton helpKey="insuranceCode" />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {INSURANCE_CODE_LIST.map((code) => {
              const meta = INSURANCE_CODE_META[code];
              const active = input.insuranceCode === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => onCodeChange(code)}
                  aria-pressed={active}
                  className={`min-h-[44px] border p-3 text-left transition-colors ${
                    active
                      ? 'border-[#0141E4] bg-[#0141E4] text-white'
                      : 'border-[#E1E6EF] bg-white text-[#1C244B] hover:border-[#0141E4]'
                  }`}
                >
                  <span className="block font-mono text-sm font-semibold">{meta.codeLabel}</span>
                  <span
                    className={`mt-0.5 block text-xs ${
                      active ? 'text-white/90' : 'text-[#525B66]'
                    }`}
                  >
                    {meta.shortName}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#525B66]">
            {INSURANCE_CODE_META[input.insuranceCode].description}
          </p>

          {!input.hasVoluntarySickness && INSURANCE_CODE_META[input.insuranceCode].allowsSickness && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <span>
                W Kroku 1 wyłączono dobrowolną składkę chorobową — pole podstawy jest zablokowane.
              </span>
              <button
                type="button"
                onClick={() => onUpdate({ hasVoluntarySickness: true })}
                className="min-h-[44px] bg-[#0141E4] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C244B] sm:min-h-[36px]"
              >
                Włącz dobrowolne chorobowe
              </button>
            </div>
          )}
        </fieldset>

        {/* Szybka podstawa + średni dochód */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="flex items-center gap-2">
              <label
                htmlFor="quick-monthly-base"
                className="font-display text-sm font-semibold text-[#1C244B]"
              >
                Zadeklarowana miesięczna podstawa chorobowego (zł)
              </label>
              <FieldInfoButton helpKey="quickMonthlyBase" />
            </div>
            <input
              id="quick-monthly-base"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              disabled={!input.hasVoluntarySickness || input.insuranceCode === '0540'}
              value={averageDeclared}
              aria-invalid={
                issues.some((i) => i.fieldId === 'quick-monthly-base') ? 'true' : undefined
              }
              onWheel={(e) => e.currentTarget.blur()}
              onChange={(e) => onQuickBaseChange(sanitizeMoneyInput(e.target.value))}
              className={`mt-1.5 min-h-[44px] w-full border bg-white px-3.5 text-right font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none disabled:bg-[#F3F5F8] disabled:text-[#525B66] sm:text-sm ${
                issues.some((i) => i.fieldId === 'quick-monthly-base')
                  ? 'border-red-500'
                  : 'border-[#E1E6EF]'
              }`}
            />
            <p className="mt-1.5 text-xs text-[#525B66]">
              {input.insuranceCode === '0540' ? (
                <>
                  Kod 05 40 (Ulga na start) wyklucza dobrowolne ubezpieczenie chorobowe (brak prawa
                  do zasiłków).
                </>
              ) : input.insuranceCode === '0570' && !input.declaredAtLeast60Always ? (
                <>
                  Dla {birthYear} r. (05 70): min. 30% ={' '}
                  <span className="font-mono tabular-nums">{formatPLN(yearRef.preferential30)}</span>
                  {' · '}limit 250% ={' '}
                  <span className="font-mono tabular-nums">{formatPLN(yearRef.max250)}</span>
                </>
              ) : input.insuranceCode === '0590' && !input.declaredAtLeast60Always ? (
                <>
                  Dla {birthYear} r. (05 90):{' '}
                  {input.individualMinBase0590 > 0 ? (
                    <>
                      indywidualne min. ={' '}
                      <span className="font-mono tabular-nums">
                        {formatPLN(input.individualMinBase0590)}
                      </span>
                    </>
                  ) : (
                    <>
                      widełki 30%–60% (
                      <span className="font-mono tabular-nums">
                        {formatPLN(yearRef.preferential30)}–{formatPLN(yearRef.full60)}
                      </span>
                      )
                    </>
                  )}
                  {' · '}limit 250% ={' '}
                  <span className="font-mono tabular-nums">{formatPLN(yearRef.max250)}</span>
                </>
              ) : (
                <>
                  Dla {birthYear} r.
                  {(input.insuranceCode === '0570' || input.insuranceCode === '0590') &&
                  input.declaredAtLeast60Always
                    ? ' (pkt 355)'
                    : ''}
                  : min. 60% ={' '}
                  <span className="font-mono tabular-nums">{formatPLN(yearRef.full60)}</span>
                  {' · '}limit 250% ={' '}
                  <span className="font-mono tabular-nums">{formatPLN(yearRef.max250)}</span>
                </>
              )}
            </p>
            {showMixedBaseExplanation && (
              <p
                data-testid="mixed-year-base-note"
                className="mt-1.5 border border-[#E1E6EF] bg-[#F3F5F8] px-2.5 py-1.5 text-[11px] leading-snug text-[#1C244B]"
              >
                {hasMixedYears
                  ? `Pole pokazuje średnią z ${coveredMonths.length} mies. z różnych lat (${coveredYears[0]}–${coveredYears[coveredYears.length - 1]}) — wpisanie nowej kwoty nadpisze wszystkie miesiące.`
                  : `Pole pokazuje średnią z ${coveredMonths.length} mies. o zróżnicowanych podstawach — wpisanie nowej kwoty nadpisze wszystkie miesiące.`}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <label
                htmlFor="average-monthly-income"
                className="font-display text-sm font-semibold text-[#1C244B]"
              >
                Średniomiesięczny dochód z działalności (zł)
              </label>
              <FieldInfoButton helpKey="averageMonthlyIncome" />
            </div>
            <input
              id="average-monthly-income"
              type="number"
              inputMode="decimal"
              min={0}
              step="100"
              value={input.averageMonthlyIncome}
              onWheel={(e) => e.currentTarget.blur()}
              onChange={(e) =>
                onUpdate({ averageMonthlyIncome: sanitizeMoneyInput(e.target.value) })
              }
              className="mt-1.5 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3.5 text-right font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
            />
            <p className="mt-1.5 text-xs text-[#525B66]">
              Przychód minus koszty — służy do pokazania, jaką część dochodu zastąpi zasiłek.
            </p>
          </div>
        </div>

        {input.insuranceCode === '0590' && (
          <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-4">
            <div className="flex items-center gap-2">
              <label
                htmlFor="min-base-0590"
                className="font-display text-sm font-semibold text-[#1C244B]"
              >
                Indywidualna najniższa podstawa dla kodu 05 90 (Mały ZUS Plus, zł)
              </label>
              <FieldInfoButton helpKey="individualMinBase0590" />
            </div>
            <input
              id="min-base-0590"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              value={input.individualMinBase0590}
              aria-invalid={issues.some((i) => i.fieldId === 'min-base-0590') ? 'true' : undefined}
              onWheel={(e) => e.currentTarget.blur()}
              onChange={(e) =>
                onUpdate({ individualMinBase0590: sanitizeMoneyInput(e.target.value) })
              }
              className={`mt-1.5 min-h-[44px] w-full max-w-xs border bg-white px-3.5 text-right font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm ${
                issues.some((i) => i.fieldId === 'min-base-0590')
                  ? 'border-red-500'
                  : 'border-[#E1E6EF]'
              }`}
            />
            <p className="mt-1.5 text-xs text-[#525B66]">
              Wyliczona z dochodu za poprzedni rok (pomiędzy 30% min. wynagrodzenia a 60%
              prognozowanego wynagrodzenia — pkt 354 przykład 2).
            </p>
          </div>
        )}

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
                <div>
                  <span>{warning.message}</span>
                  {warning.legalBasis && (
                    <span className="mt-0.5 block font-mono text-[11px] opacity-85">
                      Podstawa: {warning.legalBasis}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Odnośniki do okien bocznych */}
        <div className="space-y-3 border-t border-[#E1E6EF] pt-5">
          <p className="text-xs font-medium text-[#525B66]">
            Szczegółowe dane w oknach bocznych (bez rozbudowywania formularza):
          </p>

          <button
            type="button"
            onClick={() => onOpenDrawer('months')}
            className="flex min-h-[44px] w-full items-center justify-between gap-3 border border-[#E1E6EF] bg-[#F3F5F8] p-4 text-left transition-colors hover:border-[#0141E4] hover:bg-white"
          >
            <div className="flex items-start gap-3">
              <Table2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0141E4]" aria-hidden="true" />
              <div>
                <span className="block font-display text-sm font-semibold text-[#1C244B]">
                  Edytuj 12 miesięcy i okresy składek
                </span>
                <span className="mt-0.5 block text-xs text-[#525B66]">
                  Aktywne miesiące: {coveredMonths.length}/12 · śr. podstawa{' '}
                  <span className="font-mono tabular-nums">{formatPLN(averageDeclared)}</span> ·
                  statusy pkt 343 i pkt 353
                </span>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onOpenDrawer('specialCases')}
            className="flex min-h-[44px] w-full items-center justify-between gap-3 border border-[#E1E6EF] bg-[#F3F5F8] p-4 text-left transition-colors hover:border-[#0141E4] hover:bg-white"
          >
            <div className="flex items-start gap-3">
              <SlidersHorizontal
                className="mt-0.5 h-5 w-5 shrink-0 text-[#0141E4]"
                aria-hidden="true"
              />
              <div>
                <span className="block font-display text-sm font-semibold text-[#1C244B]">
                  Przerwy, ciągłość, zadłużenie ZUS i przypadki szczególne
                </span>
                <span className="mt-0.5 block text-xs text-[#525B66]">{specialCasesSummary}</span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <span
                data-testid="step2-special-cases-count"
                className={`border px-2 py-0.5 font-mono text-[11px] font-semibold whitespace-nowrap ${
                  specialCasesCount > 0
                    ? 'border-[#0141E4]/35 bg-[#EEF3FF] text-[#0141E4]'
                    : 'border-[#E1E6EF] bg-white text-[#525B66]'
                }`}
              >
                {formatDrawerExceptionLabel(specialCasesCount)}
              </span>
              <ArrowRight className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
            </div>
          </button>
        </div>
      </div>

      {/* Nawigacja krok 2 */}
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
          <span>Dalej: Wariant i urlop</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
