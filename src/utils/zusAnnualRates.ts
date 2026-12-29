/**
 * Roczne wskaźniki i domyślne najniższe/maksymalne podstawy wymiaru składek ZUS (2023–2027+).
 *
 * Jak dopisać stawki na 2028 r. (po ich oficjalnym ogłoszeniu):
 * 1. Dodaj wpis `2028` w tabeli `ZUS_ANNUAL_REFERENCE_BASES` poniżej (30% płacy minimalnej,
 *    60% prognozowanego przeciętnego wynagrodzenia, limit 250% dobrowolnego chorobowego).
 * 2. Zaktualizuj `ZUS_LATEST_CONFIGURED_YEAR = 2028` oraz `FALLBACK_LATEST_YEAR_BASES`.
 */

export interface ZusAnnualReferenceBases {
  /** 30% minimalnego wynagrodzenia (preferencyjny ZUS — kod 05 70 / minimum dla 05 90) */
  preferential30: number;
  /** 60% prognozowanego przeciętnego wynagrodzenia (pełny ZUS — kod 05 10 oraz pkt 355) */
  full60: number;
  /** 250% prognozowanego przeciętnego wynagrodzenia (górny limit dobrowolnego chorobowego — pkt 346) */
  max250: number;
}

export const ZUS_MIN_CONFIGURED_YEAR = 2023;
export const ZUS_LATEST_CONFIGURED_YEAR = 2027;

const FALLBACK_MIN_YEAR_BASES: ZusAnnualReferenceBases = {
  preferential30: 1080.0, // 30% z 3600 zł (od VII 2023)
  full60: 4161.0,
  max250: 17337.5,
};

const FALLBACK_LATEST_YEAR_BASES: ZusAnnualReferenceBases = {
  preferential30: 1485.0,
  full60: 6019.8,
  max250: 25082.5,
};

export const ZUS_ANNUAL_REFERENCE_BASES: Record<number, ZusAnnualReferenceBases> = {
  2023: FALLBACK_MIN_YEAR_BASES,
  2024: {
    preferential30: 1290.0,
    full60: 4694.4,
    max250: 19560.0,
  },
  2025: {
    preferential30: 1399.8,
    full60: 5203.8,
    max250: 21682.5,
  },
  2026: {
    preferential30: 1441.8,
    full60: 5652.0,
    max250: 23550.0,
  },
  2027: FALLBACK_LATEST_YEAR_BASES,
  // Szablon pod dopisanie roku 2028 (odkomentuj po ogłoszeniu wskaźników i ustaw ZUS_LATEST_CONFIGURED_YEAR = 2028):
  // 2028: {
  //   preferential30: 0,
  //   full60: 0,
  //   max250: 0,
  // },
};

/**
 * Pomocnicze domyślne najniższe podstawy (użytkownik może ręcznie wpisać własną w każdym miesiącu wg pkt 354).
 */
export function getReferenceBasesForYear(year: number): ZusAnnualReferenceBases {
  if (year <= ZUS_MIN_CONFIGURED_YEAR) {
    return { ...(ZUS_ANNUAL_REFERENCE_BASES[ZUS_MIN_CONFIGURED_YEAR] ?? FALLBACK_MIN_YEAR_BASES) };
  }
  const exactYear = ZUS_ANNUAL_REFERENCE_BASES[year];
  if (exactYear) {
    return { ...exactYear };
  }
  return {
    ...(ZUS_ANNUAL_REFERENCE_BASES[ZUS_LATEST_CONFIGURED_YEAR] ?? FALLBACK_LATEST_YEAR_BASES),
  };
}

export interface ZusPostTitleCapInfo {
  amount: number;
  periodLabel: string;
  isForecast: boolean;
}

/**
 * Pkt 348 Komentarza ZUS: podstawa wymiaru zasiłku chorobowego po ustaniu tytułu ubezpieczenia
 * nie może przekroczyć 100% przeciętnego miesięcznego wynagrodzenia ogłaszanego dla celów emerytalnych.
 * Kwota jest ustalana na okres 3 miesięcy, poczynając od 3. miesiąca każdego kwartału (III, VI, IX, XII).
 */
export const ZUS_POST_TITLE_L4_CAPS_100: Record<string, { amount: number; periodLabel: string }> = {
  '2022-Q4': { amount: 6733.49, periodLabel: 'IV kw. 2022 (III–V 2023)' },
  '2023-Q1': { amount: 7124.26, periodLabel: 'I kw. 2023 (VI–VIII 2023)' },
  '2023-Q2': { amount: 7005.76, periodLabel: 'II kw. 2023 (IX–XI 2023)' },
  '2023-Q3': { amount: 7194.95, periodLabel: 'III kw. 2023 (XII 2023–II 2024)' },
  '2023-Q4': { amount: 7540.36, periodLabel: 'IV kw. 2023 (III–V 2024)' },
  '2024-Q1': { amount: 8147.38, periodLabel: 'I kw. 2024 (VI–VIII 2024)' },
  '2024-Q2': { amount: 8038.41, periodLabel: 'II kw. 2024 (IX–XI 2024)' },
  '2024-Q3': { amount: 8161.62, periodLabel: 'III kw. 2024 (XII 2024–II 2025)' },
  '2024-Q4': { amount: 8477.21, periodLabel: 'IV kw. 2024 (III–V 2025)' },
  '2025-Q1': { amount: 8962.28, periodLabel: 'I kw. 2025 (VI–VIII 2025)' },
  '2025-Q2': { amount: 8748.63, periodLabel: 'II kw. 2025 (IX–XI 2025)' },
  '2025-Q3': { amount: 8771.7, periodLabel: 'III kw. 2025 (XII 2025–II 2026)' },
  '2025-Q4': { amount: 9197.79, periodLabel: 'IV kw. 2025 (III–V 2026)' },
};

export function getPostTitleL4Cap100ForDate(isoDate: string): ZusPostTitleCapInfo {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    const fallback = getReferenceBasesForYear(ZUS_LATEST_CONFIGURED_YEAR);
    return {
      amount: Math.round((fallback.max250 / 2.5 + Number.EPSILON) * 100) / 100,
      periodLabel: `prognoza ${ZUS_LATEST_CONFIGURED_YEAR}`,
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

  const exact = ZUS_POST_TITLE_L4_CAPS_100[quarterKey];
  if (exact) {
    return { ...exact, isForecast: false };
  }
  if (quarterKey < '2022-Q4') {
    return {
      amount: 6733.49,
      periodLabel: 'przed III 2023 (orientacyjnie IV kw. 2022)',
      isForecast: true,
    };
  }
  const ref = getReferenceBasesForYear(year);
  return {
    amount: Math.round((ref.max250 / 2.5 + Number.EPSILON) * 100) / 100,
    periodLabel: `prognoza ${year}`,
    isForecast: true,
  };
}
