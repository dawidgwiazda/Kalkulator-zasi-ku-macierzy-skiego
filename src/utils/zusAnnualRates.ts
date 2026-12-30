/**
 * Dynamiczna warstwa stawek ZUS, limitów kwartalnych GUS i parametrów ustawowych.
 *
 * Źródło wbudowane: `src/data/zusRatesData.json`.
 * Lokalne nadpisania administratora: `localStorage` pod kluczem `jednazmam_custom_zus_rates_v1`
 * z automatycznym czyszczeniem pozycji zsynchronizowanych po publikacji nowego JSON-a na GitHubie.
 */

import rawRatesData from '../data/zusRatesData.json';

export interface ZusAnnualReferenceBases {
  /** 30% minimalnego wynagrodzenia (preferencyjny ZUS — kod 05 70 / minimum dla 05 90) */
  preferential30: number;
  /** 60% prognozowanego przeciętnego wynagrodzenia (pełny ZUS — kod 05 10 oraz pkt 355) */
  full60: number;
  /** 250% prognozowanego przeciętnego wynagrodzenia (górny limit dobrowolnego chorobowego — pkt 346) */
  max250: number;
}

export interface ZusPostTitleCapEntry {
  amount: number;
  periodLabel: string;
}

export interface ZusPostTitleCapInfo {
  amount: number;
  periodLabel: string;
  isForecast: boolean;
}

export interface ZusStatutoryParams {
  /** Odliczenie składek społecznych od podstawy (domyślnie 0.1371 = 13,71%, pkt 340) */
  socialDeductionRate: number;
  /** Minimalna kwota zasiłku macierzyńskiego netto — świadczenie rodzicielskie (domyślnie 1000 zł, pkt 184) */
  minParentalBenefitNet: number;
  /** Okres wyczekiwania na zasiłek chorobowy w dobrowolnym ubezpieczeniu (domyślnie 90 dni, pkt 13) */
  voluntaryWaitingPeriodDays: number;
  /** Termin złożenia długiego wniosku o 81,5% po porodzie (domyślnie 21 dni, pkt 171) */
  longApplicationDeadlineDays: number;
  /** Maksymalny okres zasiłkowy L4 w ciąży (domyślnie 270 dni, pkt 43) */
  pregnancyMaxL4Days: number;
  /** Stawka zasiłku przy długim wniosku do 21 dni (domyślnie 0.815 = 81,5%, pkt 171) */
  flat815Rate: number;
  /** Stawka zasiłku za urlop rodzicielski w wariancie 100%+70% (domyślnie 0.7 = 70%, pkt 168) */
  splitParentalRate: number;
  /** Stawka zasiłku za nieprzenoszalną część 9 tyg. drugiego rodzica (domyślnie 0.7 = 70%, pkt 170) */
  secondParentRate: number;
  /** Wymiar urlopu ojcowskiego w dniach (domyślnie 14 dni = 2 tyg., pkt 161) */
  paternityDays: number;
  /** Nieprzenoszalna część urlopu rodzicielskiego dla drugiego rodzica w tygodniach (domyślnie 9 tyg., pkt 170) */
  secondParentWeeks: number;
}

export interface ZusRatesDataFile {
  annualBases: Record<string, ZusAnnualReferenceBases>;
  postTitleL4Caps100: Record<string, ZusPostTitleCapEntry>;
  statutoryParams: ZusStatutoryParams;
}

export interface CustomZusRatesOverrides {
  annualBases?: Record<string, ZusAnnualReferenceBases>;
  postTitleL4Caps100?: Record<string, ZusPostTitleCapEntry>;
  statutoryParams?: Partial<ZusStatutoryParams>;
}

export interface ZusRatesDiffItem {
  id: string;
  section: 'annual' | 'quarter' | 'statutory';
  changeType: 'added' | 'modified';
  label: string;
  before: string | null;
  after: string;
}

export interface ZusRatesSanityWarning {
  id: string;
  message: string;
}

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const CUSTOM_ZUS_RATES_STORAGE_KEY = 'jednazmam_custom_zus_rates_v1';

const QUARTER_KEY_REGEX = /^(\d{4})-Q([1-4])$/;
const MIN_OVERRIDE_YEAR = 2020;
const MAX_OVERRIDE_YEAR = 2050;
const MAX_MONEY_CAP = 1_000_000;

function round2Local(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function round4Local(value: number): number {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

function formatPlnLocal(value: number, fractionDigits = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  const fixed = Math.abs(safe).toFixed(fractionDigits);
  const [intPart = '0', decPart] = fixed.split('.');
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  const formatted = decPart !== undefined ? `${groupedInt},${decPart}` : groupedInt;
  return `${safe < 0 ? '−' : ''}${formatted}\u00A0zł`;
}

function formatPercentLocal(rate: number): string {
  const pct = round4Local(rate * 100);
  const raw = Number.isInteger(pct) ? String(pct) : String(pct).replace('.', ',');
  return `${raw}%`;
}

export function formatQuarterPeriodLabel(quarterKey: string): string {
  const match = QUARTER_KEY_REGEX.exec(quarterKey.trim());
  if (!match) return quarterKey;
  const year = Number(match[1]);
  const quarter = Number(match[2]);
  if (quarter === 1) return `I kw. ${year} (VI–VIII ${year})`;
  if (quarter === 2) return `II kw. ${year} (IX–XI ${year})`;
  if (quarter === 3) return `III kw. ${year} (XII ${year}–II ${year + 1})`;
  return `IV kw. ${year} (III–V ${year + 1})`;
}

const BUILT_IN_RAW = rawRatesData as ZusRatesDataFile;

const BUILT_IN_ANNUAL_BASES: Record<number, ZusAnnualReferenceBases> = {};
for (const [yearKey, entry] of Object.entries(BUILT_IN_RAW.annualBases)) {
  const yr = Number(yearKey);
  if (Number.isInteger(yr) && entry) {
    BUILT_IN_ANNUAL_BASES[yr] = {
      preferential30: round2Local(entry.preferential30),
      full60: round2Local(entry.full60),
      max250: round2Local(entry.max250),
    };
  }
}

const BUILT_IN_YEARS_SORTED = Object.keys(BUILT_IN_ANNUAL_BASES)
  .map(Number)
  .sort((a, b) => a - b);

export const ZUS_MIN_CONFIGURED_YEAR = BUILT_IN_YEARS_SORTED[0] ?? 2023;
export const ZUS_LATEST_CONFIGURED_YEAR =
  BUILT_IN_YEARS_SORTED[BUILT_IN_YEARS_SORTED.length - 1] ?? 2027;

const FALLBACK_MIN_YEAR_BASES: ZusAnnualReferenceBases = BUILT_IN_ANNUAL_BASES[
  ZUS_MIN_CONFIGURED_YEAR
] ?? {
  preferential30: 1080.0,
  full60: 4161.0,
  max250: 17337.5,
};

const FALLBACK_LATEST_YEAR_BASES: ZusAnnualReferenceBases = BUILT_IN_ANNUAL_BASES[
  ZUS_LATEST_CONFIGURED_YEAR
] ?? {
  preferential30: 1485.0,
  full60: 6019.8,
  max250: 25082.5,
};

export const ZUS_ANNUAL_REFERENCE_BASES: Record<number, ZusAnnualReferenceBases> = {
  ...BUILT_IN_ANNUAL_BASES,
};

const BUILT_IN_POST_TITLE_CAPS: Record<string, ZusPostTitleCapEntry> = {};
for (const [qKey, entry] of Object.entries(BUILT_IN_RAW.postTitleL4Caps100)) {
  if (QUARTER_KEY_REGEX.test(qKey) && entry) {
    BUILT_IN_POST_TITLE_CAPS[qKey] = {
      amount: round2Local(entry.amount),
      periodLabel: entry.periodLabel || formatQuarterPeriodLabel(qKey),
    };
  }
}

/**
 * Pkt 348 Komentarza ZUS: podstawa wymiaru zasiłku chorobowego po ustaniu tytułu ubezpieczenia
 * nie może przekroczyć 100% przeciętnego miesięcznego wynagrodzenia ogłaszanego dla celów emerytalnych.
 * Kwota jest ustalana na okres 3 miesięcy, poczynając od 3. miesiąca każdego kwartału (III, VI, IX, XII).
 */
export const ZUS_POST_TITLE_L4_CAPS_100: Record<string, ZusPostTitleCapEntry> = {
  ...BUILT_IN_POST_TITLE_CAPS,
};

const BUILT_IN_STATUTORY_PARAMS: ZusStatutoryParams = {
  socialDeductionRate: BUILT_IN_RAW.statutoryParams.socialDeductionRate,
  minParentalBenefitNet: BUILT_IN_RAW.statutoryParams.minParentalBenefitNet,
  voluntaryWaitingPeriodDays: BUILT_IN_RAW.statutoryParams.voluntaryWaitingPeriodDays,
  longApplicationDeadlineDays: BUILT_IN_RAW.statutoryParams.longApplicationDeadlineDays,
  pregnancyMaxL4Days: BUILT_IN_RAW.statutoryParams.pregnancyMaxL4Days,
  flat815Rate: BUILT_IN_RAW.statutoryParams.flat815Rate,
  splitParentalRate: BUILT_IN_RAW.statutoryParams.splitParentalRate,
  secondParentRate: BUILT_IN_RAW.statutoryParams.secondParentRate,
  paternityDays: BUILT_IN_RAW.statutoryParams.paternityDays,
  secondParentWeeks: BUILT_IN_RAW.statutoryParams.secondParentWeeks,
};

export interface StatutoryParamMeta {
  key: keyof ZusStatutoryParams;
  label: string;
  unit: '%' | 'zł' | 'dni' | 'tyg.';
  commentaryRef: string;
}

export const STATUTORY_PARAM_META: readonly StatutoryParamMeta[] = [
  {
    key: 'socialDeductionRate',
    label: 'Odliczenie składek społecznych od podstawy',
    unit: '%',
    commentaryRef: 'pkt 340',
  },
  {
    key: 'minParentalBenefitNet',
    label: 'Minimalny zasiłek macierzyński netto (świadczenie rodzicielskie)',
    unit: 'zł',
    commentaryRef: 'pkt 184, 191',
  },
  {
    key: 'voluntaryWaitingPeriodDays',
    label: 'Okres wyczekiwania na L4 w dobrowolnym chorobowym',
    unit: 'dni',
    commentaryRef: 'pkt 13, 26',
  },
  {
    key: 'longApplicationDeadlineDays',
    label: 'Termin na długi wniosek po porodzie (81,5%)',
    unit: 'dni',
    commentaryRef: 'pkt 171, 181',
  },
  {
    key: 'pregnancyMaxL4Days',
    label: 'Maksymalny okres zasiłkowy L4 w ciąży',
    unit: 'dni',
    commentaryRef: 'pkt 43',
  },
  {
    key: 'flat815Rate',
    label: 'Stawka przy długim wniosku (macierzyński + rodzicielski)',
    unit: '%',
    commentaryRef: 'pkt 171',
  },
  {
    key: 'splitParentalRate',
    label: 'Stawka za urlop rodzicielski (wariant 100% + 70%)',
    unit: '%',
    commentaryRef: 'pkt 168',
  },
  {
    key: 'secondParentRate',
    label: 'Stawka za część dla drugiego rodzica',
    unit: '%',
    commentaryRef: 'pkt 170',
  },
  {
    key: 'paternityDays',
    label: 'Wymiar urlopu ojcowskiego',
    unit: 'dni',
    commentaryRef: 'pkt 161, 164',
  },
  {
    key: 'secondParentWeeks',
    label: 'Nieprzenoszalna część rodzicielskiego dla drugiego rodzica',
    unit: 'tyg.',
    commentaryRef: 'pkt 170',
  },
] as const;

let inMemoryOverrides: CustomZusRatesOverrides = {};

function getBrowserStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isPositiveFiniteMoney(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0 && val <= MAX_MONEY_CAP;
}

function isValidRate(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0 && val <= 1;
}

function isValidIntegerInRange(val: unknown, min: number, max: number): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val >= min && val <= max;
}

export function sanitizeCustomZusRatesOverrides(raw: unknown): CustomZusRatesOverrides {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const obj = raw as Record<string, unknown>;
  const result: CustomZusRatesOverrides = {};

  if (obj.annualBases && typeof obj.annualBases === 'object' && !Array.isArray(obj.annualBases)) {
    const cleanAnnual: Record<string, ZusAnnualReferenceBases> = {};
    for (const [yearKey, rawEntry] of Object.entries(obj.annualBases as Record<string, unknown>)) {
      if (!/^\d{4}$/.test(yearKey)) continue;
      const yearNum = Number(yearKey);
      if (yearNum < MIN_OVERRIDE_YEAR || yearNum > MAX_OVERRIDE_YEAR) continue;
      if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) continue;
      const rec = rawEntry as Record<string, unknown>;
      if (
        !isPositiveFiniteMoney(rec.preferential30) ||
        !isPositiveFiniteMoney(rec.full60) ||
        !isPositiveFiniteMoney(rec.max250)
      ) {
        continue;
      }
      const p30 = round2Local(rec.preferential30);
      const f60 = round2Local(rec.full60);
      const m250 = round2Local(rec.max250);
      if (!(p30 < f60 && f60 < m250)) continue;
      cleanAnnual[String(yearNum)] = {
        preferential30: p30,
        full60: f60,
        max250: m250,
      };
    }
    if (Object.keys(cleanAnnual).length > 0) {
      result.annualBases = cleanAnnual;
    }
  }

  if (
    obj.postTitleL4Caps100 &&
    typeof obj.postTitleL4Caps100 === 'object' &&
    !Array.isArray(obj.postTitleL4Caps100)
  ) {
    const cleanCaps: Record<string, ZusPostTitleCapEntry> = {};
    for (const [qKey, rawEntry] of Object.entries(
      obj.postTitleL4Caps100 as Record<string, unknown>
    )) {
      const match = QUARTER_KEY_REGEX.exec(qKey);
      if (!match) continue;
      const yearNum = Number(match[1]);
      if (yearNum < MIN_OVERRIDE_YEAR || yearNum > MAX_OVERRIDE_YEAR) continue;
      if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) continue;
      const rec = rawEntry as Record<string, unknown>;
      if (!isPositiveFiniteMoney(rec.amount)) continue;
      const label =
        typeof rec.periodLabel === 'string' && rec.periodLabel.trim().length > 0
          ? rec.periodLabel.trim().slice(0, 80)
          : formatQuarterPeriodLabel(qKey);
      cleanCaps[qKey] = {
        amount: round2Local(rec.amount),
        periodLabel: label,
      };
    }
    if (Object.keys(cleanCaps).length > 0) {
      result.postTitleL4Caps100 = cleanCaps;
    }
  }

  if (
    obj.statutoryParams &&
    typeof obj.statutoryParams === 'object' &&
    !Array.isArray(obj.statutoryParams)
  ) {
    const rec = obj.statutoryParams as Record<string, unknown>;
    const cleanStatutory: Partial<ZusStatutoryParams> = {};
    if (isValidRate(rec.socialDeductionRate)) {
      cleanStatutory.socialDeductionRate = round4Local(rec.socialDeductionRate);
    }
    if (
      typeof rec.minParentalBenefitNet === 'number' &&
      Number.isFinite(rec.minParentalBenefitNet) &&
      rec.minParentalBenefitNet >= 0 &&
      rec.minParentalBenefitNet <= MAX_MONEY_CAP
    ) {
      cleanStatutory.minParentalBenefitNet = round2Local(rec.minParentalBenefitNet);
    }
    if (isValidIntegerInRange(rec.voluntaryWaitingPeriodDays, 1, 366)) {
      cleanStatutory.voluntaryWaitingPeriodDays = rec.voluntaryWaitingPeriodDays;
    }
    if (isValidIntegerInRange(rec.longApplicationDeadlineDays, 1, 366)) {
      cleanStatutory.longApplicationDeadlineDays = rec.longApplicationDeadlineDays;
    }
    if (isValidIntegerInRange(rec.pregnancyMaxL4Days, 1, 366)) {
      cleanStatutory.pregnancyMaxL4Days = rec.pregnancyMaxL4Days;
    }
    if (isValidRate(rec.flat815Rate)) {
      cleanStatutory.flat815Rate = round4Local(rec.flat815Rate);
    }
    if (isValidRate(rec.splitParentalRate)) {
      cleanStatutory.splitParentalRate = round4Local(rec.splitParentalRate);
    }
    if (isValidRate(rec.secondParentRate)) {
      cleanStatutory.secondParentRate = round4Local(rec.secondParentRate);
    }
    if (isValidIntegerInRange(rec.paternityDays, 1, 366)) {
      cleanStatutory.paternityDays = rec.paternityDays;
    }
    if (isValidIntegerInRange(rec.secondParentWeeks, 0, 52)) {
      cleanStatutory.secondParentWeeks = rec.secondParentWeeks;
    }
    if (Object.keys(cleanStatutory).length > 0) {
      result.statutoryParams = cleanStatutory;
    }
  }

  return result;
}

function numbersEqual(a: number, b: number): boolean {
  return Math.abs(a - b) < 1e-9;
}

export function pruneRedundantOverrides(
  overrides: CustomZusRatesOverrides
): CustomZusRatesOverrides {
  const pruned: CustomZusRatesOverrides = {};

  if (overrides.annualBases) {
    const keptAnnual: Record<string, ZusAnnualReferenceBases> = {};
    for (const [yearKey, entry] of Object.entries(overrides.annualBases)) {
      const builtIn = BUILT_IN_ANNUAL_BASES[Number(yearKey)];
      if (
        builtIn &&
        numbersEqual(entry.preferential30, builtIn.preferential30) &&
        numbersEqual(entry.full60, builtIn.full60) &&
        numbersEqual(entry.max250, builtIn.max250)
      ) {
        continue;
      }
      keptAnnual[yearKey] = { ...entry };
    }
    if (Object.keys(keptAnnual).length > 0) {
      pruned.annualBases = keptAnnual;
    }
  }

  if (overrides.postTitleL4Caps100) {
    const keptCaps: Record<string, ZusPostTitleCapEntry> = {};
    for (const [qKey, entry] of Object.entries(overrides.postTitleL4Caps100)) {
      const builtIn = BUILT_IN_POST_TITLE_CAPS[qKey];
      if (
        builtIn &&
        numbersEqual(entry.amount, builtIn.amount) &&
        entry.periodLabel === builtIn.periodLabel
      ) {
        continue;
      }
      keptCaps[qKey] = { ...entry };
    }
    if (Object.keys(keptCaps).length > 0) {
      pruned.postTitleL4Caps100 = keptCaps;
    }
  }

  if (overrides.statutoryParams) {
    const keptStatutory: Partial<ZusStatutoryParams> = {};
    for (const meta of STATUTORY_PARAM_META) {
      const key = meta.key;
      const val = overrides.statutoryParams[key];
      if (val === undefined) continue;
      if (numbersEqual(val, BUILT_IN_STATUTORY_PARAMS[key])) continue;
      keptStatutory[key] = val;
    }
    if (Object.keys(keptStatutory).length > 0) {
      pruned.statutoryParams = keptStatutory;
    }
  }

  return pruned;
}

function isOverridesEmpty(overrides: CustomZusRatesOverrides): boolean {
  const hasAnnual = Boolean(overrides.annualBases && Object.keys(overrides.annualBases).length > 0);
  const hasCaps = Boolean(
    overrides.postTitleL4Caps100 && Object.keys(overrides.postTitleL4Caps100).length > 0
  );
  const hasStatutory = Boolean(
    overrides.statutoryParams && Object.keys(overrides.statutoryParams).length > 0
  );
  return !hasAnnual && !hasCaps && !hasStatutory;
}

function persistOverridesToStorage(
  pruned: CustomZusRatesOverrides,
  storage: StorageLike | null
): void {
  if (!storage) return;
  try {
    if (isOverridesEmpty(pruned)) {
      storage.removeItem(CUSTOM_ZUS_RATES_STORAGE_KEY);
    } else {
      storage.setItem(CUSTOM_ZUS_RATES_STORAGE_KEY, JSON.stringify(pruned));
    }
  } catch {
    // Tryb prywatny / przepełnione localStorage — zmiany pozostają aktywne w pamięci sesji.
  }
}

export function getCustomZusRatesOverrides(storage?: StorageLike): CustomZusRatesOverrides {
  const targetStorage = storage ?? getBrowserStorage();
  if (!targetStorage) {
    const pruned = pruneRedundantOverrides(inMemoryOverrides);
    inMemoryOverrides = pruned;
    return pruned;
  }

  try {
    const rawText = targetStorage.getItem(CUSTOM_ZUS_RATES_STORAGE_KEY);
    if (!rawText) {
      if (!storage) {
        inMemoryOverrides = {};
      }
      return {};
    }
    const parsed: unknown = JSON.parse(rawText);
    const sanitized = sanitizeCustomZusRatesOverrides(parsed);
    const pruned = pruneRedundantOverrides(sanitized);

    const prunedSerialized = isOverridesEmpty(pruned) ? null : JSON.stringify(pruned);
    if (prunedSerialized !== rawText) {
      persistOverridesToStorage(pruned, targetStorage);
    }

    if (!storage) {
      inMemoryOverrides = pruned;
    }
    return pruned;
  } catch {
    persistOverridesToStorage({}, targetStorage);
    if (!storage) {
      inMemoryOverrides = {};
    }
    return {};
  }
}

export function hasCustomZusRatesOverrides(storage?: StorageLike): boolean {
  return !isOverridesEmpty(getCustomZusRatesOverrides(storage));
}

export function saveCustomZusRatesOverrides(
  overrides: CustomZusRatesOverrides,
  storage?: StorageLike
): CustomZusRatesOverrides {
  const sanitized = sanitizeCustomZusRatesOverrides(overrides);
  const pruned = pruneRedundantOverrides(sanitized);
  const targetStorage = storage ?? getBrowserStorage();
  persistOverridesToStorage(pruned, targetStorage);
  if (!storage) {
    inMemoryOverrides = pruned;
  }
  return pruned;
}

export function resetCustomZusRatesOverrides(storage?: StorageLike): void {
  const targetStorage = storage ?? getBrowserStorage();
  persistOverridesToStorage({}, targetStorage);
  if (!storage) {
    inMemoryOverrides = {};
  }
}

export function getBuiltInStatutoryParams(): ZusStatutoryParams {
  return { ...BUILT_IN_STATUTORY_PARAMS };
}

export function getEffectiveStatutoryParams(storage?: StorageLike): ZusStatutoryParams {
  const overrides = getCustomZusRatesOverrides(storage);
  return {
    ...BUILT_IN_STATUTORY_PARAMS,
    ...(overrides.statutoryParams ?? {}),
  };
}

export function getEffectiveAnnualBases(
  storage?: StorageLike
): Record<number, ZusAnnualReferenceBases> {
  const merged: Record<number, ZusAnnualReferenceBases> = {};
  for (const [yearKey, entry] of Object.entries(BUILT_IN_ANNUAL_BASES)) {
    merged[Number(yearKey)] = { ...entry };
  }
  const overrides = getCustomZusRatesOverrides(storage);
  if (overrides.annualBases) {
    for (const [yearKey, entry] of Object.entries(overrides.annualBases)) {
      merged[Number(yearKey)] = { ...entry };
    }
  }
  return merged;
}

export function getEffectivePostTitleCaps(
  storage?: StorageLike
): Record<string, ZusPostTitleCapEntry> {
  const merged: Record<string, ZusPostTitleCapEntry> = {};
  for (const [qKey, entry] of Object.entries(BUILT_IN_POST_TITLE_CAPS)) {
    merged[qKey] = { ...entry };
  }
  const overrides = getCustomZusRatesOverrides(storage);
  if (overrides.postTitleL4Caps100) {
    for (const [qKey, entry] of Object.entries(overrides.postTitleL4Caps100)) {
      merged[qKey] = { ...entry };
    }
  }
  return merged;
}

export function getLatestConfiguredYear(storage?: StorageLike): number {
  const effective = getEffectiveAnnualBases(storage);
  const years = Object.keys(effective)
    .map(Number)
    .filter((y) => Number.isInteger(y))
    .sort((a, b) => a - b);
  return years[years.length - 1] ?? ZUS_LATEST_CONFIGURED_YEAR;
}

/**
 * Pomocnicze domyślne najniższe podstawy (użytkownik może ręcznie wpisać własną w każdym miesiącu wg pkt 354).
 */
export function getReferenceBasesForYear(year: number): ZusAnnualReferenceBases {
  const effective = getEffectiveAnnualBases();
  const years = Object.keys(effective)
    .map(Number)
    .filter((y) => Number.isInteger(y))
    .sort((a, b) => a - b);
  const minYear = years[0] ?? ZUS_MIN_CONFIGURED_YEAR;
  const maxYear = years[years.length - 1] ?? ZUS_LATEST_CONFIGURED_YEAR;

  if (year <= minYear) {
    return { ...(effective[minYear] ?? FALLBACK_MIN_YEAR_BASES) };
  }
  const exactYear = effective[year];
  if (exactYear) {
    return { ...exactYear };
  }
  if (year > maxYear) {
    return { ...(effective[maxYear] ?? FALLBACK_LATEST_YEAR_BASES) };
  }
  // Gdyby w lokalnych nadpisaniach istniała luka między latami, bierzemy najbliższy wcześniejszy rok
  let nearestLower = minYear;
  for (const y of years) {
    if (y <= year) nearestLower = y;
  }
  return { ...(effective[nearestLower] ?? FALLBACK_LATEST_YEAR_BASES) };
}

export function getPostTitleL4Cap100ForDate(isoDate: string): ZusPostTitleCapInfo {
  const latestYear = getLatestConfiguredYear();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    const fallback = getReferenceBasesForYear(latestYear);
    return {
      amount: round2Local(fallback.max250 / 2.5),
      periodLabel: `prognoza ${latestYear}`,
      isForecast: true,
    };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  let quarterKey: string;
  if (month >= 3 && month <= 5) {
    quarterKey = `${year - 1}-Q4`;
  } else if (month >= 6 && month <= 8) {
    quarterKey = `${year}-Q1`;
  } else if (month >= 9 && month <= 11) {
    quarterKey = `${year}-Q2`;
  } else if (month === 12) {
    quarterKey = `${year}-Q3`;
  } else {
    quarterKey = `${year - 1}-Q3`;
  }

  const effectiveCaps = getEffectivePostTitleCaps();
  const exact = effectiveCaps[quarterKey];
  if (exact) {
    return { ...exact, isForecast: false };
  }

  const sortedQuarterKeys = Object.keys(effectiveCaps).sort();
  const earliestQuarterKey = sortedQuarterKeys[0] ?? '2022-Q4';
  if (quarterKey < earliestQuarterKey) {
    const earliestEntry = effectiveCaps[earliestQuarterKey];
    return {
      amount: earliestEntry?.amount ?? 6733.49,
      periodLabel: 'przed III 2023 (orientacyjnie IV kw. 2022)',
      isForecast: true,
    };
  }

  const ref = getReferenceBasesForYear(year);
  return {
    amount: round2Local(ref.max250 / 2.5),
    periodLabel: `prognoza ${year}`,
    isForecast: true,
  };
}

function formatStatutoryParamDisplay(meta: StatutoryParamMeta, value: number): string {
  if (meta.unit === '%') return formatPercentLocal(value);
  if (meta.unit === 'zł') return formatPlnLocal(value, 2);
  if (meta.unit === 'dni') return `${value} dni`;
  return `${value} tyg.`;
}

export function getZusRatesChangesSummary(storage?: StorageLike): ZusRatesDiffItem[] {
  const overrides = getCustomZusRatesOverrides(storage);
  const items: ZusRatesDiffItem[] = [];

  if (overrides.annualBases) {
    const years = Object.keys(overrides.annualBases).sort((a, b) => Number(a) - Number(b));
    for (const yearKey of years) {
      const next = overrides.annualBases[yearKey];
      if (!next) continue;
      const builtIn = BUILT_IN_ANNUAL_BASES[Number(yearKey)];
      if (!builtIn) {
        items.push({
          id: `annual-${yearKey}-added`,
          section: 'annual',
          changeType: 'added',
          label: `Rok ${yearKey} — stawki roczne ZUS`,
          before: null,
          after: `30%: ${formatPlnLocal(next.preferential30)} · 60%: ${formatPlnLocal(next.full60)} · 250%: ${formatPlnLocal(next.max250)}`,
        });
      } else {
        if (!numbersEqual(next.preferential30, builtIn.preferential30)) {
          items.push({
            id: `annual-${yearKey}-preferential30`,
            section: 'annual',
            changeType: 'modified',
            label: `Rok ${yearKey} — min. 30% (kod 05 70)`,
            before: formatPlnLocal(builtIn.preferential30),
            after: formatPlnLocal(next.preferential30),
          });
        }
        if (!numbersEqual(next.full60, builtIn.full60)) {
          items.push({
            id: `annual-${yearKey}-full60`,
            section: 'annual',
            changeType: 'modified',
            label: `Rok ${yearKey} — pełny ZUS 60% (05 10 / 05 11)`,
            before: formatPlnLocal(builtIn.full60),
            after: formatPlnLocal(next.full60),
          });
        }
        if (!numbersEqual(next.max250, builtIn.max250)) {
          items.push({
            id: `annual-${yearKey}-max250`,
            section: 'annual',
            changeType: 'modified',
            label: `Rok ${yearKey} — limit 250%`,
            before: formatPlnLocal(builtIn.max250),
            after: formatPlnLocal(next.max250),
          });
        }
      }
    }
  }

  if (overrides.postTitleL4Caps100) {
    const qKeys = Object.keys(overrides.postTitleL4Caps100).sort();
    for (const qKey of qKeys) {
      const next = overrides.postTitleL4Caps100[qKey];
      if (!next) continue;
      const builtIn = BUILT_IN_POST_TITLE_CAPS[qKey];
      if (!builtIn) {
        items.push({
          id: `quarter-${qKey}-added`,
          section: 'quarter',
          changeType: 'added',
          label: `Kwartał ${qKey} — ${next.periodLabel}`,
          before: null,
          after: formatPlnLocal(next.amount),
        });
      } else {
        items.push({
          id: `quarter-${qKey}-modified`,
          section: 'quarter',
          changeType: 'modified',
          label: `Kwartał ${qKey} — ${next.periodLabel}`,
          before: formatPlnLocal(builtIn.amount),
          after: formatPlnLocal(next.amount),
        });
      }
    }
  }

  if (overrides.statutoryParams) {
    for (const meta of STATUTORY_PARAM_META) {
      const nextVal = overrides.statutoryParams[meta.key];
      if (nextVal === undefined) continue;
      const builtInVal = BUILT_IN_STATUTORY_PARAMS[meta.key];
      if (numbersEqual(nextVal, builtInVal)) continue;
      items.push({
        id: `statutory-${meta.key}`,
        section: 'statutory',
        changeType: 'modified',
        label: `${meta.label} (${meta.commentaryRef})`,
        before: formatStatutoryParamDisplay(meta, builtInVal),
        after: formatStatutoryParamDisplay(meta, nextVal),
      });
    }
  }

  return items;
}

export function getZusRatesSanityWarnings(storage?: StorageLike): ZusRatesSanityWarning[] {
  const overrides = getCustomZusRatesOverrides(storage);
  const effectiveAnnual = getEffectiveAnnualBases(storage);
  const warnings: ZusRatesSanityWarning[] = [];

  if (overrides.annualBases) {
    const years = Object.keys(overrides.annualBases)
      .map(Number)
      .sort((a, b) => a - b);
    for (const yr of years) {
      const entry = overrides.annualBases[String(yr)];
      if (!entry) continue;

      const expectedMax250 = round2Local((entry.full60 / 0.6) * 2.5);
      if (Math.abs(entry.max250 - expectedMax250) > 1) {
        warnings.push({
          id: `sanity-max250-ratio-${yr}`,
          message: `Rok ${yr}: wpisany limit 250% (${formatPlnLocal(entry.max250)}) odbiega od 250% wyliczonego z podstawy 60% (${formatPlnLocal(expectedMax250)}). Sprawdź, czy nie ma literówki w kwocie.`,
        });
      }

      const prevYear = effectiveAnnual[yr - 1];
      if (prevYear) {
        if (entry.full60 < prevYear.full60) {
          warnings.push({
            id: `sanity-full60-drop-${yr}`,
            message: `Rok ${yr}: pełna podstawa 60% (${formatPlnLocal(entry.full60)}) jest niższa niż w ${yr - 1} r. (${formatPlnLocal(prevYear.full60)}). Upewnij się, że kwota jest prawidłowa.`,
          });
        }
        if (entry.preferential30 < prevYear.preferential30) {
          warnings.push({
            id: `sanity-pref30-drop-${yr}`,
            message: `Rok ${yr}: preferencyjna podstawa 30% (${formatPlnLocal(entry.preferential30)}) jest niższa niż w ${yr - 1} r. (${formatPlnLocal(prevYear.preferential30)}). Upewnij się, że kwota jest prawidłowa.`,
          });
        }
      }
    }
  }

  if (overrides.statutoryParams && Object.keys(overrides.statutoryParams).length > 0) {
    warnings.push({
      id: 'sanity-statutory-modified',
      message:
        'Zmodyfikowano co najmniej jeden parametr ustawowy (sekcja statutoryParams). To rzadka zmiana wymagająca nowelizacji ustawy — zweryfikuj dokładnie wartości przed publikacją.',
    });
  }

  return warnings;
}

export function buildPublishableZusRatesJson(storage?: StorageLike): string {
  const effectiveAnnual = getEffectiveAnnualBases(storage);
  const sortedAnnual: Record<string, ZusAnnualReferenceBases> = {};
  for (const yr of Object.keys(effectiveAnnual)
    .map(Number)
    .sort((a, b) => a - b)) {
    const entry = effectiveAnnual[yr];
    if (entry) {
      sortedAnnual[String(yr)] = {
        preferential30: entry.preferential30,
        full60: entry.full60,
        max250: entry.max250,
      };
    }
  }

  const effectiveCaps = getEffectivePostTitleCaps(storage);
  const sortedCaps: Record<string, ZusPostTitleCapEntry> = {};
  for (const qKey of Object.keys(effectiveCaps).sort()) {
    const entry = effectiveCaps[qKey];
    if (entry) {
      sortedCaps[qKey] = {
        amount: entry.amount,
        periodLabel: entry.periodLabel,
      };
    }
  }

  const effectiveStatutory = getEffectiveStatutoryParams(storage);

  const payload: ZusRatesDataFile = {
    annualBases: sortedAnnual,
    postTitleL4Caps100: sortedCaps,
    statutoryParams: effectiveStatutory,
  };

  return `${JSON.stringify(payload, null, 2)}\n`;
}
