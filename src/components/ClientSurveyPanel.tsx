import React from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  SlidersHorizontal,
  Table2,
  X,
} from 'lucide-react';
import {
  BenefitVariant,
  ChildrenCount,
  GapType,
  InsuranceCode,
  INSURANCE_CODE_META,
  L4BirthGapType,
  LeaveBasisType,
  PitRateOption,
  SurveyCalculatorInput,
  ValidationIssue,
  formatPLN,
  getReferenceBasesForYear,
  sanitizeMoneyInput,
} from '../utils/maternityCalculator';
import { FieldInfoButton } from './FieldInfoButton';

type WizardInputStep = 1 | 2 | 3;

interface ClientSurveyPanelProps {
  step: WizardInputStep;
  input: SurveyCalculatorInput;
  issues: ValidationIssue[];
  onUpdate: (patch: Partial<SurveyCalculatorInput>) => void;
  onQuickBaseChange: (amount: number) => void;
  onCodeChange: (code: InsuranceCode) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onOpenDrawer: (drawer: 'months' | 'specialCases' | 'leaveTax') => void;
}

const INSURANCE_CODE_LIST: InsuranceCode[] = ['0510', '0570', '0590', '0540', 'other'];
const CHILDREN_OPTIONS: { value: ChildrenCount; label: string }[] = [
  { value: 1, label: '1 dziecko' },
  { value: 2, label: '2 (bliźnięta)' },
  { value: 3, label: '3 (trojaczki)' },
  { value: 4, label: '4 (czworaczki)' },
  { value: 5, label: '5 lub więcej' },
];

export const ClientSurveyPanel: React.FC<ClientSurveyPanelProps> = ({
  step,
  input,
  issues,
  onUpdate,
  onQuickBaseChange,
  onCodeChange,
  onPrevStep,
  onNextStep,
  onOpenDrawer,
}) => {
  const stepIssues = issues.filter((item) => item.step === step);
  const birthYear = Number(input.expectedBirthDate.slice(0, 4)) || 2026;
  const yearRef = getReferenceBasesForYear(birthYear);

  const coveredMonths = input.monthlyBases.filter((m) => m.hasSickness);
  const averageDeclared =
    coveredMonths.length > 0
      ? Math.round(
          (coveredMonths.reduce((sum, item) => sum + item.baseAmount, 0) / coveredMonths.length) *
            100
        ) / 100
      : input.hasVoluntarySickness && INSURANCE_CODE_META[input.insuranceCode].allowsSickness
        ? input.currentMonthDeclaredBase
        : 0;

  const specialCasesSummary = (() => {
    const parts: string[] = [];
    if (input.hasPriorTitleContinuity) {
      parts.push(`poprzedni tytuł (${input.priorTitleFullMonths} mies.)`);
    }
    if (input.gapType !== 'none') parts.push('przerwa w chorobowym');
    if (input.hasZusDebtOver1Percent) parts.push('zadłużenie ZUS > 1%');
    if (input.declaredAtLeast60Always) parts.push('pkt 355 (≥ 60%)');
    if (input.l4TitleEndedBeforeEvent) parts.push('po ustaniu tytułu');
    if (input.isRecentGraduate) parts.push('absolwent');
    if (input.isWorkCommuteAccident) parts.push('wypadek w drodze');
    return parts.length > 0 ? parts.join(' · ') : 'Standardowa sytuacja bez przerw i zaległości';
  })();

  const leaveTaxSummary = (() => {
    const parts: string[] = [];
    if (input.leaveBasisType === 'adoption_foster') parts.push('przysposobienie / rodzina zastępcza');
    if (input.leaveBasisType === 'adoption_foster_age_limited') parts.push('skrócony wiekiem (9+38 tyg.)');
    if (input.maternityWeeksBeforeBirth > 0) parts.push(`${input.maternityWeeksBeforeBirth} tyg. przed porodem`);
    if (input.zaZyciem) parts.push('„Za życiem” (65/67 tyg.)');
    if (input.resignFullParental) parts.push('rezygnacja z rodzicielskiego');
    if (input.includePaternity2Weeks) parts.push('ojcowski 2 tyg.');
    parts.push(`PIT ${Math.round(input.pitRate * 100)}%`);
    parts.push(input.applyTaxReduction ? `ulga −${input.taxReductionAmount} zł` : 'bez kwoty zmniejszającej');
    if (input.otherTitleMonthlyMaternityNet > 0) {
      parts.push(`inny tytuł ${formatPLN(input.otherTitleMonthlyMaternityNet, 0)}`);
    }
    return parts.join(' · ');
  })();

  return (
    <div className="border border-[#E1E6EF] bg-white">
      {/* KROK 1: Działalność, chorobowe i daty */}
      {step === 1 && (
        <div className="p-5 sm:p-7">
          <div className="border-b border-[#E1E6EF] pb-4">
            <p className="text-xs font-medium text-[#0141E4]">Krok 1 z 4 · Ankieta podstawowa</p>
            <h1 className="mt-1 font-display text-xl font-semibold text-[#1C244B] sm:text-2xl">
              Działalność gospodarcza i kluczowe daty
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#69727D]">
              Na podstawie tych dat ustalimy okres wyczekiwania (90 dni dla L4, 0 dni dla
              macierzyńskiego) oraz właściwe 12 miesięcy do podstawy ZUS.
            </p>
          </div>

          <div className="mt-6 space-y-5">
            {/* Pytanie 1: Data rozpoczęcia JDG */}
            <div>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="jdg-start-date"
                  className="font-display text-sm font-semibold text-[#1C244B]"
                >
                  Od kiedy prowadzona jest działalność gospodarcza?
                </label>
                <FieldInfoButton helpKey="jdgStartDate" />
              </div>
              <input
                id="jdg-start-date"
                type="date"
                value={input.jdgStartDate}
                aria-invalid={issues.some((i) => i.fieldId === 'jdg-start-date') ? 'true' : undefined}
                onChange={(e) => onUpdate({ jdgStartDate: e.target.value })}
                className={`mt-1.5 min-h-[44px] w-full max-w-xs border bg-white px-3.5 font-mono text-base text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm ${
                  issues.some((i) => i.fieldId === 'jdg-start-date')
                    ? 'border-red-500'
                    : 'border-[#E1E6EF]'
                }`}
              />
            </div>

            {/* Pytanie 2: Dobrowolne chorobowe */}
            <fieldset>
              <legend className="flex items-center gap-2 font-display text-sm font-semibold text-[#1C244B]">
                <span>Czy opłacana jest dobrowolna składka na ubezpieczenie chorobowe?</span>
                <FieldInfoButton helpKey="voluntarySickness" />
              </legend>
              <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onUpdate({ hasVoluntarySickness: true })}
                  aria-pressed={input.hasVoluntarySickness}
                  className={`min-h-[44px] border px-4 py-3 text-left text-sm font-medium transition-colors ${
                    input.hasVoluntarySickness
                      ? 'border-[#0141E4] bg-[#0141E4] text-white'
                      : 'border-[#E1E6EF] bg-white text-[#1C244B] hover:border-[#0141E4]'
                  }`}
                >
                  Tak — opłacam dobrowolne chorobowe
                </button>
                <button
                  type="button"
                  onClick={() => onUpdate({ hasVoluntarySickness: false })}
                  aria-pressed={!input.hasVoluntarySickness}
                  className={`min-h-[44px] border px-4 py-3 text-left text-sm font-medium transition-colors ${
                    !input.hasVoluntarySickness
                      ? 'border-[#1C244B] bg-[#1C244B] text-white'
                      : 'border-[#E1E6EF] bg-white text-[#1C244B] hover:border-[#1C244B]'
                  }`}
                >
                  Nie — bez dobrowolnego chorobowego
                </button>
              </div>

              {input.hasVoluntarySickness ? (
                <div className="mt-3.5">
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="sickness-start-date"
                      className="text-sm font-medium text-[#1F242E]"
                    >
                      Od kiedy opłacana jest dobrowolna składka chorobowa?
                    </label>
                    <FieldInfoButton helpKey="sicknessStartDate" />
                  </div>
                  <input
                    id="sickness-start-date"
                    type="date"
                    value={input.sicknessStartDate}
                    aria-invalid={
                      issues.some((i) => i.fieldId === 'sickness-start-date') ? 'true' : undefined
                    }
                    onChange={(e) => onUpdate({ sicknessStartDate: e.target.value })}
                    className={`mt-1.5 min-h-[44px] w-full max-w-xs border bg-white px-3.5 font-mono text-base text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm ${
                      issues.some((i) => i.fieldId === 'sickness-start-date')
                        ? 'border-red-500'
                        : 'border-[#E1E6EF]'
                    }`}
                  />
                  <p className="mt-1.5 text-xs text-[#69727D]">
                    Pełny miesiąc kalendarzowy dla JDG liczy się wyłącznie od 1. dnia miesiąca
                    (nawet gdy 1. dzień to niedziela lub święto — pkt 353).
                  </p>
                </div>
              ) : (
                <p className="mt-3 border border-[#E1E6EF] bg-[#F3E8ED]/60 p-3.5 text-xs leading-relaxed text-[#1C244B]">
                  Bez dobrowolnego ubezpieczenia chorobowego w dniu porodu lub choroby ZUS nie
                  wypłaca zasiłku macierzyńskiego ani chorobowego (pkt 10, 104). Zasiłek wyniesie
                  0,00 zł.
                </p>
              )}
            </fieldset>

            {/* Pytanie 7: Daty L4 i porodu */}
            <div className="grid grid-cols-1 gap-4 border-t border-[#E1E6EF] pt-5 sm:grid-cols-2">
              <div>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="expected-birth-date"
                    className="font-display text-sm font-semibold text-[#1C244B]"
                  >
                    Przewidywany termin porodu / przyjęcia dziecka
                  </label>
                  <FieldInfoButton helpKey="expectedBirthDate" />
                </div>
                <input
                  id="expected-birth-date"
                  type="date"
                  value={input.expectedBirthDate}
                  aria-invalid={
                    issues.some((i) => i.fieldId === 'expected-birth-date') ? 'true' : undefined
                  }
                  onChange={(e) => onUpdate({ expectedBirthDate: e.target.value })}
                  className={`mt-1.5 min-h-[44px] w-full border bg-white px-3.5 font-mono text-base text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm ${
                    issues.some((i) => i.fieldId === 'expected-birth-date')
                      ? 'border-red-500'
                      : 'border-[#E1E6EF]'
                  }`}
                />
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="planned-l4-date"
                    className="font-display text-sm font-semibold text-[#1C244B]"
                  >
                    Planowane przejście na L4 w ciąży (opcjonalnie)
                  </label>
                  <FieldInfoButton helpKey="plannedL4Date" />
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    id="planned-l4-date"
                    type="date"
                    value={input.plannedL4Date}
                    aria-invalid={
                      issues.some((i) => i.fieldId === 'planned-l4-date') ? 'true' : undefined
                    }
                    onChange={(e) => onUpdate({ plannedL4Date: e.target.value })}
                    className={`min-h-[44px] w-full border bg-white px-3.5 font-mono text-base text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm ${
                      issues.some((i) => i.fieldId === 'planned-l4-date')
                        ? 'border-red-500'
                        : 'border-[#E1E6EF]'
                    }`}
                  />
                  {input.plannedL4Date && (
                    <button
                      type="button"
                      onClick={() => onUpdate({ plannedL4Date: '' })}
                      aria-label="Wyczyść datę L4"
                      className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center border border-[#E1E6EF] text-[#69727D] hover:border-[#1C244B] hover:text-[#1C244B]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-[#69727D]">
                  Zostaw puste, jeśli nie planujesz zwolnienia lekarskiego przed porodem.
                </p>
              </div>
            </div>

            {stepIssues[0] && (
              <div
                role="alert"
                className="flex items-start gap-2.5 border border-red-300 bg-red-50 p-3.5 text-xs text-red-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                <span>{stepIssues[0].message}</span>
              </div>
            )}
          </div>

          {/* Nawigacja krok 1 */}
          <div className="mt-7 flex items-center justify-end border-t border-[#E1E6EF] pt-5">
            <button
              type="button"
              onClick={onNextStep}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#0141E4] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[#1C244B] sm:w-auto"
            >
              <span>Dalej: Kod ZUS i składki</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* KROK 2: Kod ZUS, podstawy składek i dochód */}
      {step === 2 && (
        <div className="p-5 sm:p-7">
          <div className="border-b border-[#E1E6EF] pb-4">
            <p className="text-xs font-medium text-[#0141E4]">Krok 2 z 4 · Składki i dochód</p>
            <h2 className="mt-1 font-display text-xl font-semibold text-[#1C244B] sm:text-2xl">
              Kod tytułu ubezpieczenia i podstawa składek
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#69727D]">
              Wybierz aktualny kod ZUS i wpisz zadeklarowaną miesięczną podstawę. Jeśli podstawa
              zmieniała się w ciągu 12 miesięcy lub były przerwy, otwórz okno boczne poniżej.
            </p>
          </div>

          <div className="mt-6 space-y-5">
            {/* Pytanie 3: Kod tytułu ubezpieczenia */}
            <fieldset>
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
                      <span className="block font-mono text-sm font-semibold">
                        {meta.codeLabel}
                      </span>
                      <span
                        className={`mt-0.5 block text-xs ${
                          active ? 'text-white/90' : 'text-[#69727D]'
                        }`}
                      >
                        {meta.shortName}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#69727D]">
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
                    className="min-h-[36px] bg-[#0141E4] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1C244B]"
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
                  className={`mt-1.5 min-h-[44px] w-full border bg-white px-3.5 text-right font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none disabled:bg-[#F3F5F8] disabled:text-[#69727D] sm:text-sm ${
                    issues.some((i) => i.fieldId === 'quick-monthly-base')
                      ? 'border-red-500'
                      : 'border-[#E1E6EF]'
                  }`}
                />
                <p className="mt-1.5 text-xs text-[#69727D]">
                  Dla {birthYear} r.: min. 60% ={' '}
                  <span className="font-mono tabular-nums">{formatPLN(yearRef.full60)}</span>
                  {' · '}limit 250% ={' '}
                  <span className="font-mono tabular-nums">{formatPLN(yearRef.max250)}</span>
                </p>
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
                <p className="mt-1.5 text-xs text-[#69727D]">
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
                  aria-invalid={
                    issues.some((i) => i.fieldId === 'min-base-0590') ? 'true' : undefined
                  }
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
                <p className="mt-1.5 text-xs text-[#69727D]">
                  Wyliczona z dochodu za poprzedni rok (pomiędzy 30% min. wynagrodzenia a 60%
                  prognozowanego wynagrodzenia — pkt 354 przykład 2).
                </p>
              </div>
            )}

            {stepIssues[0] && (
              <div
                role="alert"
                className="flex items-start gap-2.5 border border-red-300 bg-red-50 p-3.5 text-xs text-red-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                <span>{stepIssues[0].message}</span>
              </div>
            )}

            {/* Odnośniki do okien bocznych */}
            <div className="space-y-3 border-t border-[#E1E6EF] pt-5">
              <p className="text-xs font-medium text-[#69727D]">
                Szczegółowe dane w oknach bocznych (bez wydłużania formularza):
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
                    <span className="mt-0.5 block text-xs text-[#69727D]">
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
                    <span className="mt-0.5 block text-xs text-[#69727D]">
                      {specialCasesSummary}
                    </span>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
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
      )}

      {/* KROK 3: Wariant wypłaty, liczba dzieci, porównania */}
      {step === 3 && (
        <div className="p-5 sm:p-7">
          <div className="border-b border-[#E1E6EF] pb-4">
            <p className="text-xs font-medium text-[#0141E4]">Krok 3 z 4 · Wariant i urlop</p>
            <h2 className="mt-1 font-display text-xl font-semibold text-[#1C244B] sm:text-2xl">
              Wariant wypłaty zasiłku i liczba dzieci
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#69727D]">
              Wybierz preferowany sposób wypłaty (81,5% lub 100% + 70%) oraz liczbę dzieci. W
              wyniku i tak pokażemy porównanie obu wariantów obok siebie.
            </p>
          </div>

          <div className="mt-6 space-y-5">
            {/* Wariant główny */}
            <fieldset>
              <div className="flex items-center gap-2">
                <legend className="font-display text-sm font-semibold text-[#1C244B]">
                  Główny wariant wypłaty zasiłku (pkt 168–171)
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
                      <span className="block font-display text-sm font-semibold">
                        {option.title}
                      </span>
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
            <fieldset className="border-t border-[#E1E6EF] pt-5">
              <div className="flex items-center gap-2">
                <legend className="font-display text-sm font-semibold text-[#1C244B]">
                  Jakie elementy uwzględnić w raporcie i porównaniu?
                </legend>
                <FieldInfoButton helpKey="secondParent9Weeks" />
              </div>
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

                <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 border border-[#E1E6EF] bg-white px-3.5 py-2.5 text-sm text-[#1F242E]">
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
              </div>
            </fieldset>

            {issues.length > 0 && (
              <div
                role="alert"
                className="flex items-start gap-2.5 border border-red-300 bg-red-50 p-3.5 text-xs text-red-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                <span>
                  Wykryto {issues.length}{' '}
                  {issues.length === 1 ? 'problem do poprawy' : 'problemy do poprawy'} — kliknij
                  „Oblicz i zobacz wynik”, aby zobaczyć dokładną listę brakujących pól.
                </span>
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
                <ArrowRight className="h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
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
      )}
    </div>
  );
};

interface DrawerSubformProps {
  input: SurveyCalculatorInput;
  onUpdate: (patch: Partial<SurveyCalculatorInput>) => void;
}

export const SpecialCasesDrawerContent: React.FC<DrawerSubformProps> = ({ input, onUpdate }) => {
  return (
    <div className="space-y-6 text-sm">
      <p className="text-xs leading-relaxed text-[#69727D]">
        Wszystkie opcje poniżej pochodzą bezpośrednio z Komentarza ZUS (sierpień 2023 r.). Zaznacz
        tylko te okoliczności, które rzeczywiście dotyczą Twojej sytuacji.
      </p>

      {/* Ciągłość z innego tytułu */}
      <section className="space-y-3 border border-[#E1E6EF] bg-[#F3F5F8] p-4">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            Poprzednie ubezpieczenie chorobowe z innego tytułu (pkt 16, 356, 358–361)
          </h3>
          <FieldInfoButton helpKey="priorTitleContinuity" />
        </div>
        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            checked={input.hasPriorTitleContinuity}
            onChange={(e) => onUpdate({ hasPriorTitleContinuity: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            Przystąpiłam do chorobowego na JDG w ciągu 30 dni od ustania poprzedniego ubezpieczenia
            chorobowego (np. umowy o pracę lub zlecenia) — dolicza się do 90 dni wyczekiwania oraz
            do liczby miesięcy przy mnożeniu 1/12 nadwyżek (pkt 16, 356, 361).
          </span>
        </label>

        {input.hasPriorTitleContinuity && (
          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prior-title-months"
                className="block text-xs font-medium text-[#1C244B]"
              >
                Pełne miesiące z poprzedniego tytułu (0–12)
              </label>
              <input
                id="prior-title-months"
                type="number"
                inputMode="numeric"
                min={0}
                max={12}
                value={input.priorTitleFullMonths}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) =>
                  onUpdate({
                    priorTitleFullMonths: Math.min(12, Math.max(0, Math.floor(Number(e.target.value) || 0))),
                  })
                }
                className="mt-1 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="current-month-declared"
                className="block text-xs font-medium text-[#1C244B]"
              >
                Uzupełniona podstawa za 1. miesiąc (pkt 359/361, zł)
              </label>
              <input
                id="current-month-declared"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={input.currentMonthDeclaredBase}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) =>
                  onUpdate({
                    currentMonthDeclaredBase: sanitizeMoneyInput(e.target.value),
                  })
                }
                className="mt-1 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-right font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
              />
            </div>
          </div>
        )}
      </section>

      {/* Przerwy w dobrowolnym ubezpieczeniu chorobowym */}
      <section className="space-y-3 border border-[#E1E6EF] bg-white p-4">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            Przerwa w dobrowolnym ubezpieczeniu chorobowym (pkt 341, 357)
          </h3>
          <FieldInfoButton helpKey="gapType" />
        </div>
        <select
          aria-label="Rodzaj przerwy w ubezpieczeniu chorobowym"
          value={input.gapType}
          onChange={(e) => onUpdate({ gapType: e.target.value as GapType })}
          className="min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-xs text-[#1F242E] focus:border-[#0141E4] focus:outline-none"
        >
          <option value="none">Brak przerwy w ubezpieczeniu chorobowym</option>
          <option value="holiday_or_sunday_only">
            Przerwa wyłącznie w niedzielę lub dzień ustawowo wolny (pkt 341 — ciągłość zachowana)
          </option>
          <option value="within_30_same_title">
            Przerwa ≤ 30 dni (wyłączenie na wniosek przy trwającej JDG — pkt 357)
          </option>
          <option value="over_30_or_title_ended">
            Przerwa &gt; 30 dni lub zawieszenie / ustanie tytułu JDG (okres liczy się od nowa)
          </option>
        </select>
      </section>

      {/* Przerwa między L4 w ciąży a porodem */}
      <section className="space-y-3 border border-[#E1E6EF] bg-white p-4">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            Przerwa między L4 w ciąży a dniem porodu (pkt 368 vs pkt 373)
          </h3>
          <FieldInfoButton helpKey="gapBetweenL4AndBirth" />
        </div>
        <select
          aria-label="Przerwa między L4 a porodem"
          value={input.gapBetweenL4AndBirth}
          onChange={(e) => onUpdate({ gapBetweenL4AndBirth: e.target.value as L4BirthGapType })}
          className="min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-xs text-[#1F242E] focus:border-[#0141E4] focus:outline-none"
        >
          <option value="none_or_under_month">
            Brak przerwy lub przerwa krótsza niż miesiąc kalendarzowy (ta sama podstawa — pkt 368)
          </option>
          <option value="sickness_gap_pkt373">
            Przerwa w dobrowolnym chorobowym między L4 a porodem (nowa podstawa — pkt 373)
          </option>
          <option value="month_or_more">
            Przerwa równa co najmniej pełnemu miesiącowi kalendarzowemu (nowa podstawa — pkt 368)
          </option>
        </select>
      </section>

      {/* Zadłużenie, pkt 355, wyjątki wyczekiwania i ustanie tytułu */}
      <section className="space-y-2.5 border border-[#E1E6EF] bg-white p-4">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            Zadłużenie ZUS, wyjątki wyczekiwania i pkt 355
          </h3>
          <FieldInfoButton helpKey="zusDebt" />
          <FieldInfoButton helpKey="rulePkt355" />
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1">
          <input
            type="checkbox"
            checked={input.hasZusDebtOver1Percent}
            onChange={(e) => onUpdate({ hasZusDebtOver1Percent: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            <strong>Zadłużenie składek ZUS &gt; 1% minimalnego wynagrodzenia</strong> w dniu
            powstania prawa (bez układu ratalnego / odroczenia) — brak prawa do zasiłku do czasu
            spłaty; przedawnienie po 6 mies. (pkt 25–30).
          </span>
        </label>

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1">
          <input
            type="checkbox"
            checked={input.declaredAtLeast60Always}
            onChange={(e) => onUpdate({ declaredAtLeast60Always: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            <strong>Zasada pkt 355 (dla 05 70 / 05 90):</strong> przez cały okres JDG (także przed
            chorobowym) deklarowałam składki społeczne od co najmniej 60% prognozowanego
            wynagrodzenia — wtedy najniższą podstawą w wzorze jest 60%, a nie 30%.
          </span>
        </label>

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1">
          <input
            type="checkbox"
            checked={input.isRecentGraduate}
            onChange={(e) => onUpdate({ isRecentGraduate: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            Absolwentka szkoły, uczelni lub szkoły doktorskiej przystępująca w ciągu 90 dni od
            ukończenia — L4 bez 90-dniowego okresu wyczekiwania (pkt 22–23).
          </span>
        </label>

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1">
          <input
            type="checkbox"
            checked={input.isWorkCommuteAccident}
            onChange={(e) => onUpdate({ isWorkCommuteAccident: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            Niezdolność wskutek wypadku w drodze do pracy lub z pracy — L4 od 1. dnia bez
            wyczekiwania (pkt 24).
          </span>
        </label>

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1">
          <input
            type="checkbox"
            checked={input.l4TitleEndedBeforeEvent}
            onChange={(e) => onUpdate({ l4TitleEndedBeforeEvent: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            Zasiłek za okres po ustaniu tytułu ubezpieczenia (np. likwidacja JDG) — dla L4 limit
            podstawy 100% przeciętnego wynagrodzenia (pkt 348), dla macierzyńskiego bez tego limitu
            (pkt 366), wymagany druk Z-10 (str. 4).
          </span>
        </label>
      </section>
    </div>
  );
};

export const LeaveTaxDrawerContent: React.FC<DrawerSubformProps> = ({ input, onUpdate }) => {
  return (
    <div className="space-y-6 text-sm">
      <p className="text-xs leading-relaxed text-[#69727D]">
        Dostosuj szczególne rodzaje urlopów oraz parametry zaliczki na podatek dochodowy PIT (pkt
        108, 122–133, 161–178, 184–203).
      </p>

      {/* Tytuł do urlopu */}
      <section className="space-y-3 border border-[#E1E6EF] bg-[#F3F5F8] p-4">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            Podstawa prawa do zasiłku macierzyńskiego
          </h3>
          <FieldInfoButton helpKey="leaveBasisType" />
        </div>
        <select
          aria-label="Podstawa prawa do urlopu"
          value={input.leaveBasisType}
          onChange={(e) => onUpdate({ leaveBasisType: e.target.value as LeaveBasisType })}
          className="min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-xs text-[#1F242E] focus:border-[#0141E4] focus:outline-none"
        >
          <option value="birth">Urodzenie dziecka (pkt 108, 129)</option>
          <option value="adoption_foster">
            Przyjęcie dziecka na wychowanie / przysposobienie — pełny wymiar (pkt 122, 131)
          </option>
          <option value="adoption_foster_age_limited">
            Przyjęcie dziecka tuż przed limitem wieku 7/10/14 lat — minimum 9 tyg. + 38 tyg. (pkt
            126, 132)
          </option>
        </select>

        {input.leaveBasisType === 'birth' && (
          <div>
            <div className="flex items-center gap-2">
              <label
                htmlFor="weeks-before-birth"
                className="text-xs font-medium text-[#1C244B]"
              >
                Tygodnie urlopu macierzyńskiego przed przewidywanym porodem (0–6 tyg., pkt 108, 172)
              </label>
              <FieldInfoButton helpKey="weeksBeforeBirth" />
            </div>
            <input
              id="weeks-before-birth"
              type="number"
              inputMode="numeric"
              min={0}
              max={6}
              value={input.maternityWeeksBeforeBirth}
              onWheel={(e) => e.currentTarget.blur()}
              onChange={(e) =>
                onUpdate({
                  maternityWeeksBeforeBirth: Math.min(
                    6,
                    Math.max(0, Math.floor(Number(e.target.value) || 0))
                  ),
                })
              }
              className="mt-1 min-h-[44px] w-28 border border-[#E1E6EF] bg-white px-3 font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
            />
          </div>
        )}
      </section>

      {/* Opcje urlopowe szczególne */}
      <section className="space-y-2.5 border border-[#E1E6EF] bg-white p-4">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            Szczególne uprawnienia urlopowe
          </h3>
          <FieldInfoButton helpKey="specialLeaves" />
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1">
          <input
            type="checkbox"
            checked={input.zaZyciem}
            onChange={(e) => onUpdate({ zaZyciem: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            <strong>Ustawa „Za życiem”</strong> (zaświadczenie z art. 4 ust. 3) — urlop rodzicielski
            wydłużony do 65 tygodni (1 dziecko), 67 tygodni (poród mnogi) lub 62 tygodni (przyjęcie
            przed limitem wieku) (pkt 130, 133).
          </span>
        </label>

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1">
          <input
            type="checkbox"
            checked={input.resignFullParental}
            onChange={(e) => onUpdate({ resignFullParental: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            <strong>Symuluj rezygnację z całego urlopu rodzicielskiego</strong> w wariancie 81,5% —
            wylicza jednorazowe wyrównanie za urlop macierzyński do 100% oraz weryfikację
            podwyższenia 1.000 zł (pkt 174–178, 200–203).
          </span>
        </label>
        {input.resignFullParental && input.activeVariant !== 'flat815' && (
          <p className="border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            Wyrównanie do 100% dotyczy wyłącznie wariantu 81,5%. Przełącz wariant na „81,5% przez
            cały okres”, aby zobaczyć kwotę dopłaty w Kroku 4.
          </p>
        )}

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1">
          <input
            type="checkbox"
            checked={input.includePaternity2Weeks}
            onChange={(e) => onUpdate({ includePaternity2Weeks: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            <strong>Symuluj urlop ojcowski (2 tygodnie / 14 dni)</strong> w wysokości 100% podstawy
            — niezależny od liczby dzieci, bez podwyższenia do 1.000 zł (pkt 161–168, 186).
          </span>
        </label>
      </section>

      {/* Podatek dochodowy PIT i równoległy tytuł */}
      <section className="space-y-4 border border-[#E1E6EF] bg-white p-4">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            Zaliczka PIT i podwyższenie do 1.000 zł (pkt 184, 193–195)
          </h3>
          <FieldInfoButton helpKey="pitAndTopUp" />
        </div>

        <div>
          <span className="block text-xs font-medium text-[#1C244B]">
            Stawka zaliczki na podatek dochodowy PIT (pkt 194)
          </span>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(
              [
                { value: 0.12 as PitRateOption, label: '12% (I próg)' },
                { value: 0.32 as PitRateOption, label: '32% (II próg)' },
                { value: 0 as PitRateOption, label: '0% (ulga)' },
              ] as const
            ).map((opt) => {
              const active = input.pitRate === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => onUpdate({ pitRate: opt.value })}
                  aria-pressed={active}
                  className={`min-h-[44px] border px-2 py-2 text-xs font-medium transition-colors ${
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

        <div className="space-y-2.5">
          <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={input.applyTaxReduction}
              onChange={(e) => onUpdate({ applyTaxReduction: e.target.checked })}
              className="mt-1 h-4 w-4 accent-[#0141E4]"
            />
            <span className="text-xs leading-relaxed text-[#1F242E]">
              Uwzględnij 1/12 kwoty zmniejszającej podatek (np. przy złożonym PIT-2 w ZUS — pkt
              195).
            </span>
          </label>

          {input.applyTaxReduction && (
            <div>
              <label
                htmlFor="tax-reduction-amount"
                className="block text-xs font-medium text-[#69727D]"
              >
                Miesięczna kwota zmniejszająca podatek (0–300 zł, domyślnie 300 zł)
              </label>
              <input
                id="tax-reduction-amount"
                type="number"
                inputMode="decimal"
                min={0}
                max={300}
                step="50"
                value={input.taxReductionAmount}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) =>
                  onUpdate({
                    taxReductionAmount: Math.min(300, Math.max(0, Number(e.target.value) || 0)),
                  })
                }
                className="mt-1 min-h-[44px] w-32 border border-[#E1E6EF] bg-white px-3 text-right font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
              />
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="other-title-net"
            className="block text-xs font-medium text-[#1C244B]"
          >
            Zasiłek macierzyński netto z innego równoległego tytułu (zł/mies., pkt 193)
          </label>
          <input
            id="other-title-net"
            type="number"
            inputMode="decimal"
            min={0}
            step="10"
            value={input.otherTitleMonthlyMaternityNet}
            onWheel={(e) => e.currentTarget.blur()}
            onChange={(e) =>
              onUpdate({
                otherTitleMonthlyMaternityNet: sanitizeMoneyInput(e.target.value),
              })
            }
            className="mt-1 min-h-[44px] w-44 border border-[#E1E6EF] bg-white px-3 text-right font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
          />
          <p className="mt-1 text-xs text-[#69727D]">
            Wpisz 0, jeśli JDG to Twój jedyny tytuł. Przy kilku tytułach ZUS sumuje kwoty netto przy
            ustalaniu dopłaty do 1.000 zł (pkt 193, 206).
          </p>
        </div>
      </section>
    </div>
  );
};
