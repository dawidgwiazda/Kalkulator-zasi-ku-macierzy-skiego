import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  Calculator,
  FileCheck2,
  Lock,
  RotateCcw,
  Table2,
  Trash2,
} from 'lucide-react';
import { BasisFormulaDrawer } from './components/BasisFormulaDrawer';
import {
  ClientSurveyPanel,
  LeaveTaxDrawerContent,
  SpecialCasesDrawerContent,
} from './components/ClientSurveyPanel';
import { MonthlyScheduleTable } from './components/MonthlyScheduleTable';
import { PinLockScreen } from './components/PinLockScreen';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ResultsSummaryPanel } from './components/ResultsSummaryPanel';
import { SideDrawer } from './components/SideDrawer';
import { TwelveMonthsTable } from './components/TwelveMonthsTable';
import { ValidationModal } from './components/ValidationModal';
import { ZusDocumentsDrawer } from './components/ZusDocumentsDrawer';
import {
  InsuranceCode,
  INSURANCE_CODE_META,
  SurveyCalculatorInput,
  ValidationIssue,
  calculateMaternityBenefit,
  createDefaultSurveyInput,
  formatPLN,
  generateLast12Months,
  getDefaultMinBaseForCode,
  getEffectiveReferenceDate,
  sanitizeMoneyInput,
  validateSurveyInputDetailed,
} from './utils/maternityCalculator';
import {
  SavedScenario,
  loadSavedScenarios,
  persistSavedScenarios,
} from './utils/scenariosStorage';

type WizardStep = 1 | 2 | 3 | 4;
type DrawerKind =
  | null
  | 'months'
  | 'specialCases'
  | 'leaveTax'
  | 'formula'
  | 'schedule'
  | 'documents'
  | 'saved';

const STEP_META: { step: WizardStep; shortLabel: string; fullLabel: string }[] = [
  { step: 1, shortLabel: '1. Daty', fullLabel: '1. Działalność i daty' },
  { step: 2, shortLabel: '2. Składki', fullLabel: '2. Kod ZUS i składki' },
  { step: 3, shortLabel: '3. Wariant', fullLabel: '3. Wariant i urlop' },
  { step: 4, shortLabel: '4. Wynik', fullLabel: '4. Wynik netto' },
];

function getInitialStepFromURL(): WizardStep {
  if (typeof window === 'undefined') return 1;
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1') return 4;
  const stepParam = Number(params.get('step'));
  if (stepParam === 1 || stepParam === 2 || stepParam === 3 || stepParam === 4) {
    return stepParam;
  }
  return 1;
}

export function App() {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [input, setInput] = useState<SurveyCalculatorInput>(() => createDefaultSurveyInput());
  const [step, setStep] = useState<WizardStep>(() => getInitialStepFromURL());
  const [activeDrawer, setActiveDrawer] = useState<DrawerKind>(null);
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>(() => loadSavedScenarios());
  const [saveName, setSaveName] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [validationModalIssues, setValidationModalIssues] = useState<ValidationIssue[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  const validation = useMemo(() => validateSurveyInputDetailed(input), [input]);
  const result = useMemo(() => calculateMaternityBenefit(input), [input]);

  const referenceDateISO = useMemo(() => getEffectiveReferenceDate(input), [input]);

  const showToast = (message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
      toastTimerRef.current = null;
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isUnlocked || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('step', String(step));
    if (url.searchParams.has('autostart') && step !== 4) {
      url.searchParams.delete('autostart');
    }
    window.history.replaceState({}, '', url.toString());
  }, [step, isUnlocked]);

  const handleUpdateInput = (patch: Partial<SurveyCalculatorInput>) => {
    setInput((prev) => {
      const next: SurveyCalculatorInput = { ...prev, ...patch };

      // Synchronizacja activeVariant <-> selectedVariants, aby wybrany wariant nigdy nie był odznaczony
      if (patch.activeVariant !== undefined) {
        next.selectedVariants = {
          ...next.selectedVariants,
          [patch.activeVariant]: true,
        };
      } else if (patch.selectedVariants !== undefined) {
        if (
          next.activeVariant === 'flat815' &&
          !next.selectedVariants.flat815 &&
          next.selectedVariants.split100_70
        ) {
          next.activeVariant = 'split100_70';
        } else if (
          next.activeVariant === 'split100_70' &&
          !next.selectedVariants.split100_70 &&
          next.selectedVariants.flat815
        ) {
          next.activeVariant = 'flat815';
        }
      }

      const l4VariantChanged =
        patch.selectedVariants !== undefined &&
        patch.selectedVariants.l4Pregnancy !== prev.selectedVariants.l4Pregnancy;
      const shouldRegenerateMonths =
        patch.expectedBirthDate !== undefined ||
        patch.plannedL4Date !== undefined ||
        patch.hasVoluntarySickness !== undefined ||
        patch.sicknessStartDate !== undefined ||
        patch.declaredAtLeast60Always !== undefined ||
        patch.individualMinBase0590 !== undefined ||
        patch.gapBetweenL4AndBirth !== undefined ||
        patch.leaveBasisType !== undefined ||
        patch.maternityWeeksBeforeBirth !== undefined ||
        l4VariantChanged;

      if (shouldRegenerateMonths && !patch.monthlyBases) {
        const nextRefDate = getEffectiveReferenceDate(next);
        const preserveExisting =
          patch.hasVoluntarySickness === undefined &&
          patch.sicknessStartDate === undefined &&
          patch.declaredAtLeast60Always === undefined &&
          patch.individualMinBase0590 === undefined;

        next.monthlyBases = generateLast12Months(nextRefDate, {
          hasVoluntarySickness: next.hasVoluntarySickness,
          sicknessStartDate: next.sicknessStartDate,
          insuranceCode: next.insuranceCode,
          declaredAtLeast60Always: next.declaredAtLeast60Always,
          individualMinBase0590: next.individualMinBase0590,
          periods: next.contributionPeriods,
          existingEntries: prev.monthlyBases,
          syncMode: preserveExisting ? 'preserve_all' : 'sync_coverage_and_min',
          fallbackDeclaredBase: next.currentMonthDeclaredBase,
        });
      }

      return next;
    });
  };

  const handleCodeChange = (code: InsuranceCode) => {
    setInput((prev) => {
      const allowsSickness = INSURANCE_CODE_META[code].allowsSickness;
      const switchingFromNoSicknessCode = !INSURANCE_CODE_META[prev.insuranceCode].allowsSickness;
      const nextHasSickness = allowsSickness
        ? switchingFromNoSicknessCode
          ? true
          : prev.hasVoluntarySickness
        : false;
      const refDate = getEffectiveReferenceDate(prev);
      const year = Number(refDate.slice(0, 4)) || 2026;
      const minBase = getDefaultMinBaseForCode(code, year, {
        declaredAtLeast60Always: prev.declaredAtLeast60Always,
        individualMinBase0590: prev.individualMinBase0590,
      });

      const regenerated = generateLast12Months(refDate, {
        hasVoluntarySickness: nextHasSickness,
        sicknessStartDate: prev.sicknessStartDate,
        insuranceCode: code,
        declaredAtLeast60Always: prev.declaredAtLeast60Always,
        individualMinBase0590: prev.individualMinBase0590,
        periods: [],
      });

      return {
        ...prev,
        insuranceCode: code,
        hasVoluntarySickness: nextHasSickness,
        contributionPeriods: [],
        currentMonthDeclaredBase: nextHasSickness ? minBase : 0,
        monthlyBases: regenerated,
      };
    });
  };

  const handleQuickBaseChange = (amount: number) => {
    const safeAmount = sanitizeMoneyInput(amount);
    setInput((prev) => ({
      ...prev,
      contributionPeriods: [],
      currentMonthDeclaredBase: safeAmount,
      monthlyBases: prev.monthlyBases.map((entry) =>
        entry.hasSickness ? { ...entry, baseAmount: safeAmount } : entry
      ),
    }));
  };

  const handleResetAll = () => {
    setInput(createDefaultSurveyInput());
    setValidationModalIssues([]);
    setStep(1);
    showToast('Przywrócono domyślne dane przykładowe.');
  };

  const handleSaveScenario = (e: React.FormEvent) => {
    e.preventDefault();
    const label =
      saveName.trim() ||
      `Wariant ${INSURANCE_CODE_META[input.insuranceCode].codeLabel} · ${formatPLN(
        result.selected.phase1MonthlyNet30,
        0
      )}/mies.`;
    const newScenario: SavedScenario = {
      id: `sc-${Date.now()}`,
      label,
      createdAt: new Date().toISOString(),
      input,
      summary: {
        caseTitle: result.basis.caseTitle,
        phase1MonthlyNet30: result.selected.phase1MonthlyNet30,
        phase2MonthlyNet30: result.selected.phase2MonthlyNet30,
        totalPrimaryNet: result.selected.totalPrimaryNet,
        totalPrimaryWeeks: result.durations.totalPrimaryWeeks,
        returnToWorkDate: result.milestones.returnToWorkDate,
      },
    };
    const updated = [newScenario, ...savedScenarios].slice(0, 20);
    setSavedScenarios(updated);
    persistSavedScenarios(updated);
    setSaveName('');
    showToast(`Zapisano wariant: ${label}`);
  };

  const handleLoadScenario = (scenario: SavedScenario) => {
    setInput(scenario.input);
    setActiveDrawer(null);
    setStep(4);
    showToast(`Wczytano wariant: ${scenario.label}`);
  };

  const handleDeleteScenario = (id: string) => {
    const updated = savedScenarios.filter((item) => item.id !== id);
    setSavedScenarios(updated);
    persistSavedScenarios(updated);
  };

  const goToStep = (nextStep: WizardStep, options?: { validateCurrentStep?: boolean }) => {
    if (nextStep === 4) {
      if (!validation.isValid) {
        setValidationModalIssues(validation.issues);
        return;
      }
    } else if (options?.validateCurrentStep && step !== 4) {
      const currentStepIssues = validation.issues.filter((issue) => issue.step === step);
      if (currentStepIssues.length > 0) {
        setValidationModalIssues(currentStepIssues);
        return;
      }
    }
    setStep(nextStep);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleJumpToIssue = (issue: ValidationIssue) => {
    setValidationModalIssues([]);
    setStep(issue.step);
    setActiveDrawer(issue.drawer ?? null);
    if (issue.fieldId && typeof window !== 'undefined') {
      window.setTimeout(() => {
        const el = document.getElementById(issue.fieldId as string);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.focus();
        }
      }, 120);
    }
  };

  const activeVariantLabel =
    result.selected.variant === 'flat815'
      ? '81,5% przez cały okres'
      : '100% macierzyński + 70% rodzicielski';

  const handleLockApp = () => {
    setActiveDrawer(null);
    setIsUnlocked(false);
  };

  if (!isUnlocked) {
    return <PinLockScreen onUnlock={() => setIsUnlocked(true)} />;
  }

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-[#1F242E] flex flex-col">
      <a
        href="#main-content"
        className="no-print sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:bg-[#0141E4] focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-[#1C244B]"
      >
        Przejdź do treści kalkulatora
      </a>
      {/* 3-strefowy jednowierszowy pasek górny (max 64px wysokości na mobile) */}
      <header className="no-print sticky top-0 z-30 h-16 border-b border-[#E1E6EF] bg-white">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4 md:gap-8 md:px-6">
          {/* Strefa 1: Marka */}
          <button
            type="button"
            onClick={() => goToStep(1)}
            className="flex min-h-[44px] min-w-0 items-center gap-2 text-left sm:gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-[#1C244B] font-display text-sm font-semibold text-white">
              KM
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-display text-sm font-semibold text-[#1C244B] sm:text-base">
                Kalkulator Macierzyński
              </span>
              <span className="hidden truncate text-[11px] text-[#69727D] sm:block">
                jednazmam.pl · Komentarz ZUS 2023
              </span>
            </span>
          </button>

          {/* Strefa 2: Szybkie okna boczne (desktop) */}
          <nav
            aria-label="Szybkie okna boczne"
            className="hidden items-center gap-6 md:flex"
          >
            <button
              type="button"
              onClick={() => setActiveDrawer('months')}
              className="min-h-[44px] whitespace-nowrap text-sm font-medium text-[#1C244B] transition-colors hover:text-[#0141E4]"
            >
              12 miesięcy
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('documents')}
              className="min-h-[44px] whitespace-nowrap text-sm font-medium text-[#1C244B] transition-colors hover:text-[#0141E4]"
            >
              Dokumenty ZUS
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('saved')}
              className="min-h-[44px] whitespace-nowrap text-sm font-medium text-[#1C244B] transition-colors hover:text-[#0141E4]"
            >
              Zapisane ({savedScenarios.length})
            </button>
          </nav>

          {/* Strefa 3: Główna akcja */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleLockApp}
              aria-label="Zablokuj aplikację kodem PIN"
              title="Zablokuj aplikację"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 border border-[#E1E6EF] bg-white px-2.5 text-xs font-medium text-[#1C244B] transition-colors hover:border-[#0141E4] hover:text-[#0141E4] sm:px-3"
            >
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Zablokuj</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('saved')}
              aria-label={`Zapisz lub przeglądaj zapisane warianty (${savedScenarios.length})`}
              className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap bg-[#0141E4] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1C244B] sm:px-4 sm:text-sm"
            >
              <BookmarkPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Zapisz</span>
            </button>
          </div>
        </div>
      </header>

      {/* Pasek postępu 4 podstron (niesticky — na mobile nie zabiera miejsca na stałe) */}
      <nav
        aria-label="Kroki kalkulatora"
        className="no-print border-b border-[#E1E6EF] bg-white"
      >
        <div className="mx-auto grid max-w-6xl grid-cols-4 divide-x divide-[#E1E6EF]">
          {STEP_META.map((item) => {
            const isCurrent = step === item.step;
            const isCompleted = step > item.step;
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => goToStep(item.step)}
                aria-current={isCurrent ? 'step' : undefined}
                className={`min-h-[44px] px-2 py-3 text-center text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0141E4] sm:px-4 sm:text-sm ${
                  isCurrent
                    ? 'border-b-2 border-[#0141E4] bg-[#F3F5F8] font-semibold text-[#0141E4]'
                    : isCompleted
                      ? 'bg-white text-[#1C244B] hover:bg-[#F3F5F8]'
                      : 'bg-white text-[#69727D] hover:bg-[#F3F5F8] hover:text-[#1C244B]'
                }`}
              >
                <span className="sm:hidden">{item.shortLabel}</span>
                <span className="hidden sm:inline">{item.fullLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Powiadomienie toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-40 border border-[#1C244B] bg-[#1C244B] px-4 py-3 text-xs font-medium text-white shadow-lg"
        >
          {toastMessage}
        </div>
      )}

      {/* Główna treść aktywnej podstrony */}
      <main
        id="main-content"
        tabIndex={-1}
        className="no-print mx-auto w-full max-w-6xl flex-1 px-4 py-6 focus:outline-none sm:px-6 sm:py-8"
      >
        {step !== 4 ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* Lewa kolumna: aktywny krok ankiety */}
            <div className="lg:col-span-7">
              <ClientSurveyPanel
                step={step}
                input={input}
                issues={validation.issues}
                onUpdate={handleUpdateInput}
                onQuickBaseChange={handleQuickBaseChange}
                onCodeChange={handleCodeChange}
                onPrevStep={() => goToStep((step - 1) as WizardStep)}
                onNextStep={() => goToStep((step + 1) as WizardStep, { validateCurrentStep: true })}
                onOpenDrawer={(drawer) => setActiveDrawer(drawer)}
              />
            </div>

            {/* Prawa kolumna (desktop sticky / mobile pod krokiem): podgląd netto na żywo */}
            <aside
              aria-label="Podgląd wyniku na żywo"
              className="space-y-4 lg:sticky lg:top-24 lg:col-span-5"
            >
              <div className="border border-[#1C244B] bg-[#1C244B] p-5 text-white">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[#A8C4FF]">Podgląd na żywo po PIT</p>
                  <span className="font-mono text-xs text-white/75">
                    {INSURANCE_CODE_META[input.insuranceCode].codeLabel}
                  </span>
                </div>

                <div aria-live="polite" aria-atomic="true">
                  <p
                    data-testid="live-preview-monthly-net"
                    className="mt-2 whitespace-nowrap font-mono text-3xl font-semibold tabular-nums text-white"
                  >
                    {formatPLN(result.selected.phase1MonthlyNet30)}
                  </p>
                  <p className="mt-1 text-xs text-white/80">
                    miesięcznie netto (30 dni · {activeVariantLabel})
                  </p>
                </div>

                <dl className="mt-4 space-y-2 border-t border-white/15 pt-3.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-white/75">
                      Łącznie za {result.durations.totalPrimaryWeeks} tyg.
                    </dt>
                    <dd className="font-mono font-semibold tabular-nums text-white">
                      {formatPLN(result.selected.totalPrimaryNet)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-white/75">Podstawa ZUS (−13,71%)</dt>
                    <dd className="font-mono tabular-nums text-white">
                      {formatPLN(result.basis.allowanceBasis)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-white/75">L4 w ciąży (30 dni netto)</dt>
                    <dd className="font-mono tabular-nums text-white">
                      {result.l4.eligible ? formatPLN(result.l4.monthlyNet30) : '0,00 zł'}
                    </dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={() => goToStep(4)}
                  className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#0141E4] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#467FF7]"
                >
                  <span>Przejdź do pełnego wyniku</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="border border-[#E1E6EF] bg-white p-4">
                <p className="font-display text-xs font-semibold text-[#1C244B]">
                  Zastosowana reguła ZUS
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#69727D]">
                  {result.basis.caseTitle} ({result.basis.commentaryPoints})
                </p>

                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[#E1E6EF] pt-3">
                  <button
                    type="button"
                    onClick={() => setActiveDrawer('months')}
                    className="flex min-h-[44px] items-center justify-between border border-[#E1E6EF] bg-[#F3F5F8] px-3 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
                  >
                    <span className="flex items-center gap-2">
                      <Table2 className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
                      Tabela 12 miesięcy i okresy
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveDrawer('formula')}
                    className="flex min-h-[44px] items-center justify-between border border-[#E1E6EF] bg-[#F3F5F8] px-3 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
                  >
                    <span className="flex items-center gap-2">
                      <Calculator className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
                      Wzór i rozpisanie podstawy
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveDrawer('documents')}
                    className="flex min-h-[44px] items-center justify-between border border-[#E1E6EF] bg-[#F3F5F8] px-3 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
                  >
                    <span className="flex items-center gap-2">
                      <FileCheck2 className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
                      Dokumenty i terminy ZUS
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </aside>
          </div>
        ) : (
          <ResultsSummaryPanel
            input={input}
            result={result}
            onSelectVariant={(variant) => handleUpdateInput({ activeVariant: variant })}
            onBackToSurvey={(targetStep) => goToStep(targetStep ?? 1)}
            onOpenDrawer={(drawer) => setActiveDrawer(drawer)}
            onRequestSave={() => setActiveDrawer('saved')}
          />
        )}
      </main>

      {/* Stopka z instalacją PWA i źródłem prawnym */}
      <footer className="no-print mt-auto border-t border-[#E1E6EF] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="space-y-1">
            <p className="font-display text-sm font-semibold text-[#1C244B]">
              Kalkulator Macierzyński · Jedna z Mam (jednazmam.pl)
            </p>
            <p className="text-xs leading-relaxed text-[#69727D]">
              Wyliczenia oparte wyłącznie na oficjalnym Komentarzu ZUS do ustawy zasiłkowej
              (sierpień 2023 r., Załącznik Nr 994800/0200/16/2023).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#E1E6EF] bg-white px-3.5 py-2 text-xs font-medium text-[#69727D] hover:border-[#1C244B] hover:text-[#1C244B]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Wyzeruj ankietę
            </button>
            <PWAInstallButton />
          </div>
        </div>
      </footer>

      {/* Wersja do druku */}
      <section className="hidden print:block p-6 text-[#1F242E]">
        <h1 className="font-display text-xl font-bold text-[#1C244B]">
          Kalkulator Macierzyński — Raport wyliczeń (jednazmam.pl)
        </h1>
        <p className="mt-1 text-xs text-[#69727D]">
          Źródło: Komentarz ZUS do ustawy zasiłkowej (sierpień 2023 r., Nr 994800/0200/16/2023) ·{' '}
          {result.basis.caseTitle}
        </p>
        <div className="mt-4 grid grid-cols-3 gap-4 border border-[#E1E6EF] p-4 text-xs">
          <div>
            <p className="text-[#69727D]">Podstawa wymiaru (−13,71%)</p>
            <p className="font-mono text-base font-bold text-[#1C244B]">
              {formatPLN(result.basis.allowanceBasis)}
            </p>
          </div>
          <div>
            <p className="text-[#69727D]">
              {result.selected.variant === 'flat815'
                ? 'Miesięcznie netto (30 dni · 81,5%)'
                : 'Macierzyński / Rodzicielski netto (30 dni)'}
            </p>
            <p className="font-mono text-base font-bold text-[#1C244B]">
              {result.selected.variant === 'flat815'
                ? formatPLN(result.selected.phase1MonthlyNet30)
                : `${formatPLN(result.selected.phase1MonthlyNet30)} / ${formatPLN(result.selected.phase2MonthlyNet30)}`}
            </p>
          </div>
          <div>
            <p className="text-[#69727D]">
              Łącznie netto ({result.durations.totalPrimaryWeeks} tyg.)
            </p>
            <p className="font-mono text-base font-bold text-[#1C244B]">
              {formatPLN(result.selected.totalPrimaryNet)}
            </p>
          </div>
        </div>
        <div className="mt-6">
          <MonthlyScheduleTable
            rows={result.selected.schedule}
            variantLabel={activeVariantLabel}
            appliedMinimumTopUp={result.selected.appliedMinimumTopUp}
          />
        </div>
      </section>

      {/* OKNA BOCZNE (Slide-Over Drawers — leniwe renderowanie zawartości) */}
      <SideDrawer
        open={activeDrawer === 'months'}
        onClose={() => setActiveDrawer(null)}
        width="lg"
        title="Podstawa wymiaru za 12 miesięcy i okresy składek"
        subtitle="Edytuj poszczególne miesiące, zmiany kodów ZUS oraz statusy miesięcy (pkt 339–355)."
      >
        {activeDrawer === 'months' && (
          <TwelveMonthsTable
            entries={input.monthlyBases}
            contributionPeriods={input.contributionPeriods}
            insuranceCode={input.insuranceCode}
            hasVoluntarySickness={input.hasVoluntarySickness}
            sicknessStartDate={input.sicknessStartDate}
            declaredAtLeast60Always={input.declaredAtLeast60Always}
            individualMinBase0590={input.individualMinBase0590}
            referenceDateISO={referenceDateISO}
            onChangeEntries={(monthlyBases) => handleUpdateInput({ monthlyBases })}
            onChangePeriods={(contributionPeriods) => handleUpdateInput({ contributionPeriods })}
          />
        )}
      </SideDrawer>

      <SideDrawer
        open={activeDrawer === 'specialCases'}
        onClose={() => setActiveDrawer(null)}
        title="Przerwy, ciągłość, zadłużenie ZUS i przypadki szczególne"
        subtitle="Wszystkie wyjątkowe sytuacje z Komentarza ZUS (pkt 13–52, 341–373)."
      >
        {activeDrawer === 'specialCases' && (
          <SpecialCasesDrawerContent input={input} onUpdate={handleUpdateInput} />
        )}
      </SideDrawer>

      <SideDrawer
        open={activeDrawer === 'leaveTax'}
        onClose={() => setActiveDrawer(null)}
        title="Urlopy specjalne i podatki PIT"
        subtitle="Przysposobienie, ustawa „Za życiem”, rezygnacja, urlop ojcowski, stawka PIT i ulgi."
      >
        {activeDrawer === 'leaveTax' && (
          <LeaveTaxDrawerContent input={input} onUpdate={handleUpdateInput} />
        )}
      </SideDrawer>

      <SideDrawer
        open={activeDrawer === 'formula'}
        onClose={() => setActiveDrawer(null)}
        width="lg"
        title="Wzór i szczegółowe wyliczenie podstawy ZUS"
        subtitle="Krok po kroku: odliczenie 13,71%, 1/12 nadwyżek, stawka dzienna, PIT i dopłata do 1.000 zł."
      >
        {activeDrawer === 'formula' && <BasisFormulaDrawer input={input} result={result} />}
      </SideDrawer>

      <SideDrawer
        open={activeDrawer === 'schedule'}
        onClose={() => setActiveDrawer(null)}
        width="lg"
        title="Harmonogram wypłat miesiąc po miesiącu"
        subtitle={`Aktywny wariant: ${activeVariantLabel}. Kwoty netto po zaliczce PIT.`}
      >
        {activeDrawer === 'schedule' && (
          <MonthlyScheduleTable
            rows={result.selected.schedule}
            variantLabel={activeVariantLabel}
            appliedMinimumTopUp={result.selected.appliedMinimumTopUp}
          />
        )}
      </SideDrawer>

      <SideDrawer
        open={activeDrawer === 'documents'}
        onClose={() => setActiveDrawer(null)}
        title="Dokumenty i terminy ZUS dla Twojej sytuacji"
        subtitle="Lista druków i terminów wynikająca wprost z Komentarza ZUS (sierpień 2023 r.)."
      >
        {activeDrawer === 'documents' && <ZusDocumentsDrawer input={input} result={result} />}
      </SideDrawer>

      <SideDrawer
        open={activeDrawer === 'saved'}
        onClose={() => setActiveDrawer(null)}
        title="Zapisane warianty wyliczeń"
        subtitle="Zapisywane lokalnie w Twojej przeglądarce — możesz porównywać różne scenariusze składek."
        footerNote="Dane są przechowywane wyłącznie na Twoim urządzeniu."
      >
        {activeDrawer === 'saved' && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveScenario}
              className="space-y-3 border border-[#E1E6EF] bg-[#F3F5F8] p-4"
            >
              <label
                htmlFor="scenario-name-input"
                className="block font-display text-sm font-semibold text-[#1C244B]"
              >
                Zapisz bieżący scenariusz
              </label>
              <input
                id="scenario-name-input"
                type="text"
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder="np. Pełny ZUS 0510 — podstawa 6000 zł"
                className="min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-sm text-[#1F242E] focus:border-[#0141E4] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#0141E4] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1C244B]"
              >
                <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                Zapisz wariant ({formatPLN(result.selected.phase1MonthlyNet30, 0)} / mies. netto)
              </button>
            </form>

            <div className="space-y-2.5">
              <h3 className="font-display text-sm font-semibold text-[#1C244B]">
                Twoja lista ({savedScenarios.length})
              </h3>
              {savedScenarios.length === 0 ? (
                <p className="border border-[#E1E6EF] bg-white p-4 text-xs text-[#69727D]">
                  Nie masz jeszcze zapisanych wariantów. Zapisz bieżące ustawienia powyżej, aby
                  wrócić do nich później.
                </p>
              ) : (
                savedScenarios.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 border border-[#E1E6EF] bg-white p-3.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadScenario(item)}
                      className="min-h-[44px] flex-1 text-left"
                    >
                      <span className="block font-display text-sm font-semibold text-[#1C244B] hover:text-[#0141E4]">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-[#69727D]">
                        Kod {INSURANCE_CODE_META[item.input.insuranceCode].codeLabel} ·{' '}
                        <span className="font-mono tabular-nums text-[#0141E4]">
                          {formatPLN(item.summary.phase1MonthlyNet30)}/mies.
                        </span>{' '}
                        · łącznie{' '}
                        <span className="font-mono tabular-nums">
                          {formatPLN(item.summary.totalPrimaryNet, 0)}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteScenario(item.id)}
                      aria-label={`Usuń wariant ${item.label}`}
                      className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center border border-[#E1E6EF] text-[#69727D] hover:border-red-600 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </SideDrawer>

      <ValidationModal
        open={validationModalIssues.length > 0}
        issues={validationModalIssues}
        onClose={() => setValidationModalIssues([])}
        onJumpToIssue={handleJumpToIssue}
      />

      <OfflineIndicator />
    </div>
  );
}

export default App;
