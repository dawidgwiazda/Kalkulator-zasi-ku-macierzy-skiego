import React from 'react';
import { AlertCircle, AlertTriangle, ArrowRight, FileText, X } from 'lucide-react';
import {
  SurveyCalculatorInput,
  ValidationIssue,
  isRealisticISODate,
} from '../../utils/maternityCalculator';
import { FieldInfoButton } from '../FieldInfoButton';

export interface SurveyStep1DatesProps {
  input: SurveyCalculatorInput;
  issues: ValidationIssue[];
  stepIssues: ValidationIssue[];
  stepWarnings: ValidationIssue[];
  onUpdate: (patch: Partial<SurveyCalculatorInput>) => void;
  onNextStep: () => void;
}

export const SurveyStep1Dates: React.FC<SurveyStep1DatesProps> = ({
  input,
  issues,
  stepIssues,
  stepWarnings,
  onUpdate,
  onNextStep,
}) => {
  return (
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

        <div className="mt-3.5 flex items-start gap-2.5 border border-[#E1E6EF] border-l-4 border-l-[#0141E4] bg-[#F3F5F8] px-3.5 py-2.5 text-xs leading-relaxed text-[#1F242E]">
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
          <p>
            <strong className="font-semibold text-[#1C244B]">Co przygotować:</strong> zgłoszenie{' '}
            <span className="font-medium text-[#1C244B]">ZUS ZUA</span> (lub podgląd PUE ZUS →{' '}
            <em>Ubezpieczenia i płatnicy</em>) oraz kartę ciąży. Ten krok sprawdza prawo do L4 (90
            dni wyczekiwania; na macierzyński 0 dni) i wyznacza 12-miesięczne okno podstawy ZUS.
          </p>
        </div>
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
                min={isRealisticISODate(input.jdgStartDate) ? input.jdgStartDate : undefined}
                value={input.sicknessStartDate}
                aria-invalid={
                  issues.some((i) => i.fieldId === 'sickness-start-date') ? 'true' : undefined
                }
                onChange={(e) => onUpdate({ sicknessStartDate: e.target.value })}
                onBlur={(e) => {
                  if (
                    isRealisticISODate(input.jdgStartDate) &&
                    e.target.value &&
                    e.target.value < input.jdgStartDate
                  ) {
                    onUpdate({ sicknessStartDate: input.jdgStartDate });
                  }
                }}
                className={`mt-1.5 min-h-[44px] w-full max-w-xs border bg-white px-3.5 font-mono text-base text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm ${
                  issues.some((i) => i.fieldId === 'sickness-start-date')
                    ? 'border-red-500'
                    : 'border-[#E1E6EF]'
                }`}
              />
              <p className="mt-1.5 text-xs text-[#69727D]">
                Nie może być wcześniejsza niż rozpoczęcie JDG (poprzedni tytuł ubezpieczenia
                chorobowego z przerwą ≤ 30 dni zaznacz w „Przypadkach szczególnych” — pkt 16, 356).
                Pełny miesiąc kalendarzowy liczy się wyłącznie od 1. dnia miesiąca (pkt 353).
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
              min={isRealisticISODate(input.jdgStartDate) ? input.jdgStartDate : undefined}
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
                min={isRealisticISODate(input.jdgStartDate) ? input.jdgStartDate : undefined}
                max={
                  isRealisticISODate(input.expectedBirthDate)
                    ? input.expectedBirthDate
                    : undefined
                }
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
                <span>{warning.message}</span>
              </div>
            ))}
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
  );
};
