import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  FileText,
  Info,
  Sparkles,
} from 'lucide-react';
import {
  SurveyCalculatorInput,
  ValidationIssue,
  isRealisticISODate,
} from '../../utils/maternityCalculator';
import {
  EXAMPLE_SCENARIO_PRESETS,
  type ExampleScenarioPreset,
} from '../../utils/exampleScenarios';
import { FieldInfoButton } from '../FieldInfoButton';
import { DatePicker } from '../ui/DatePicker';

export interface SurveyStep1DatesProps {
  input: SurveyCalculatorInput;
  issues: ValidationIssue[];
  stepIssues: ValidationIssue[];
  stepWarnings: ValidationIssue[];
  hasUnsavedChanges?: boolean;
  onUpdate: (patch: Partial<SurveyCalculatorInput>) => void;
  onLoadExample?: (preset: ExampleScenarioPreset) => void;
  onNextStep: () => void;
}

export const SurveyStep1Dates: React.FC<SurveyStep1DatesProps> = ({
  input,
  issues,
  stepIssues,
  stepWarnings,
  hasUnsavedChanges = false,
  onUpdate,
  onLoadExample,
  onNextStep,
}) => {
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [pendingPreset, setPendingPreset] = useState<ExampleScenarioPreset | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!examplesOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        event.target instanceof Node &&
        !menuContainerRef.current.contains(event.target)
      ) {
        setExamplesOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExamplesOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [examplesOpen]);

  const handleSelectPreset = (preset: ExampleScenarioPreset) => {
    setExamplesOpen(false);
    if (!onLoadExample) return;
    if (hasUnsavedChanges) {
      setPendingPreset(preset);
      return;
    }
    setPendingPreset(null);
    onLoadExample(preset);
  };

  const handleConfirmPreset = () => {
    if (!pendingPreset || !onLoadExample) return;
    const chosen = pendingPreset;
    setPendingPreset(null);
    onLoadExample(chosen);
  };

  return (
    <div className="p-5 sm:p-7">
      <div className="border-b border-[#E1E6EF] pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#0141E4]">Krok 1 z 4 · Ankieta podstawowa</p>
            <h1 className="mt-1 font-display text-xl font-semibold text-[#1C244B] sm:text-2xl">
              Działalność gospodarcza i kluczowe daty
            </h1>
          </div>

          {onLoadExample && (
            <div ref={menuContainerRef} className="relative">
              <button
                type="button"
                data-testid="load-example-trigger"
                aria-expanded={examplesOpen}
                aria-haspopup="menu"
                onClick={() => setExamplesOpen((prev) => !prev)}
                className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#E1E6EF] bg-[#F3F5F8] px-3 py-2 text-xs font-medium text-[#1C244B] transition-colors hover:border-[#0141E4] hover:bg-white hover:text-[#0141E4]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#0141E4]" aria-hidden="true" />
                <span>Wczytaj przykład</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#525B66] transition-transform ${
                    examplesOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {examplesOpen && (
                <div
                  role="menu"
                  data-testid="load-example-menu"
                  className="absolute left-0 z-30 mt-1.5 w-[min(calc(100vw-2rem),340px)] max-w-[calc(100vw-4.75rem)] border border-[#1C244B] bg-white shadow-lg sm:left-auto sm:right-0 sm:max-w-none"
                >
                  <div className="border-b border-[#E1E6EF] bg-[#F3F5F8] px-3.5 py-2">
                    <p className="font-display text-xs font-semibold text-[#1C244B]">
                      Szybkie przykłady JDG
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#525B66]">
                      Wypełniają arkusz realistycznymi danymi bez naruszania zapisanych wariantów.
                    </p>
                  </div>
                  <div className="divide-y divide-[#E1E6EF]">
                    {EXAMPLE_SCENARIO_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        role="menuitem"
                        data-testid={`example-preset-${preset.id}`}
                        onClick={() => handleSelectPreset(preset)}
                        className="block w-full px-3.5 py-2.5 text-left transition-colors hover:bg-[#F3F5F8]"
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="font-display text-xs font-semibold text-[#1C244B]">
                            {preset.title}
                          </span>
                          <span className="shrink-0 border border-[#E1E6EF] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#0141E4]">
                            {preset.shortTag}
                          </span>
                        </span>
                        <span className="mt-1 block text-[11px] leading-snug text-[#525B66]">
                          {preset.description}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <p className="mt-1.5 text-sm leading-relaxed text-[#525B66]">
          Na podstawie tych dat ustalimy okres wyczekiwania (90 dni dla L4, 0 dni dla
          macierzyńskiego) oraz właściwe 12 miesięcy do podstawy ZUS.
        </p>

        {pendingPreset && (
          <div
            role="region"
            aria-label="Potwierdzenie wczytania przykładu"
            data-testid="example-overwrite-confirm"
            className="mt-3.5 border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950"
          >
            <p className="font-semibold text-[#1C244B]">
              Wczytać przykład „{pendingPreset.title}”?
            </p>
            <p className="mt-1 leading-relaxed text-amber-950">
              Nadpisze to bieżące wpisy w formularzu i wyzeruje symbol sprawy do raportu PDF.
              Zapisane warianty oraz nazwa biura pozostaną bez zmian.
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="example-overwrite-confirm-btn"
                onClick={handleConfirmPreset}
                className="min-h-[36px] bg-[#0141E4] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1C244B]"
              >
                Nadpisz i wczytaj przykład
              </button>
              <button
                type="button"
                data-testid="example-overwrite-cancel-btn"
                onClick={() => setPendingPreset(null)}
                className="min-h-[36px] border border-[#E1E6EF] bg-white px-3.5 py-1.5 text-xs font-medium text-[#1C244B] transition-colors hover:border-[#1C244B]"
              >
                Anuluj
              </button>
            </div>
          </div>
        )}

        {!hasUnsavedChanges && (
          <div
            data-testid="example-data-notice"
            className="mt-3 flex items-start gap-2 border border-[#E1E6EF] bg-[#F3E8ED]/55 px-3 py-2 text-xs leading-relaxed text-[#1C244B]"
          >
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1C244B]" aria-hidden="true" />
            <span>
              Formularz zawiera dane przykładowe — wpisz dane klientki albo użyj przycisku «Wczytaj
              przykład».
            </span>
          </div>
        )}

        <div className="mt-3.5 flex items-start gap-2.5 border border-[#E1E6EF] border-l-4 border-l-[#0141E4] bg-[#F3F5F8] px-3.5 py-2.5 text-xs leading-relaxed text-[#1F242E]">
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
          <p>
            <strong className="font-semibold text-[#1C244B]">Co przygotować:</strong> zgłoszenie{' '}
            <span className="font-medium text-[#1C244B]">ZUS ZUA</span> (lub podgląd eZUS (PUE ZUS)
            → <em>Ubezpieczenia i płatnicy</em>) oraz kartę ciąży. Ten krok sprawdza prawo do L4 (90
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
          <DatePicker
            id="jdg-start-date"
            value={input.jdgStartDate}
            ariaInvalid={issues.some((i) => i.fieldId === 'jdg-start-date')}
            onChange={(iso) => onUpdate({ jdgStartDate: iso })}
            className="mt-1.5 w-full max-w-xs"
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
              <DatePicker
                id="sickness-start-date"
                min={isRealisticISODate(input.jdgStartDate) ? input.jdgStartDate : undefined}
                value={input.sicknessStartDate}
                ariaInvalid={issues.some((i) => i.fieldId === 'sickness-start-date')}
                onChange={(iso) => onUpdate({ sicknessStartDate: iso })}
                onBlur={(iso) => {
                  if (
                    isRealisticISODate(input.jdgStartDate) &&
                    iso &&
                    iso < input.jdgStartDate
                  ) {
                    onUpdate({ sicknessStartDate: input.jdgStartDate });
                  }
                }}
                className="mt-1.5 w-full max-w-xs"
              />
              <p className="mt-1.5 text-xs text-[#525B66]">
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
            <DatePicker
              id="expected-birth-date"
              min={isRealisticISODate(input.jdgStartDate) ? input.jdgStartDate : undefined}
              value={input.expectedBirthDate}
              ariaInvalid={issues.some((i) => i.fieldId === 'expected-birth-date')}
              onChange={(iso) => onUpdate({ expectedBirthDate: iso })}
              className="mt-1.5 w-full"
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
            <DatePicker
              id="planned-l4-date"
              allowClear
              min={isRealisticISODate(input.jdgStartDate) ? input.jdgStartDate : undefined}
              max={
                isRealisticISODate(input.expectedBirthDate)
                  ? input.expectedBirthDate
                  : undefined
              }
              value={input.plannedL4Date}
              ariaInvalid={issues.some((i) => i.fieldId === 'planned-l4-date')}
              onChange={(iso) => onUpdate({ plannedL4Date: iso })}
              className="mt-1.5 w-full"
            />
            <p className="mt-1.5 text-xs text-[#525B66]">
              Zostaw puste, jeśli nie planujesz zwolnienia lekarskiego przed porodem.
            </p>
          </div>
        </div>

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
