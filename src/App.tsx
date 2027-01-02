import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { AppHeaderNav } from './components/AppHeaderNav';
import { BasisFormulaDrawer } from './components/BasisFormulaDrawer';
import {
  ClientSurveyPanel,
  LeaveTaxDrawerContent,
  SpecialCasesDrawerContent,
} from './components/ClientSurveyPanel';
import { LegalBasisDrawerContent } from './components/LegalBasisDrawerContent';
import { LivePreviewSidebar } from './components/LivePreviewSidebar';
import { MonthlyScheduleTable } from './components/MonthlyScheduleTable';
import { PinLockScreen } from './components/PinLockScreen';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ResetConfirmationModal } from './components/ResetConfirmationModal';
import { ResultsSummaryPanel } from './components/ResultsSummaryPanel';
import { SavedScenariosDrawerContent } from './components/SavedScenariosDrawerContent';
import { SideDrawer } from './components/SideDrawer';
import { TwelveMonthsTable } from './components/TwelveMonthsTable';
import { ValidationModal } from './components/ValidationModal';
import { ZusDocumentsDrawer } from './components/ZusDocumentsDrawer';
import { ZusRatesAdminDrawerContent } from './components/ZusRatesAdminDrawerContent';
import { PrintableReport } from './components/report/PrintableReport';
import { LEGAL_BASIS_SHORT_FOOTER } from './utils/legalBasisData';
import {
  InsuranceCode,
  INSURANCE_CODE_META,
  SurveyCalculatorInput,
  ValidationIssue,
  calculateMaternityBenefit,
  createDefaultSurveyInput,
  formatPLN,
  formatShortPolishDate,
  generateLast12Months,
  getDefaultMinBaseForCode,
  getEffectiveReferenceDate,
  getLatestConfiguredYear,
  isRealisticISODate,
  sanitizeMoneyInput,
  syncContributionPeriods,
  validateSurveyInputDetailed,
} from './utils/maternityCalculator';
import {
  getEffectiveAnnualBases,
  getEffectivePostTitleCaps,
  hasCustomZusRatesOverrides,
} from './utils/zusAnnualRates';
import {
  MAX_PERSONALIZATION_LENGTH,
  MAX_SAVED_SCENARIOS,
  SavedScenario,
  duplicateSavedScenario,
  loadPdfPreparerName,
  loadSavedScenarios,
  parseAndMergeSavedScenariosBackup,
  persistPdfPreparerName,
  persistSavedScenarios,
  sanitizePersonalizationText,
} from './utils/scenariosStorage';
import type { ExampleScenarioPreset } from './utils/exampleScenarios';

type WizardStep = 1 | 2 | 3 | 4;
type DrawerKind =
  | null
  | 'months'
  | 'specialCases'
  | 'leaveTax'
  | 'formula'
  | 'schedule'
  | 'documents'
  | 'saved'
  | 'ratesAdmin'
  | 'legalBasis';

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

function App() {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [input, setInput] = useState<SurveyCalculatorInput>(() => createDefaultSurveyInput());
  const [step, setStep] = useState<WizardStep>(() => getInitialStepFromURL());
  const [activeDrawer, setActiveDrawer] = useState<DrawerKind>(null);
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>(() => loadSavedScenarios());
  const [saveName, setSaveName] = useState('');
  const [caseReference, setCaseReference] = useState('');
  const [preparerName, setPreparerName] = useState<string>(() => loadPdfPreparerName());
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [validationModalIssues, setValidationModalIssues] = useState<ValidationIssue[]>([]);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [ratesVersion, setRatesVersion] = useState(0);
  const [ratesAdminUnlocked, setRatesAdminUnlocked] = useState(false);
  const [checkedDocumentIds, setCheckedDocumentIds] = useState<string[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const baselineInputJsonRef = useRef<string>(JSON.stringify(input));

  const validation = useMemo(() => {
    void ratesVersion;
    return validateSurveyInputDetailed(input);
  }, [input, ratesVersion]);
  const result = useMemo(() => {
    void ratesVersion;
    return calculateMaternityBenefit(input);
  }, [input, ratesVersion]);
  const hasLocalRates = useMemo(() => {
    void ratesVersion;
    return hasCustomZusRatesOverrides();
  }, [ratesVersion]);
  const hasUnsavedChanges = useMemo(
    () =>
      JSON.stringify(input) !== baselineInputJsonRef.current || caseReference.trim().length > 0,
    [input, caseReference]
  );
  const personalization = useMemo(
    () => ({ caseReference, preparerName }),
    [caseReference, preparerName]
  );

  const ratesFreshnessLabel = useMemo(() => {
    void ratesVersion;
    const years = Object.keys(getEffectiveAnnualBases())
      .map(Number)
      .filter((y) => Number.isFinite(y))
      .sort((a, b) => a - b);
    const minYr = years[0] ?? 2023;
    const maxYr = years[years.length - 1] ?? getLatestConfiguredYear();
    const caps = getEffectivePostTitleCaps();
    const latestCapKey = Object.keys(caps).sort().at(-1);
    const latestQuarterShort = latestCapKey
      ? (caps[latestCapKey]?.periodLabel.split(' (')[0] ?? latestCapKey)
      : '—';
    return `Stawki ZUS ${minYr}–${maxYr} · GUS do ${latestQuarterShort}`;
  }, [ratesVersion]);

  const referenceDateISO = useMemo(() => {
    void ratesVersion;
    return getEffectiveReferenceDate(input);
  }, [input, ratesVersion]);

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
    let feedbackToast: string | null = null;
    const autoSwitchFrom0540 =
      patch.hasVoluntarySickness === true &&
      (patch.insuranceCode ?? input.insuranceCode) === '0540';

    if (autoSwitchFrom0540) {
      feedbackToast =
        'Kod 05 40 (Ulga na start) nie pozwala na dobrowolne chorobowe — automatycznie przełączono kod na 05 70 (Preferencyjny ZUS).';
    } else if (
      patch.jdgStartDate !== undefined &&
      isRealisticISODate(patch.jdgStartDate) &&
      isRealisticISODate(input.sicknessStartDate) &&
      patch.sicknessStartDate === undefined &&
      input.sicknessStartDate < patch.jdgStartDate
    ) {
      feedbackToast = `Przesunięto datę chorobowego i początek okresu składek na dzień startu JDG (${formatShortPolishDate(patch.jdgStartDate)}).`;
    } else if (
      patch.sicknessStartDate !== undefined &&
      isRealisticISODate(patch.sicknessStartDate) &&
      isRealisticISODate(patch.jdgStartDate ?? input.jdgStartDate) &&
      patch.sicknessStartDate < (patch.jdgStartDate ?? input.jdgStartDate)
    ) {
      feedbackToast = `Dobrowolne chorobowe na JDG nie może zacząć się przed rozpoczęciem działalności (${formatShortPolishDate(patch.jdgStartDate ?? input.jdgStartDate)}).`;
    } else if (
      patch.leaveBasisType !== undefined &&
      patch.leaveBasisType !== 'birth' &&
      input.maternityWeeksBeforeBirth > 0
    ) {
      feedbackToast =
        'Urlop przed porodem (do 6 tyg.) dotyczy wyłącznie urodzenia dziecka — wyzerowano tygodnie przed porodem.';
    }

    setInput((prev) => {
      const next: SurveyCalculatorInput = { ...prev, ...patch };
      let sicknessAutoAdjusted = false;
      const switchedFrom0540 =
        patch.hasVoluntarySickness === true && next.insuranceCode === '0540';

      if (switchedFrom0540) {
        next.insuranceCode = '0570';
      }

      if (
        patch.leaveBasisType !== undefined &&
        patch.leaveBasisType !== 'birth' &&
        prev.maternityWeeksBeforeBirth > 0
      ) {
        next.maternityWeeksBeforeBirth = 0;
      }

      // Dobrowolne chorobowe z tytułu JDG nie może rozpocząć się wcześniej niż sama działalność gospodarcza
      if (
        patch.jdgStartDate !== undefined &&
        isRealisticISODate(patch.jdgStartDate) &&
        isRealisticISODate(next.sicknessStartDate) &&
        next.sicknessStartDate < patch.jdgStartDate
      ) {
        next.sicknessStartDate = patch.jdgStartDate;
        sicknessAutoAdjusted = true;
      } else if (
        patch.sicknessStartDate !== undefined &&
        isRealisticISODate(patch.sicknessStartDate) &&
        isRealisticISODate(next.jdgStartDate) &&
        patch.sicknessStartDate < next.jdgStartDate
      ) {
        next.sicknessStartDate = next.jdgStartDate;
        sicknessAutoAdjusted = true;
      }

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
      const startDateChanged =
        patch.jdgStartDate !== undefined ||
        patch.sicknessStartDate !== undefined ||
        patch.hasVoluntarySickness !== undefined ||
        sicknessAutoAdjusted ||
        switchedFrom0540;
      const shouldRegenerateMonths =
        startDateChanged ||
        patch.expectedBirthDate !== undefined ||
        patch.plannedL4Date !== undefined ||
        patch.declaredAtLeast60Always !== undefined ||
        patch.individualMinBase0590 !== undefined ||
        patch.gapBetweenL4AndBirth !== undefined ||
        patch.leaveBasisType !== undefined ||
        patch.maternityWeeksBeforeBirth !== undefined ||
        l4VariantChanged;

      const prevRefDate = getEffectiveReferenceDate(prev);
      const nextRefDate = getEffectiveReferenceDate(next);

      if (switchedFrom0540) {
        const refYear = Number(nextRefDate.slice(0, 4)) || getLatestConfiguredYear();
        const minBase = getDefaultMinBaseForCode('0570', refYear, {
          declaredAtLeast60Always: next.declaredAtLeast60Always,
          individualMinBase0590: next.individualMinBase0590,
        });
        next.currentMonthDeclaredBase = minBase;
        next.contributionPeriods = syncContributionPeriods([], {
          jdgStartDate: next.jdgStartDate,
          sicknessStartDate: next.sicknessStartDate,
          hasVoluntarySickness: true,
          insuranceCode: '0570',
          declaredAtLeast60Always: next.declaredAtLeast60Always,
          individualMinBase0590: next.individualMinBase0590,
          referenceDateISO: nextRefDate,
          currentMonthDeclaredBase: minBase,
          ensureFirstPeriod: true,
        });
        next.monthlyBases = generateLast12Months(nextRefDate, {
          hasVoluntarySickness: true,
          sicknessStartDate: next.sicknessStartDate,
          insuranceCode: '0570',
          declaredAtLeast60Always: next.declaredAtLeast60Always,
          individualMinBase0590: next.individualMinBase0590,
          periods: next.contributionPeriods,
        });
        return next;
      }

      if (shouldRegenerateMonths && !patch.contributionPeriods) {
        next.contributionPeriods = syncContributionPeriods(prev.contributionPeriods, {
          jdgStartDate: next.jdgStartDate,
          sicknessStartDate: next.sicknessStartDate,
          hasVoluntarySickness: next.hasVoluntarySickness,
          insuranceCode: next.insuranceCode,
          declaredAtLeast60Always: next.declaredAtLeast60Always,
          individualMinBase0590: next.individualMinBase0590,
          referenceDateISO: nextRefDate,
          prevReferenceDateISO: prevRefDate,
          currentMonthDeclaredBase: next.currentMonthDeclaredBase,
          startDateChanged,
          ensureFirstPeriod: prev.contributionPeriods.length > 0 || startDateChanged,
        });
      }

      if (shouldRegenerateMonths && !patch.monthlyBases) {
        const preserveExisting =
          !startDateChanged &&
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

    if (feedbackToast) {
      showToast(feedbackToast);
    }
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
      const year = Number(refDate.slice(0, 4)) || getLatestConfiguredYear();
      const minBase = getDefaultMinBaseForCode(code, year, {
        declaredAtLeast60Always: prev.declaredAtLeast60Always,
        individualMinBase0590: prev.individualMinBase0590,
      });

      const nextPeriods = syncContributionPeriods([], {
        jdgStartDate: prev.jdgStartDate,
        sicknessStartDate: prev.sicknessStartDate,
        hasVoluntarySickness: nextHasSickness,
        insuranceCode: code,
        declaredAtLeast60Always: prev.declaredAtLeast60Always,
        individualMinBase0590: prev.individualMinBase0590,
        referenceDateISO: refDate,
        currentMonthDeclaredBase: nextHasSickness ? minBase : 0,
        ensureFirstPeriod: true,
      });

      const regenerated = generateLast12Months(refDate, {
        hasVoluntarySickness: nextHasSickness,
        sicknessStartDate: prev.sicknessStartDate,
        insuranceCode: code,
        declaredAtLeast60Always: prev.declaredAtLeast60Always,
        individualMinBase0590: prev.individualMinBase0590,
        periods: nextPeriods,
      });

      return {
        ...prev,
        insuranceCode: code,
        hasVoluntarySickness: nextHasSickness,
        contributionPeriods: nextPeriods,
        currentMonthDeclaredBase: nextHasSickness ? minBase : 0,
        monthlyBases: regenerated,
      };
    });
  };

  const handleQuickBaseChange = (amount: number) => {
    const safeAmount = sanitizeMoneyInput(amount);
    setInput((prev) => {
      const refDate = getEffectiveReferenceDate(prev);
      const nextPeriods = syncContributionPeriods([], {
        jdgStartDate: prev.jdgStartDate,
        sicknessStartDate: prev.sicknessStartDate,
        hasVoluntarySickness: prev.hasVoluntarySickness,
        insuranceCode: prev.insuranceCode,
        declaredAtLeast60Always: prev.declaredAtLeast60Always,
        individualMinBase0590: prev.individualMinBase0590,
        referenceDateISO: refDate,
        currentMonthDeclaredBase: safeAmount,
        ensureFirstPeriod: true,
      });
      return {
        ...prev,
        contributionPeriods: nextPeriods,
        currentMonthDeclaredBase: safeAmount,
        monthlyBases: prev.monthlyBases.map((entry) =>
          entry.hasSickness ? { ...entry, baseAmount: safeAmount } : entry
        ),
      };
    });
  };

  const handleChangeCaseReference = (value: string) => {
    setCaseReference(sanitizePersonalizationText(value, MAX_PERSONALIZATION_LENGTH));
  };

  const handleChangePreparerName = (value: string) => {
    const cleaned = sanitizePersonalizationText(value, MAX_PERSONALIZATION_LENGTH);
    setPreparerName(cleaned);
    persistPdfPreparerName(cleaned);
  };

  const handleConfirmResetAll = () => {
    const fresh = createDefaultSurveyInput();
    baselineInputJsonRef.current = JSON.stringify(fresh);
    setResetConfirmOpen(false);
    setActiveDrawer(null);
    setInput(fresh);
    setCaseReference('');
    setCheckedDocumentIds([]);
    setValidationModalIssues([]);
    setStep(1);
    showToast('Wykonano storno kalkulacji — wyzerowano dane i przywrócono arkusz bazowy.');
  };

  const handleLoadExample = (preset: ExampleScenarioPreset) => {
    const presetInput = preset.buildInput();
    baselineInputJsonRef.current = JSON.stringify(presetInput);
    setInput(presetInput);
    setCaseReference('');
    setCheckedDocumentIds([]);
    setValidationModalIssues([]);
    showToast(`Wczytano przykład: ${preset.title}`);
  };

  const handleSaveScenario = (e: React.FormEvent) => {
    e.preventDefault();
    const label =
      saveName.trim() ||
      `Wariant ${INSURANCE_CODE_META[input.insuranceCode].codeLabel} · ${formatPLN(
        result.selected.phase1MonthlyNet30,
        0
      )}/mies.`;
    const trimmedCaseRef = caseReference.trim().slice(0, MAX_PERSONALIZATION_LENGTH);
    const resigned = result.resignationEqualization.enabled;
    const newScenario: SavedScenario = {
      id: `sc-${Date.now()}`,
      label,
      createdAt: new Date().toISOString(),
      ...(trimmedCaseRef ? { caseReference: trimmedCaseRef } : {}),
      input,
      summary: {
        caseTitle: result.basis.caseTitle,
        phase1MonthlyNet30: result.selected.phase1MonthlyNet30,
        phase2MonthlyNet30: result.selected.phase2MonthlyNet30,
        totalPrimaryNet: resigned
          ? result.resignationEqualization.effectiveTotalNetAfterResignation
          : result.selected.totalPrimaryNet,
        totalPrimaryWeeks: resigned
          ? result.durations.maternityWeeks
          : result.durations.totalPrimaryWeeks,
        returnToWorkDate: result.milestones.returnToWorkDate,
      },
    };
    const updated = [newScenario, ...savedScenarios].slice(0, MAX_SAVED_SCENARIOS);
    setSavedScenarios(updated);
    persistSavedScenarios(updated);
    setSaveName('');
    showToast(`Zapisano wariant: ${label}`);
  };

  const handleLoadScenario = (scenario: SavedScenario) => {
    baselineInputJsonRef.current = JSON.stringify(scenario.input);
    setInput(scenario.input);
    setCaseReference(scenario.caseReference ?? '');
    setCheckedDocumentIds([]);
    setActiveDrawer(null);
    const loadedVal = validateSurveyInputDetailed(scenario.input);
    if (!loadedVal.isValid && loadedVal.issues[0]) {
      setStep(loadedVal.issues[0].step);
      setValidationModalIssues(loadedVal.issues);
      showToast(`Wczytano wariant: ${scenario.label} (wymaga poprawy danych)`);
      return;
    }
    setValidationModalIssues([]);
    setStep(4);
    showToast(`Wczytano wariant: ${scenario.label}`);
  };

  const handleDuplicateScenario = (id: string) => {
    const { scenarios: updated, duplicated } = duplicateSavedScenario(savedScenarios, id);
    if (!duplicated) return;
    setSavedScenarios(updated);
    persistSavedScenarios(updated);
    showToast(`Zduplikowano wariant: ${duplicated.label}`);
  };

  const handleDeleteScenario = (id: string) => {
    const updated = savedScenarios.filter((item) => item.id !== id);
    setSavedScenarios(updated);
    persistSavedScenarios(updated);
  };

  const handleImportScenarios = (rawJson: string): { ok: boolean; message: string } => {
    const outcome = parseAndMergeSavedScenariosBackup(rawJson, savedScenarios);
    if (!outcome.ok) {
      return { ok: false, message: outcome.error };
    }

    setSavedScenarios(outcome.scenarios);
    persistSavedScenarios(outcome.scenarios);

    let message: string;
    if (outcome.importedCount === 0 && outcome.skippedDuplicatesCount > 0) {
      message = `Wszystkie sprawy z pliku już istnieją na liście (pominięto duplikaty: ${outcome.skippedDuplicatesCount}).`;
    } else if (outcome.importedCount === 0) {
      message = `Osiągnięto limit ${MAX_SAVED_SCENARIOS} zapisanych spraw — nie dodano nowych wpisów.`;
    } else if (outcome.skippedDuplicatesCount > 0) {
      message = `Zaimportowano sprawy: ${outcome.importedCount} (pominięto duplikaty: ${outcome.skippedDuplicatesCount}).`;
    } else {
      message = `Zaimportowano sprawy: ${outcome.importedCount}.`;
    }

    showToast(message);
    return { ok: true, message };
  };

  const handleToggleDocumentChecked = (id: string) => {
    setCheckedDocumentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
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
    setResetConfirmOpen(false);
    setRatesAdminUnlocked(false);
    setIsUnlocked(false);
  };

  if (!isUnlocked) {
    return <PinLockScreen onUnlock={() => setIsUnlocked(true)} />;
  }

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-[#1F242E] flex flex-col print:block print:min-h-0 print:bg-white">
      <a
        href="#main-content"
        className="no-print sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:bg-[#0141E4] focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-[#1C244B]"
      >
        Przejdź do treści kalkulatora
      </a>
      <AppHeaderNav
        step={step}
        savedScenariosCount={savedScenarios.length}
        onSelectStep={(nextStep) => goToStep(nextStep)}
        onOpenDrawer={(drawer) => setActiveDrawer(drawer)}
        onLockApp={handleLockApp}
      />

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
                warnings={validation.warnings}
                hasUnsavedChanges={hasUnsavedChanges}
                onUpdate={handleUpdateInput}
                onQuickBaseChange={handleQuickBaseChange}
                onCodeChange={handleCodeChange}
                onLoadExample={handleLoadExample}
                onPrevStep={() => goToStep((step - 1) as WizardStep)}
                onNextStep={() => goToStep((step + 1) as WizardStep, { validateCurrentStep: true })}
                onOpenDrawer={(drawer) => setActiveDrawer(drawer)}
              />
            </div>

            {/* Prawa kolumna (desktop sticky / mobile pod krokiem): podgląd netto na żywo */}
            <LivePreviewSidebar
              insuranceCode={input.insuranceCode}
              result={result}
              activeVariantLabel={activeVariantLabel}
              issues={validation.issues}
              onGoToResults={() => goToStep(4)}
              onOpenDrawer={(drawer) => setActiveDrawer(drawer)}
            />
          </div>
        ) : (
          <ResultsSummaryPanel
            input={input}
            result={result}
            personalization={personalization}
            onChangeCaseReference={handleChangeCaseReference}
            onChangePreparerName={handleChangePreparerName}
            onSelectVariant={(variant) => handleUpdateInput({ activeVariant: variant })}
            onBackToSurvey={(targetStep) => goToStep(targetStep ?? 1)}
            onOpenDrawer={(drawer) => setActiveDrawer(drawer)}
            onRequestSave={() => setActiveDrawer('saved')}
          />
        )}
      </main>

      {/* Stopka z instalacją PWA i źródłem prawnym */}
      <footer className="no-print mt-auto border-t border-[#E1E6EF] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:px-6">
          <div className="space-y-1.5">
            <p className="font-display text-sm font-semibold text-[#1C244B]">
              Kalkulator Macierzyński · Jedna z Mam (jednazmam.pl)
            </p>
            <p className="text-xs leading-relaxed text-[#525B66]">
              {LEGAL_BASIS_SHORT_FOOTER}
            </p>
            <p
              data-testid="footer-trust-bar"
              className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#525B66]"
            >
              <span className="font-mono font-semibold text-[#1C244B]">v1.0</span>
              <span aria-hidden="true">·</span>
              <span>{ratesFreshnessLabel}</span>
              <span aria-hidden="true">·</span>
              <span>Dane zapisywane wyłącznie lokalnie w tej przeglądarce</span>
              <span aria-hidden="true">·</span>
              <a
                href="mailto:kontakt@jednazmam.pl"
                className="font-medium text-[#0141E4] underline-offset-2 hover:underline"
              >
                kontakt@jednazmam.pl
              </a>
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5 border-t border-[#E1E6EF] pt-4 sm:border-t-0 sm:border-l sm:pl-6 sm:pt-0">
            <button
              type="button"
              onClick={() => setActiveDrawer('legalBasis')}
              className="no-print inline-flex min-h-[44px] items-center whitespace-nowrap px-2 py-2 text-xs text-[#525B66] transition-colors hover:text-[#1C244B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
            >
              Podstawy prawne (2027)
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('ratesAdmin')}
              className="no-print inline-flex min-h-[44px] items-center whitespace-nowrap px-2 py-2 text-xs text-[#525B66] transition-colors hover:text-[#1C244B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
            >
              Stawki ZUS / GUS{hasLocalRates ? ' (lokalne)' : ''}
            </button>
            <button
              type="button"
              onClick={() => setResetConfirmOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#E1E6EF] bg-white px-3.5 py-2 text-xs font-medium text-[#525B66] transition-colors hover:border-red-700 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Wyczyść ankietę (storno)
            </button>
            <PWAInstallButton />
          </div>
        </div>
      </footer>

      {/* Profesjonalny raport A4 do druku / zapisu jako PDF */}
      <PrintableReport input={input} result={result} personalization={personalization} />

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
            jdgStartDate={input.jdgStartDate}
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
        subtitle="Stan prawny na 1 stycznia 2027 r. (ustawa zasiłkowa t.j. Dz.U. 2026 poz. 854; pomocniczo Komentarz ZUS)."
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
        title="Wzór i 8-krokowa metodologia wyliczenia (ZUS JDG)"
        subtitle="Ścieżka obliczeń na konkretnych liczbach z bieżącej sprawy: okno 12 mies., 250%, −13,71%, PIT, 1 000 zł i kody 05 80 / 05 81."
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
            caseReference={caseReference}
            resignationEqualization={result.resignationEqualization}
          />
        )}
      </SideDrawer>

      <SideDrawer
        open={activeDrawer === 'documents'}
        onClose={() => setActiveDrawer(null)}
        title="Dokumenty i terminy ZUS dla Twojej sytuacji"
        subtitle="Lista druków i terminów dla JDG wg stanu prawnego na 1 stycznia 2027 r. (Dz.U. 2026 poz. 1316, komunikat eZUS 13.11.2026 r., pomocniczo Komentarz ZUS)."
      >
        {activeDrawer === 'documents' && (
          <ZusDocumentsDrawer
            input={input}
            result={result}
            caseReference={caseReference}
            checkedIds={checkedDocumentIds}
            onToggleChecked={handleToggleDocumentChecked}
            onClearChecked={() => setCheckedDocumentIds([])}
          />
        )}
      </SideDrawer>

      <SideDrawer
        open={activeDrawer === 'saved'}
        onClose={() => setActiveDrawer(null)}
        title="Zapisane warianty wyliczeń"
        subtitle="Zapisywane lokalnie w Twojej przeglądarce — możesz porównywać różne scenariusze składek."
        footerNote="Dane są przechowywane wyłącznie na Twoim urządzeniu."
      >
        {activeDrawer === 'saved' && (
          <SavedScenariosDrawerContent
            saveName={saveName}
            currentMonthlyNet30={result.selected.phase1MonthlyNet30}
            savedScenarios={savedScenarios}
            onChangeSaveName={setSaveName}
            onSaveScenario={handleSaveScenario}
            onLoadScenario={handleLoadScenario}
            onDuplicateScenario={handleDuplicateScenario}
            onDeleteScenario={handleDeleteScenario}
            onImportScenarios={handleImportScenarios}
          />
        )}
      </SideDrawer>

      <SideDrawer
        open={activeDrawer === 'ratesAdmin'}
        onClose={() => setActiveDrawer(null)}
        width="lg"
        title="Stawki ZUS, limity GUS i parametry"
        subtitle="Podgląd obowiązujących wskaźników ZUS/GUS oraz panel aktualizacji dla administratora."
        footerNote={
          ratesAdminUnlocked
            ? 'Lokalne nadpisania zapisują się w przeglądarce; publikacja dla wszystkich odbywa się przez plik src/data/zusRatesData.json.'
            : 'Wartości zgodne z oficjalnymi komunikatami ZUS i GUS.'
        }
      >
        {activeDrawer === 'ratesAdmin' && (
          <ZusRatesAdminDrawerContent
            isUnlocked={ratesAdminUnlocked}
            onUnlock={() => setRatesAdminUnlocked(true)}
            onLock={() => setRatesAdminUnlocked(false)}
            onRatesChanged={() => setRatesVersion((v) => v + 1)}
          />
        )}
      </SideDrawer>

      <SideDrawer
        open={activeDrawer === 'legalBasis'}
        onClose={() => setActiveDrawer(null)}
        width="lg"
        title="Podstawy prawne kalkulatora (2027)"
        subtitle="Stan prawny na 1 stycznia 2027 r. — obowiązujące ustawy, rozporządzenia, wskaźniki i dokumenty ZUS."
        footerNote="Akty prawne z lat 2024–2026 mają pierwszeństwo przed pomocniczym Komentarzem ZUS z 2023 r."
      >
        {activeDrawer === 'legalBasis' && <LegalBasisDrawerContent />}
      </SideDrawer>

      <ValidationModal
        open={validationModalIssues.length > 0}
        issues={validationModalIssues}
        onClose={() => setValidationModalIssues([])}
        onJumpToIssue={handleJumpToIssue}
      />

      <ResetConfirmationModal
        open={resetConfirmOpen}
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={handleConfirmResetAll}
      />

      <OfflineIndicator />
    </div>
  );
}

export default App;
