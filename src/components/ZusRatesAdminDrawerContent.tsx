import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  Lock,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import {
  MAX_FAILED_ATTEMPTS,
  PIN_LENGTH,
  computeFailedAttemptState,
  getRemainingLockoutSeconds,
  sanitizePinInput,
  verifyPin,
} from '../utils/pinAuth';
import {
  STATUTORY_PARAM_META,
  type StatutoryParamMeta,
  type ZusStatutoryParams,
  buildPublishableZusRatesJson,
  formatQuarterPeriodLabel,
  getCustomZusRatesOverrides,
  getEffectiveAnnualBases,
  getEffectivePostTitleCaps,
  getEffectiveStatutoryParams,
  getLatestConfiguredYear,
  getZusRatesChangesSummary,
  getZusRatesSanityWarnings,
  hasCustomZusRatesOverrides,
  resetCustomZusRatesOverrides,
  saveCustomZusRatesOverrides,
} from '../utils/zusAnnualRates';
import { formatPLN, round2 } from '../utils/maternityCalculator';

export interface ZusRatesAdminDrawerContentProps {
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  onRatesChanged: () => void;
}

const GITHUB_REPO_SLUG = 'dawidgwiazda/kalkulator-zasi-ku-macierzy-skiego';
const GITHUB_TARGET_PATH = 'src/data/zusRatesData.json';
const GITHUB_FOLDER_URL =
  'https://github.com/dawidgwiazda/kalkulator-zasi-ku-macierzy-skiego/tree/main/src/data';
const MAX_RATE_AMOUNT = 1_000_000;
const MAX_RATE_AMOUNT_ERROR = 'Maksymalna dopuszczalna kwota to 1 000 000 zł.';

function parseDecimalInput(raw: string): number {
  const normalized = raw.trim().replace(/\s+/g, '').replace(',', '.');
  if (!normalized) return Number.NaN;
  return Number(normalized);
}

function formatNumberForInput(value: number, decimals?: number): string {
  if (!Number.isFinite(value)) return '';
  if (decimals !== undefined) {
    return value.toFixed(decimals).replace('.', ',');
  }
  return String(value).replace('.', ',');
}

function formatStatutoryDisplayValue(meta: StatutoryParamMeta, value: number): string {
  if (meta.unit === '%') {
    const pct = Math.round((value * 100 + Number.EPSILON) * 100) / 100;
    const text = Number.isInteger(pct) ? String(pct) : String(pct).replace('.', ',');
    return `${text}%`;
  }
  if (meta.unit === 'zł') {
    return formatPLN(value, 2);
  }
  return `${value} ${meta.unit}`;
}

function statutoryValueToInputString(meta: StatutoryParamMeta, value: number): string {
  if (meta.unit === '%') {
    const pct = Math.round((value * 100 + Number.EPSILON) * 100) / 100;
    return String(pct).replace('.', ',');
  }
  return String(value).replace('.', ',');
}

function buildStatutoryDraft(params: ZusStatutoryParams): Record<keyof ZusStatutoryParams, string> {
  const draft = {} as Record<keyof ZusStatutoryParams, string>;
  for (const meta of STATUTORY_PARAM_META) {
    draft[meta.key] = statutoryValueToInputString(meta, params[meta.key]);
  }
  return draft;
}

function formatChangesCountPolish(count: number): string {
  if (count === 1) return '1 zmiana';
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} zmiany`;
  }
  return `${count} zmian`;
}

export const ZusRatesAdminDrawerContent: React.FC<ZusRatesAdminDrawerContentProps> = ({
  isUnlocked,
  onUnlock,
  onLock,
  onRatesChanged,
}) => {
  const [refreshTick, setRefreshTick] = useState(0);

  // PIN unlock state (when locked)
  const [showPinForm, setShowPinForm] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntilMs, setLockedUntilMs] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Annual form state
  const [annualYear, setAnnualYear] = useState<string>(() => String(getLatestConfiguredYear() + 1));
  const [annualPref30, setAnnualPref30] = useState<string>('');
  const [annualFull60, setAnnualFull60] = useState<string>('');
  const [annualMax250, setAnnualMax250] = useState<string>('');
  const [annualError, setAnnualError] = useState<string | null>(null);
  const [annualSuccess, setAnnualSuccess] = useState<string | null>(null);

  // Quarter form state
  const [quarterYear, setQuarterYear] = useState<string>(() => String(new Date().getFullYear()));
  const [quarterNum, setQuarterNum] = useState<'1' | '2' | '3' | '4'>('4');
  const [quarterAmount, setQuarterAmount] = useState<string>('');
  const [quarterError, setQuarterError] = useState<string | null>(null);
  const [quarterSuccess, setQuarterSuccess] = useState<string | null>(null);

  // Statutory form state (collapsed by default)
  const [statutoryExpanded, setStatutoryExpanded] = useState(false);
  const [statutoryDraft, setStatutoryDraft] = useState<Record<keyof ZusStatutoryParams, string>>(
    () => buildStatutoryDraft(getEffectiveStatutoryParams())
  );
  const [statutoryError, setStatutoryError] = useState<string | null>(null);
  const [statutorySuccess, setStatutorySuccess] = useState<string | null>(null);

  // Publish 2-step & reset states
  const [reviewStepOpen, setReviewStepOpen] = useState(false);
  const [downloadConfirmed, setDownloadConfirmed] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const annualFormRef = useRef<HTMLFormElement | null>(null);
  const quarterFormRef = useRef<HTMLFormElement | null>(null);
  const pinInputRef = useRef<HTMLInputElement | null>(null);

  const remainingLockSeconds = getRemainingLockoutSeconds(lockedUntilMs, nowMs);

  useEffect(() => {
    if (lockedUntilMs === null) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (getRemainingLockoutSeconds(lockedUntilMs, current) === 0) {
        setLockedUntilMs(null);
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [lockedUntilMs]);

  useEffect(() => {
    if (showPinForm && !isUnlocked) {
      pinInputRef.current?.focus();
    }
  }, [showPinForm, isUnlocked]);

  // Derived data from storage + built-in JSON
  const overrides = useMemo(() => {
    void refreshTick;
    return getCustomZusRatesOverrides();
  }, [refreshTick]);

  const effectiveAnnual = useMemo(() => {
    void refreshTick;
    return getEffectiveAnnualBases();
  }, [refreshTick]);

  const effectiveCaps = useMemo(() => {
    void refreshTick;
    return getEffectivePostTitleCaps();
  }, [refreshTick]);

  const effectiveStatutory = useMemo(() => {
    void refreshTick;
    return getEffectiveStatutoryParams();
  }, [refreshTick]);

  const changesSummary = useMemo(() => {
    void refreshTick;
    return getZusRatesChangesSummary();
  }, [refreshTick]);

  const sanityWarnings = useMemo(() => {
    void refreshTick;
    return getZusRatesSanityWarnings();
  }, [refreshTick]);

  const hasLocalOverrides = useMemo(() => {
    void refreshTick;
    return hasCustomZusRatesOverrides();
  }, [refreshTick]);

  const annualRows = useMemo(
    () =>
      Object.entries(effectiveAnnual)
        .map(([yr, bases]) => ({
          year: Number(yr),
          bases,
          isLocal: Boolean(overrides.annualBases?.[yr]),
        }))
        .sort((a, b) => b.year - a.year),
    [effectiveAnnual, overrides]
  );

  const quarterRows = useMemo(
    () =>
      Object.entries(effectiveCaps)
        .map(([quarterKey, entry]) => ({
          quarterKey,
          entry,
          isLocal: Boolean(overrides.postTitleL4Caps100?.[quarterKey]),
        }))
        .sort((a, b) => b.quarterKey.localeCompare(a.quarterKey)),
    [effectiveCaps, overrides]
  );

  const minConfiguredYear =
    annualRows[annualRows.length - 1]?.year ?? 2023;
  const maxConfiguredYear =
    annualRows[0]?.year ?? getLatestConfiguredYear();
  const latestQuarterShortLabel =
    quarterRows[0]?.entry.periodLabel.split(' (')[0] ?? quarterRows[0]?.quarterKey ?? '—';
  const showSourceColumn = isUnlocked || hasLocalOverrides;

  const hasUnsavedAnnualDraft =
    annualPref30.trim().length > 0 ||
    annualFull60.trim().length > 0 ||
    annualMax250.trim().length > 0;

  const hasUnsavedQuarterDraft = quarterAmount.trim().length > 0;

  const hasUnsavedStatutoryDraft = useMemo(() => {
    for (const meta of STATUTORY_PARAM_META) {
      const currentInput = statutoryValueToInputString(meta, effectiveStatutory[meta.key]);
      if ((statutoryDraft[meta.key] ?? '').trim() !== currentInput) {
        return true;
      }
    }
    return false;
  }, [statutoryDraft, effectiveStatutory]);

  const hasUnsavedDraft =
    hasUnsavedAnnualDraft || hasUnsavedQuarterDraft || hasUnsavedStatutoryDraft;

  const notifyRatesUpdated = () => {
    setRefreshTick((v) => v + 1);
    setDownloadConfirmed(false);
    onRatesChanged();
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const currentNow = Date.now();
    setNowMs(currentNow);
    const lockLeft = getRemainingLockoutSeconds(lockedUntilMs, currentNow);
    if (lockLeft > 0) {
      setPinError(`Zbyt wiele nieudanych prób. Spróbuj ponownie za ${lockLeft} s.`);
      return;
    }
    const cleanPin = sanitizePinInput(pinInput);
    if (cleanPin.length < PIN_LENGTH) {
      setPinError(`Wpisz ${PIN_LENGTH}-cyfrowy kod PIN.`);
      return;
    }
    if (verifyPin(cleanPin)) {
      setPinInput('');
      setPinError(null);
      setFailedAttempts(0);
      setLockedUntilMs(null);
      setShowPinForm(false);
      onUnlock();
      return;
    }
    const nextState = computeFailedAttemptState(failedAttempts, currentNow);
    setFailedAttempts(nextState.failedAttempts);
    setLockedUntilMs(nextState.lockedUntilMs);
    setPinInput('');
    if (nextState.lockedUntilMs !== null) {
      const seconds = getRemainingLockoutSeconds(nextState.lockedUntilMs, currentNow);
      setPinError(`Nieprawidłowy kod PIN. Blokada prób na ${seconds} s.`);
    } else {
      const attemptsLeft = MAX_FAILED_ATTEMPTS - nextState.failedAttempts;
      setPinError(`Nieprawidłowy kod PIN (pozostało prób przed blokadą: ${attemptsLeft}).`);
    }
  };

  const handleComputeMax250From60 = () => {
    const f60 = parseDecimalInput(annualFull60);
    if (!Number.isFinite(f60) || f60 <= 0) {
      setAnnualError('Najpierw wpisz poprawną kwotę podstawy 60%, aby wyliczyć limit 250%.');
      return;
    }
    setAnnualError(null);
    const computed250 = round2((f60 / 0.6) * 2.5);
    setAnnualMax250(formatNumberForInput(computed250, 2));
  };

  const annualPref30ExceedsLimit = (() => {
    const n = parseDecimalInput(annualPref30);
    return Number.isFinite(n) && n > MAX_RATE_AMOUNT;
  })();
  const annualFull60ExceedsLimit = (() => {
    const n = parseDecimalInput(annualFull60);
    return Number.isFinite(n) && n > MAX_RATE_AMOUNT;
  })();
  const annualMax250ExceedsLimit = (() => {
    const n = parseDecimalInput(annualMax250);
    return Number.isFinite(n) && n > MAX_RATE_AMOUNT;
  })();
  const annualExceedsLimit =
    annualPref30ExceedsLimit || annualFull60ExceedsLimit || annualMax250ExceedsLimit;
  const effectiveAnnualError = annualExceedsLimit ? MAX_RATE_AMOUNT_ERROR : annualError;

  const handleSaveAnnual = (e: React.FormEvent) => {
    e.preventDefault();
    setAnnualError(null);
    setAnnualSuccess(null);

    const yr = Number(annualYear.trim());
    if (!Number.isInteger(yr) || yr < 2020 || yr > 2050) {
      setAnnualError('Wpisz poprawny rok z zakresu 2020–2050.');
      return;
    }
    const p30 = parseDecimalInput(annualPref30);
    const f60 = parseDecimalInput(annualFull60);
    const m250 = parseDecimalInput(annualMax250);
    if (
      (Number.isFinite(p30) && p30 > MAX_RATE_AMOUNT) ||
      (Number.isFinite(f60) && f60 > MAX_RATE_AMOUNT) ||
      (Number.isFinite(m250) && m250 > MAX_RATE_AMOUNT)
    ) {
      setAnnualError(MAX_RATE_AMOUNT_ERROR);
      return;
    }
    if (
      !Number.isFinite(p30) ||
      p30 <= 0 ||
      !Number.isFinite(f60) ||
      f60 <= 0 ||
      !Number.isFinite(m250) ||
      m250 <= 0
    ) {
      setAnnualError('Wszystkie trzy podstawy (30%, 60%, 250%) muszą być dodatnimi kwotami w zł.');
      return;
    }
    if (!(p30 < f60 && f60 < m250)) {
      setAnnualError('Wymagana relacja kwot: 30% < 60% < 250%. Sprawdź wpisane wartości.');
      return;
    }

    const current = getCustomZusRatesOverrides();
    saveCustomZusRatesOverrides({
      ...current,
      annualBases: {
        ...(current.annualBases ?? {}),
        [String(yr)]: {
          preferential30: round2(p30),
          full60: round2(f60),
          max250: round2(m250),
        },
      },
    });
    setAnnualPref30('');
    setAnnualFull60('');
    setAnnualMax250('');
    setAnnualYear(String(getLatestConfiguredYear() + 1));
    setAnnualSuccess(`Zapisano lokalnie stawki ZUS na rok ${yr}.`);
    notifyRatesUpdated();
  };

  const handleEditAnnualRow = (year: number) => {
    const entry = effectiveAnnual[year];
    if (!entry) return;
    setAnnualYear(String(year));
    setAnnualPref30(formatNumberForInput(entry.preferential30, 2));
    setAnnualFull60(formatNumberForInput(entry.full60, 2));
    setAnnualMax250(formatNumberForInput(entry.max250, 2));
    setAnnualError(null);
    setAnnualSuccess(null);
    annualFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleRevertAnnualRow = (year: number) => {
    const current = getCustomZusRatesOverrides();
    if (!current.annualBases) return;
    const nextAnnual = { ...current.annualBases };
    delete nextAnnual[String(year)];
    saveCustomZusRatesOverrides({ ...current, annualBases: nextAnnual });
    setAnnualSuccess(`Cofnięto lokalne nadpisanie dla roku ${year}.`);
    notifyRatesUpdated();
  };

  const liveQuarterKey = /^\d{4}$/.test(quarterYear.trim())
    ? `${quarterYear.trim()}-Q${quarterNum}`
    : '';
  const liveQuarterLabel = liveQuarterKey ? formatQuarterPeriodLabel(liveQuarterKey) : '—';

  const quarterExceedsLimit = (() => {
    const n = parseDecimalInput(quarterAmount);
    return Number.isFinite(n) && n > MAX_RATE_AMOUNT;
  })();
  const effectiveQuarterError = quarterExceedsLimit ? MAX_RATE_AMOUNT_ERROR : quarterError;

  const handleSaveQuarter = (e: React.FormEvent) => {
    e.preventDefault();
    setQuarterError(null);
    setQuarterSuccess(null);

    const yr = Number(quarterYear.trim());
    if (!Number.isInteger(yr) || yr < 2020 || yr > 2050) {
      setQuarterError('Wpisz poprawny rok kwartału z zakresu 2020–2050.');
      return;
    }
    const amt = parseDecimalInput(quarterAmount);
    if (Number.isFinite(amt) && amt > MAX_RATE_AMOUNT) {
      setQuarterError(MAX_RATE_AMOUNT_ERROR);
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setQuarterError('Wpisz dodatnią kwotę 100% przeciętnego wynagrodzenia GUS w zł.');
      return;
    }
    const qKey = `${yr}-Q${quarterNum}`;
    const periodLabel = formatQuarterPeriodLabel(qKey);
    const current = getCustomZusRatesOverrides();
    saveCustomZusRatesOverrides({
      ...current,
      postTitleL4Caps100: {
        ...(current.postTitleL4Caps100 ?? {}),
        [qKey]: {
          amount: round2(amt),
          periodLabel,
        },
      },
    });
    setQuarterAmount('');
    setQuarterSuccess(`Zapisano lokalnie limit kwartalny ${qKey} (${periodLabel}).`);
    notifyRatesUpdated();
  };

  const handleEditQuarterRow = (quarterKey: string) => {
    const match = /^(\d{4})-Q([1-4])$/.exec(quarterKey);
    const entry = effectiveCaps[quarterKey];
    if (!match || !entry) return;
    setQuarterYear(match[1] ?? '');
    setQuarterNum((match[2] ?? '1') as '1' | '2' | '3' | '4');
    setQuarterAmount(formatNumberForInput(entry.amount, 2));
    setQuarterError(null);
    setQuarterSuccess(null);
    quarterFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleRevertQuarterRow = (quarterKey: string) => {
    const current = getCustomZusRatesOverrides();
    if (!current.postTitleL4Caps100) return;
    const nextCaps = { ...current.postTitleL4Caps100 };
    delete nextCaps[quarterKey];
    saveCustomZusRatesOverrides({ ...current, postTitleL4Caps100: nextCaps });
    setQuarterSuccess(`Cofnięto lokalne nadpisanie dla kwartału ${quarterKey}.`);
    notifyRatesUpdated();
  };

  const handleSaveStatutory = (e: React.FormEvent) => {
    e.preventDefault();
    setStatutoryError(null);
    setStatutorySuccess(null);

    const parsed: Partial<ZusStatutoryParams> = {};
    for (const meta of STATUTORY_PARAM_META) {
      const rawVal = parseDecimalInput(statutoryDraft[meta.key] ?? '');
      if (!Number.isFinite(rawVal)) {
        setStatutoryError(`Pole „${meta.label}” wymaga poprawnej liczby.`);
        return;
      }
      if (meta.unit === '%') {
        const rate = Math.round((rawVal / 100 + Number.EPSILON) * 10000) / 10000;
        if (rate <= 0 || rate > 1) {
          setStatutoryError(`Pole „${meta.label}” musi mieścić się w zakresie (0%, 100%].`);
          return;
        }
        parsed[meta.key] = rate;
      } else if (meta.unit === 'zł') {
        if (rawVal > MAX_RATE_AMOUNT) {
          setStatutoryError(MAX_RATE_AMOUNT_ERROR);
          return;
        }
        if (rawVal < 0) {
          setStatutoryError(`Pole „${meta.label}” musi być kwotą nieujemną.`);
          return;
        }
        parsed[meta.key] = round2(rawVal);
      } else if (meta.unit === 'dni') {
        if (!Number.isInteger(rawVal) || rawVal < 1 || rawVal > 366) {
          setStatutoryError(`Pole „${meta.label}” musi być liczbą całkowitą od 1 do 366.`);
          return;
        }
        parsed[meta.key] = rawVal;
      } else {
        if (!Number.isInteger(rawVal) || rawVal < 0 || rawVal > 52) {
          setStatutoryError(`Pole „${meta.label}” musi być liczbą całkowitą od 0 do 52.`);
          return;
        }
        parsed[meta.key] = rawVal;
      }
    }

    const current = getCustomZusRatesOverrides();
    saveCustomZusRatesOverrides({
      ...current,
      statutoryParams: parsed,
    });
    const updatedEffective = getEffectiveStatutoryParams();
    setStatutoryDraft(buildStatutoryDraft(updatedEffective));
    setStatutorySuccess('Zapisano lokalnie parametry ustawowe.');
    notifyRatesUpdated();
  };

  const handleRevertStatutoryParam = (key: keyof ZusStatutoryParams) => {
    const current = getCustomZusRatesOverrides();
    if (!current.statutoryParams) return;
    const nextStatutory = { ...current.statutoryParams };
    delete nextStatutory[key];
    saveCustomZusRatesOverrides({ ...current, statutoryParams: nextStatutory });
    setStatutoryDraft(buildStatutoryDraft(getEffectiveStatutoryParams()));
    setStatutorySuccess('Cofnięto lokalną zmianę parametru ustawowego.');
    notifyRatesUpdated();
  };

  const handleDownloadJson = () => {
    const jsonContent = buildPublishableZusRatesJson();
    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'zusRatesData.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDownloadConfirmed(true);
  };

  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText(GITHUB_TARGET_PATH);
      setCopiedPath(true);
      window.setTimeout(() => setCopiedPath(false), 2200);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = GITHUB_TARGET_PATH;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedPath(true);
      window.setTimeout(() => setCopiedPath(false), 2200);
    }
  };

  const handleConfirmResetAll = () => {
    resetCustomZusRatesOverrides();
    setStatutoryDraft(buildStatutoryDraft(getEffectiveStatutoryParams()));
    setAnnualPref30('');
    setAnnualFull60('');
    setAnnualMax250('');
    setAnnualYear(String(getLatestConfiguredYear() + 1));
    setQuarterAmount('');
    setAnnualError(null);
    setQuarterError(null);
    setStatutoryError(null);
    setAnnualSuccess(null);
    setQuarterSuccess(null);
    setStatutorySuccess(null);
    setConfirmResetOpen(false);
    setReviewStepOpen(false);
    setDownloadConfirmed(false);
    notifyRatesUpdated();
  };

  const sourceBadge = (isLocal: boolean) => (
    <span
      className={`inline-block border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${
        isLocal
          ? 'border-[#0141E4]/40 bg-[#EEF3FF] text-[#0141E4]'
          : 'border-[#E1E6EF] bg-[#F3F5F8] text-[#525B66]'
      }`}
    >
      {isLocal ? 'Lokalne' : 'Wbudowane'}
    </span>
  );

  return (
    <div className="space-y-6 text-sm text-[#1F242E]">
      {/* Pasek aktualności wskaźników ZUS/GUS */}
      <div
        data-testid="rates-freshness-bar"
        className="flex flex-wrap items-center justify-between gap-2 border border-[#E1E6EF] bg-[#F3F5F8] px-3.5 py-2.5 text-xs text-[#1C244B]"
      >
        <span>
          Zakres stawek ZUS:{' '}
          <strong className="font-mono tabular-nums">
            {minConfiguredYear}–{maxConfiguredYear}
          </strong>
          {' · '}Ostatni kwartał GUS:{' '}
          <strong className="font-semibold">{latestQuarterShortLabel}</strong>
        </span>
        {hasLocalOverrides && (
          <span className="border border-[#0141E4]/35 bg-[#EEF3FF] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0141E4]">
            Aktywne nadpisania lokalne
          </span>
        )}
      </div>

      {/* Tryb odblokowany — baner administratora */}
      {isUnlocked && (
        <div className="border border-[#0141E4]/35 bg-[#EEF3FF] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[#1C244B]">
              <Unlock className="h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
              <span className="font-display text-sm font-semibold">
                Tryb edycji administratora (odblokowany)
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setReviewStepOpen(false);
                onLock();
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#1C244B] bg-white px-3.5 py-2 text-xs font-medium text-[#1C244B] transition-colors hover:bg-[#1C244B] hover:text-white"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Zablokuj edycję
            </button>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-[#1F242E]">
            Zapisane zmiany działają od razu lokalnie na tym urządzeniu (zostają zapamiętane także po
            odświeżeniu strony). Aby udostępnić je wszystkim użytkownikom, przejdź do podsumowania
            zmian na dole i wgraj jeden plik <code className="font-mono font-semibold">zusRatesData.json</code>{' '}
            na GitHub.
          </p>
        </div>
      )}

      {/* TABELA 1: Stawki roczne ZUS */}
      <section className="space-y-3 border border-[#E1E6EF] bg-white p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            1. Stawki roczne ZUS (podstawy wymiaru)
          </h3>
          <span className="font-mono text-[11px] text-[#525B66]">
            {annualRows.length} roczników
          </span>
        </div>

        {/* Karty mobilne (sm:hidden) */}
        <div className="space-y-2.5 sm:hidden" data-testid="annual-rates-mobile-cards">
          {annualRows.map(({ year, bases, isLocal }) => (
            <article key={year} className="border border-[#E1E6EF] bg-[#F8FAFC] p-3 text-xs">
              <div className="flex items-center justify-between gap-2 border-b border-[#E1E6EF] pb-2">
                <span className="font-mono text-sm font-semibold text-[#1C244B]">Rok {year}</span>
                {showSourceColumn && sourceBadge(isLocal)}
              </div>
              <dl className="mt-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#525B66]">30% [05 70]</dt>
                  <dd className="font-mono font-medium tabular-nums text-[#1F242E]">
                    {formatPLN(bases.preferential30)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#525B66]">60% [05 10 / 05 11]</dt>
                  <dd className="font-mono font-medium tabular-nums text-[#1F242E]">
                    {formatPLN(bases.full60)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#525B66]">Limit 250%</dt>
                  <dd className="font-mono font-semibold tabular-nums text-[#1C244B]">
                    {formatPLN(bases.max250)}
                  </dd>
                </div>
              </dl>
              {isUnlocked && (
                <div className="mt-2.5 flex items-center gap-2 border-t border-[#E1E6EF] pt-2">
                  <button
                    type="button"
                    onClick={() => handleEditAnnualRow(year)}
                    className="inline-flex min-h-[44px] items-center gap-1 border border-[#E1E6EF] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4] sm:min-h-[36px]"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    Edytuj
                  </button>
                  {isLocal && (
                    <button
                      type="button"
                      onClick={() => handleRevertAnnualRow(year)}
                      className="inline-flex min-h-[44px] items-center gap-1 border border-red-200 bg-white px-2.5 py-1 text-[11px] font-medium text-red-700 hover:border-red-600 sm:min-h-[36px]"
                    >
                      Cofnij
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>

        {/* Tabela desktopowa (hidden sm:block) */}
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E1E6EF] bg-[#F3F5F8] text-[#1C244B]">
                <th className="px-2.5 py-2 font-display font-semibold">Rok</th>
                <th className="px-2.5 py-2 text-right font-display font-semibold">30% [05 70]</th>
                <th className="px-2.5 py-2 text-right font-display font-semibold">
                  60% [05 10 / 05 11]
                </th>
                <th className="px-2.5 py-2 text-right font-display font-semibold">Limit 250%</th>
                {showSourceColumn && (
                  <th className="px-2.5 py-2 font-display font-semibold">Źródło</th>
                )}
                {isUnlocked && (
                  <th className="px-2.5 py-2 text-right font-display font-semibold">Akcje</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E6EF]">
              {annualRows.map(({ year, bases, isLocal }) => (
                <tr key={year} className="hover:bg-[#F8FAFC]">
                  <td className="px-2.5 py-2 font-mono font-semibold text-[#1C244B]">{year}</td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                    {formatPLN(bases.preferential30)}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                    {formatPLN(bases.full60)}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                    {formatPLN(bases.max250)}
                  </td>
                  {showSourceColumn && <td className="px-2.5 py-2">{sourceBadge(isLocal)}</td>}
                  {isUnlocked && (
                    <td className="px-2.5 py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEditAnnualRow(year)}
                          className="inline-flex min-h-[36px] items-center gap-1 border border-[#E1E6EF] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          Edytuj
                        </button>
                        {isLocal && (
                          <button
                            type="button"
                            onClick={() => handleRevertAnnualRow(year)}
                            className="inline-flex min-h-[36px] items-center gap-1 border border-red-200 bg-white px-2.5 py-1 text-[11px] font-medium text-red-700 hover:border-red-600"
                          >
                            Cofnij
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {isUnlocked && (
          <form
            ref={annualFormRef}
            onSubmit={handleSaveAnnual}
            className="mt-3 space-y-3 border-t border-[#E1E6EF] bg-[#F3F5F8] p-3.5"
          >
            <p className="font-display text-xs font-semibold text-[#1C244B]">
              Dodaj lub zaktualizuj rok ZUS
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label htmlFor="admin-annual-year" className="block text-[11px] font-medium text-[#1C244B]">
                  Rok
                </label>
                <input
                  id="admin-annual-year"
                  type="text"
                  inputMode="numeric"
                  value={annualYear}
                  onChange={(e) => setAnnualYear(e.target.value.replace(/\D+/g, '').slice(0, 4))}
                  className="mt-1 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 font-mono text-base tabular-nums focus:border-[#0141E4] focus:outline-none sm:text-sm"
                />
              </div>
              <div>
                <label htmlFor="admin-annual-30" className="block text-[11px] font-medium text-[#1C244B]">
                  30% [05 70] (zł)
                </label>
                <input
                  id="admin-annual-30"
                  type="text"
                  inputMode="decimal"
                  placeholder="np. 1550,00"
                  value={annualPref30}
                  aria-invalid={annualPref30ExceedsLimit}
                  onChange={(e) => setAnnualPref30(e.target.value)}
                  className={`mt-1 min-h-[44px] w-full border bg-white px-3 text-right font-mono text-base tabular-nums focus:outline-none sm:text-sm ${
                    annualPref30ExceedsLimit
                      ? 'border-red-600 focus:border-red-700'
                      : 'border-[#E1E6EF] focus:border-[#0141E4]'
                  }`}
                />
              </div>
              <div>
                <label htmlFor="admin-annual-60" className="block text-[11px] font-medium text-[#1C244B]">
                  60% [05 10] (zł)
                </label>
                <input
                  id="admin-annual-60"
                  type="text"
                  inputMode="decimal"
                  placeholder="np. 6300,00"
                  value={annualFull60}
                  aria-invalid={annualFull60ExceedsLimit}
                  onChange={(e) => setAnnualFull60(e.target.value)}
                  className={`mt-1 min-h-[44px] w-full border bg-white px-3 text-right font-mono text-base tabular-nums focus:outline-none sm:text-sm ${
                    annualFull60ExceedsLimit
                      ? 'border-red-600 focus:border-red-700'
                      : 'border-[#E1E6EF] focus:border-[#0141E4]'
                  }`}
                />
              </div>
              <div>
                <label htmlFor="admin-annual-250" className="block text-[11px] font-medium text-[#1C244B]">
                  Limit 250% (zł)
                </label>
                <input
                  id="admin-annual-250"
                  type="text"
                  inputMode="decimal"
                  placeholder="np. 26250,00"
                  value={annualMax250}
                  aria-invalid={annualMax250ExceedsLimit}
                  onChange={(e) => setAnnualMax250(e.target.value)}
                  className={`mt-1 min-h-[44px] w-full border bg-white px-3 text-right font-mono text-base tabular-nums focus:outline-none sm:text-sm ${
                    annualMax250ExceedsLimit
                      ? 'border-red-600 focus:border-red-700'
                      : 'border-[#E1E6EF] focus:border-[#0141E4]'
                  }`}
                />
              </div>
            </div>

            {effectiveAnnualError && (
              <p role="alert" className="flex items-start gap-1.5 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{effectiveAnnualError}</span>
              </p>
            )}
            {annualSuccess && (
              <p role="status" className="flex items-start gap-1.5 text-xs text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{annualSuccess}</span>
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleComputeMax250From60}
                className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#E1E6EF] bg-white px-3.5 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
              >
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                Wylicz 250% z 60%
              </button>
              <button
                type="submit"
                disabled={annualExceedsLimit}
                className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#0141E4] px-4 py-2 text-xs font-medium text-white hover:bg-[#1C244B] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Zapisz rok
              </button>
            </div>
          </form>
        )}
      </section>

      {/* TABELA 2: Limity kwartalne GUS */}
      <section className="space-y-3 border border-[#E1E6EF] bg-white p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            2. Limity kwartalne GUS — L4 po ustaniu JDG (pkt 348)
          </h3>
          <span className="font-mono text-[11px] text-[#525B66]">
            {quarterRows.length} kwartałów
          </span>
        </div>

        {/* Karty mobilne (sm:hidden) */}
        <div
          className="max-h-72 space-y-2 overflow-y-auto sm:hidden"
          data-testid="quarter-rates-mobile-cards"
        >
          {quarterRows.map(({ quarterKey, entry, isLocal }) => (
            <article key={quarterKey} className="border border-[#E1E6EF] bg-[#F8FAFC] p-3 text-xs">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono font-semibold text-[#1C244B]">{quarterKey}</span>
                <span className="font-mono font-semibold tabular-nums text-[#0141E4]">
                  {formatPLN(entry.amount)}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[11px] text-[#525B66]">{entry.periodLabel}</span>
                {showSourceColumn && sourceBadge(isLocal)}
              </div>
              {isUnlocked && (
                <div className="mt-2 flex items-center gap-2 border-t border-[#E1E6EF] pt-2">
                  <button
                    type="button"
                    onClick={() => handleEditQuarterRow(quarterKey)}
                    className="inline-flex min-h-[44px] items-center gap-1 border border-[#E1E6EF] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4] sm:min-h-[36px]"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    Edytuj
                  </button>
                  {isLocal && (
                    <button
                      type="button"
                      onClick={() => handleRevertQuarterRow(quarterKey)}
                      className="inline-flex min-h-[44px] items-center gap-1 border border-red-200 bg-white px-2.5 py-1 text-[11px] font-medium text-red-700 hover:border-red-600 sm:min-h-[36px]"
                    >
                      Cofnij
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>

        {/* Tabela desktopowa (hidden sm:block) */}
        <div className="hidden max-h-72 overflow-x-auto overflow-y-auto border border-[#E1E6EF] sm:block">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-[#F3F5F8]">
              <tr className="border-b border-[#E1E6EF] text-[#1C244B]">
                <th className="px-2.5 py-2 font-display font-semibold">Kwartał</th>
                <th className="px-2.5 py-2 font-display font-semibold">Okres w ZUS</th>
                <th className="px-2.5 py-2 text-right font-display font-semibold">Kwota 100%</th>
                {showSourceColumn && (
                  <th className="px-2.5 py-2 font-display font-semibold">Źródło</th>
                )}
                {isUnlocked && (
                  <th className="px-2.5 py-2 text-right font-display font-semibold">Akcje</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E6EF]">
              {quarterRows.map(({ quarterKey, entry, isLocal }) => (
                <tr key={quarterKey} className="hover:bg-[#F8FAFC]">
                  <td className="px-2.5 py-2 font-mono font-semibold text-[#1C244B]">
                    {quarterKey}
                  </td>
                  <td className="px-2.5 py-2 text-[#1F242E]">{entry.periodLabel}</td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                    {formatPLN(entry.amount)}
                  </td>
                  {showSourceColumn && <td className="px-2.5 py-2">{sourceBadge(isLocal)}</td>}
                  {isUnlocked && (
                    <td className="px-2.5 py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEditQuarterRow(quarterKey)}
                          className="inline-flex min-h-[36px] items-center gap-1 border border-[#E1E6EF] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          Edytuj
                        </button>
                        {isLocal && (
                          <button
                            type="button"
                            onClick={() => handleRevertQuarterRow(quarterKey)}
                            className="inline-flex min-h-[36px] items-center gap-1 border border-red-200 bg-white px-2.5 py-1 text-[11px] font-medium text-red-700 hover:border-red-600"
                          >
                            Cofnij
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {isUnlocked && (
          <form
            ref={quarterFormRef}
            onSubmit={handleSaveQuarter}
            className="mt-3 space-y-3 border-t border-[#E1E6EF] bg-[#F3F5F8] p-3.5"
          >
            <p className="font-display text-xs font-semibold text-[#1C244B]">
              Dodaj lub zaktualizuj kwartał GUS
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="admin-quarter-year" className="block text-[11px] font-medium text-[#1C244B]">
                  Rok komunikatu GUS
                </label>
                <input
                  id="admin-quarter-year"
                  type="text"
                  inputMode="numeric"
                  value={quarterYear}
                  onChange={(e) => setQuarterYear(e.target.value.replace(/\D+/g, '').slice(0, 4))}
                  className="mt-1 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 font-mono text-base tabular-nums focus:border-[#0141E4] focus:outline-none sm:text-sm"
                />
              </div>
              <div>
                <label htmlFor="admin-quarter-num" className="block text-[11px] font-medium text-[#1C244B]">
                  Kwartał
                </label>
                <select
                  id="admin-quarter-num"
                  value={quarterNum}
                  onChange={(e) => setQuarterNum(e.target.value as '1' | '2' | '3' | '4')}
                  className="mt-1 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-base text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-xs"
                >
                  <option value="1">I kwartał (Q1)</option>
                  <option value="2">II kwartał (Q2)</option>
                  <option value="3">III kwartał (Q3)</option>
                  <option value="4">IV kwartał (Q4)</option>
                </select>
              </div>
              <div>
                <label htmlFor="admin-quarter-amount" className="block text-[11px] font-medium text-[#1C244B]">
                  Kwota 100% GUS (zł)
                </label>
                <input
                  id="admin-quarter-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="np. 9500,00"
                  value={quarterAmount}
                  aria-invalid={quarterExceedsLimit}
                  onChange={(e) => setQuarterAmount(e.target.value)}
                  className={`mt-1 min-h-[44px] w-full border bg-white px-3 text-right font-mono text-base tabular-nums focus:outline-none sm:text-sm ${
                    quarterExceedsLimit
                      ? 'border-red-600 focus:border-red-700'
                      : 'border-[#E1E6EF] focus:border-[#0141E4]'
                  }`}
                />
              </div>
            </div>

            <p className="text-[11px] text-[#525B66]">
              Okres obowiązywania w ZUS:{' '}
              <strong className="font-medium text-[#1C244B]">{liveQuarterLabel}</strong>
            </p>

            {effectiveQuarterError && (
              <p role="alert" className="flex items-start gap-1.5 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{effectiveQuarterError}</span>
              </p>
            )}
            {quarterSuccess && (
              <p role="status" className="flex items-start gap-1.5 text-xs text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{quarterSuccess}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={quarterExceedsLimit}
              className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#0141E4] px-4 py-2 text-xs font-medium text-white hover:bg-[#1C244B] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Zapisz kwartał
            </button>
          </form>
        )}
      </section>

      {/* TABELA 3: Parametry ustawowe */}
      <section className="space-y-3 border border-[#E1E6EF] bg-white p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            3. Parametry ustawowe (ustawa zasiłkowa)
          </h3>
          <span className="font-mono text-[11px] text-[#525B66]">
            {STATUTORY_PARAM_META.length} parametrów
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E1E6EF] bg-[#F3F5F8] text-[#1C244B]">
                <th className="px-2.5 py-2 font-display font-semibold">Parametr</th>
                <th className="px-2.5 py-2 text-right font-display font-semibold">Wartość</th>
                {showSourceColumn && (
                  <th className="px-2.5 py-2 font-display font-semibold">Źródło</th>
                )}
                {isUnlocked && (
                  <th className="px-2.5 py-2 text-right font-display font-semibold">Akcja</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E6EF]">
              {STATUTORY_PARAM_META.map((meta) => {
                const isLocal = overrides.statutoryParams?.[meta.key] !== undefined;
                return (
                  <tr key={meta.key} className="hover:bg-[#F8FAFC]">
                    <td className="px-2.5 py-2 text-[#1F242E]">
                      <span className="block font-medium text-[#1C244B]">{meta.label}</span>
                      <span className="font-mono text-[10px] text-[#525B66]">
                        {meta.commentaryRef}
                      </span>
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono font-semibold whitespace-nowrap tabular-nums text-[#1C244B]">
                      {formatStatutoryDisplayValue(meta, effectiveStatutory[meta.key])}
                    </td>
                    {showSourceColumn && <td className="px-2.5 py-2">{sourceBadge(isLocal)}</td>}
                    {isUnlocked && (
                      <td className="px-2.5 py-2 text-right whitespace-nowrap">
                        {isLocal ? (
                          <button
                            type="button"
                            onClick={() => handleRevertStatutoryParam(meta.key)}
                            className="inline-flex min-h-[36px] items-center gap-1 border border-red-200 bg-white px-2.5 py-1 text-[11px] font-medium text-red-700 hover:border-red-600"
                          >
                            Cofnij
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#525B66]">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {isUnlocked && (
          <div className="border-t border-[#E1E6EF] pt-3">
            <button
              type="button"
              onClick={() => setStatutoryExpanded((prev) => !prev)}
              aria-expanded={statutoryExpanded}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 border border-[#E1E6EF] bg-[#F3F5F8] px-3.5 py-2.5 text-left text-xs font-semibold text-[#1C244B] hover:border-[#0141E4]"
            >
              <span>Parametry ustawowe (zmiany po nowelizacji ustaw)</span>
              {statutoryExpanded ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
              )}
            </button>

            {statutoryExpanded && (
              <form
                onSubmit={handleSaveStatutory}
                className="mt-2 space-y-3 border border-[#E1E6EF] bg-[#F3F5F8] p-3.5"
              >
                <p className="text-[11px] leading-relaxed text-[#525B66]">
                  Edytuj wyłącznie w przypadku oficjalnej nowelizacji ustawy zasiłkowej. Stawki
                  procentowe wpisuj w procentach (np. <code className="font-mono">13,71</code>,{' '}
                  <code className="font-mono">81,5</code>, <code className="font-mono">70</code>).
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {STATUTORY_PARAM_META.map((meta) => (
                    <div key={meta.key}>
                      <label
                        htmlFor={`admin-stat-${meta.key}`}
                        className="block text-[11px] font-medium text-[#1C244B]"
                      >
                        {meta.label} ({meta.unit})
                      </label>
                      <input
                        id={`admin-stat-${meta.key}`}
                        type="text"
                        inputMode="decimal"
                        value={statutoryDraft[meta.key]}
                        onChange={(e) =>
                          setStatutoryDraft((prev) => ({ ...prev, [meta.key]: e.target.value }))
                        }
                        className="mt-1 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-right font-mono text-base tabular-nums focus:border-[#0141E4] focus:outline-none sm:text-sm"
                      />
                    </div>
                  ))}
                </div>

                {statutoryError && (
                  <p role="alert" className="flex items-start gap-1.5 text-xs text-red-700">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{statutoryError}</span>
                  </p>
                )}
                {statutorySuccess && (
                  <p role="status" className="flex items-start gap-1.5 text-xs text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{statutorySuccess}</span>
                  </p>
                )}

                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#0141E4] px-4 py-2 text-xs font-medium text-white hover:bg-[#1C244B]"
                >
                  Zapisz parametry ustawowe
                </button>
              </form>
            )}
          </div>
        )}
      </section>

      {/* TRYB ZABLOKOWANY: Odblokowanie PIN-em */}
      {!isUnlocked && (
        <section className="space-y-3 border border-[#E1E6EF] bg-[#F3F5F8] p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
            <h3 className="font-display text-sm font-semibold text-[#1C244B]">
              Aktualizacja stawek (tylko administrator)
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[#525B66]">
            Domyślnie widok stawek działa w trybie tylko do odczytu. Aby dodać nowy rok ZUS,
            kwartał GUS lub zaktualizować parametry ustawowe, odblokuj edycję 4-cyfrowym kodem PIN
            administratora.
          </p>

          {!showPinForm ? (
            <button
              type="button"
              onClick={() => {
                setShowPinForm(true);
                setPinError(null);
              }}
              className="inline-flex min-h-[44px] items-center gap-2 border border-[#1C244B] bg-white px-4 py-2 text-xs font-medium text-[#1C244B] transition-colors hover:bg-[#1C244B] hover:text-white"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Odblokuj edycję (PIN)
            </button>
          ) : (
            <form onSubmit={handlePinSubmit} className="space-y-3 border border-[#E1E6EF] bg-white p-3.5">
              <div className="flex flex-wrap items-end gap-2.5">
                <div className="w-40">
                  <label
                    htmlFor="rates-admin-pin"
                    className="block text-xs font-medium text-[#1C244B]"
                  >
                    Kod PIN ({PIN_LENGTH} cyfry)
                  </label>
                  <input
                    ref={pinInputRef}
                    id="rates-admin-pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={PIN_LENGTH}
                    disabled={remainingLockSeconds > 0}
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(sanitizePinInput(e.target.value));
                      setPinError(null);
                    }}
                    placeholder="••••"
                    className="mt-1 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-center font-mono text-base tracking-[0.4em] text-[#1C244B] focus:border-[#0141E4] focus:outline-none disabled:bg-[#F3F5F8]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={remainingLockSeconds > 0}
                  className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#0141E4] px-4 py-2 text-xs font-medium text-white hover:bg-[#1C244B] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  Potwierdź PIN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPinForm(false);
                    setPinInput('');
                    setPinError(null);
                  }}
                  className="inline-flex min-h-[44px] items-center border border-[#E1E6EF] bg-white px-3 py-2 text-xs font-medium text-[#525B66] hover:border-[#1C244B] hover:text-[#1C244B]"
                >
                  Anuluj
                </button>
              </div>

              {remainingLockSeconds > 0 && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  Zbyt wiele nieudanych prób PIN. Odczekaj {remainingLockSeconds} s.
                </p>
              )}
              {pinError && remainingLockSeconds === 0 && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {pinError}
                </p>
              )}
            </form>
          )}
        </section>
      )}

      {/* TRYB ODBLOKOWANY: Dwuetapowa publikacja na GitHub + reset lokalnych nadpisań */}
      {isUnlocked && (
        <section className="space-y-4 border border-[#1C244B]/25 bg-white p-4">
          <div className="flex items-center gap-2">
            <FileJson className="h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
            <h3 className="font-display text-sm font-semibold text-[#1C244B]">
              Publikacja aktualizacji dla wszystkich użytkowników (GitHub)
            </h3>
          </div>

          {hasUnsavedDraft && (
            <div
              role="status"
              className="flex items-start gap-2 border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>
                Masz niezapisane dane w formularzu powyżej — najpierw kliknij Zapisz, aby znalazły
                się w pliku.
              </span>
            </div>
          )}

          {!reviewStepOpen ? (
            <button
              type="button"
              onClick={() => {
                setReviewStepOpen(true);
                setDownloadConfirmed(false);
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#1C244B] px-4 py-3 text-xs font-medium text-white transition-colors hover:bg-[#0141E4]"
            >
              <FileJson className="h-4 w-4" aria-hidden="true" />
              <span>
                Sprawdź zmiany i przygotuj plik do publikacji (
                {formatChangesCountPolish(changesSummary.length)})
              </span>
            </button>
          ) : (
            <div className="space-y-4 border border-[#0141E4]/30 bg-[#F3F5F8] p-4">
              <h4 className="font-display text-sm font-semibold text-[#1C244B]">
                Podsumowanie zmian przed wygenerowaniem pliku
              </h4>

              {changesSummary.length === 0 ? (
                <p className="border border-[#E1E6EF] bg-white p-3 text-xs text-[#525B66]">
                  Brak lokalnych zmian względem wersji wbudowanej na serwerze. Możesz mimo to pobrać
                  aktualną kopię pliku <code className="font-mono">zusRatesData.json</code>.
                </p>
              ) : (
                <ul className="space-y-2">
                  {changesSummary.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-col gap-1.5 border border-[#E1E6EF] bg-white p-3 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    >
                      <div className="flex items-start gap-2">
                        <span
                          className={`mt-0.5 inline-block shrink-0 border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                            item.changeType === 'added'
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-[#0141E4]/35 bg-[#EEF3FF] text-[#0141E4]'
                          }`}
                        >
                          {item.changeType === 'added' ? 'DODANO' : 'ZMIENIONO'}
                        </span>
                        <span className="font-medium text-[#1C244B]">{item.label}</span>
                      </div>
                      <div className="font-mono text-[11px] tabular-nums text-[#1F242E] sm:text-right">
                        {item.before !== null ? (
                          <>
                            <span className="text-[#525B66] line-through">{item.before}</span>
                            <span className="mx-1.5 text-[#0141E4]">→</span>
                            <strong className="font-semibold text-[#1C244B]">{item.after}</strong>
                          </>
                        ) : (
                          <strong className="font-semibold text-emerald-800">{item.after}</strong>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {sanityWarnings.length > 0 && (
                <div
                  role="status"
                  className="space-y-2 border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950"
                >
                  <p className="font-display font-semibold text-amber-950">
                    Ostrzeżenia kontrolne przed publikacją (sprawdź przed pobraniem):
                  </p>
                  {sanityWarnings.map((warning) => (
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

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="inline-flex min-h-[44px] items-center gap-2 bg-[#0141E4] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#1C244B]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Wszystko w porządku — generuj plik zusRatesData.json
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReviewStepOpen(false);
                    setDownloadConfirmed(false);
                  }}
                  className="inline-flex min-h-[44px] items-center border border-[#E1E6EF] bg-white px-4 py-2.5 text-xs font-medium text-[#1C244B] hover:border-[#1C244B]"
                >
                  Wróć i popraw
                </button>
              </div>

              {downloadConfirmed && (
                <div
                  role="status"
                  className="flex items-start gap-2 border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                  <span>
                    Pobrano gotowy plik <code className="font-mono font-semibold">zusRatesData.json</code>.
                    Wgraj go do folderu <code className="font-mono">src/data/</code> na GitHubie
                    zgodnie z instrukcją poniżej.
                  </span>
                </div>
              )}

              {/* Stała ramka: Gdzie wkleić plik na koncie GitHub */}
              <div className="space-y-2.5 border border-[#E1E6EF] bg-white p-3.5 text-xs">
                <p className="font-display font-semibold text-[#1C244B]">
                  Gdzie wkleić plik na koncie GitHub
                </p>
                <div className="space-y-1.5">
                  <p>
                    <span className="text-[#525B66]">Repozytorium:</span>{' '}
                    <code className="font-mono font-medium text-[#1C244B]">{GITHUB_REPO_SLUG}</code>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span>
                      <span className="text-[#525B66]">Ścieżka docelowa:</span>{' '}
                      <code className="font-mono font-semibold text-[#0141E4]">
                        {GITHUB_TARGET_PATH}
                      </code>
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyPath}
                      className="inline-flex min-h-[44px] items-center gap-1 border border-[#E1E6EF] bg-[#F3F5F8] px-2.5 py-1 text-[11px] font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4] sm:min-h-[36px]"
                    >
                      {copiedPath ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                          Skopiowano
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          Kopiuj ścieżkę
                        </>
                      )}
                    </button>
                    <span role="status" aria-live="polite" className="sr-only">
                      {copiedPath ? 'Skopiowano ścieżkę pliku do schowka.' : ''}
                    </span>
                  </div>
                </div>

                <a
                  href={GITHUB_FOLDER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#0141E4] bg-[#EEF3FF] px-3.5 py-2 text-xs font-medium text-[#0141E4] transition-colors hover:bg-[#0141E4] hover:text-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Otwórz folder src/data/ na GitHubie
                </a>

                <ol className="list-decimal space-y-1 pl-4 leading-relaxed text-[#1F242E]">
                  <li>
                    Otwórz link powyżej (wejdzie prosto w folder{' '}
                    <code className="font-mono">src/data/</code> na GitHubie).
                  </li>
                  <li>
                    Kliknij <strong>Add file → Upload files</strong> i przeciągnij pobrany plik{' '}
                    <code className="font-mono">zusRatesData.json</code> (zastąpi obecny).
                  </li>
                  <li>
                    Kliknij zielony przycisk <strong>Commit changes</strong> — GitHub Actions sam
                    przetestuje i opublikuje aktualizację dla wszystkich w ok. 1–2 minuty (po
                    odświeżeniu strony lokalne nadpisania posprzątają się automatycznie).
                  </li>
                </ol>
              </div>
            </div>
          )}

          {/* Reset lokalnych nadpisań (inline confirmation, bez window.confirm) */}
          {hasLocalOverrides && (
            <div className="border-t border-[#E1E6EF] pt-3">
              {!confirmResetOpen ? (
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(true)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 transition-colors hover:border-red-700 hover:bg-red-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Przywróć wszystkie stawki wbudowane
                </button>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2.5 border border-red-300 bg-red-50 p-3 text-xs text-red-950">
                  <span>
                    Czy na pewno usunąć wszystkie lokalne nadpisania i wrócić do stawek z serwera?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmResetAll}
                      className="inline-flex min-h-[40px] items-center bg-red-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-red-800"
                    >
                      Tak, przywróć
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetOpen(false)}
                      className="inline-flex min-h-[40px] items-center border border-[#E1E6EF] bg-white px-3 py-1.5 text-xs font-medium text-[#1C244B] hover:border-[#1C244B]"
                    >
                      Anuluj
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
