/**
 * Roczne wskaźniki i domyślne najniższe/maksymalne podstawy wymiaru składek ZUS (2023–2026+).
 *
 * Jak dopisać stawki na 2027 r. (po ich oficjalnym ogłoszeniu):
 * 1. Dodaj wpis `2027` w tabeli `ZUS_ANNUAL_REFERENCE_BASES` poniżej (30% płacy minimalnej,
 *    60% prognozowanego przeciętnego wynagrodzenia, limit 250% dobrowolnego chorobowego).
 * 2. Zaktualizuj `ZUS_LATEST_CONFIGURED_YEAR = 2027`.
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
export const ZUS_LATEST_CONFIGURED_YEAR = 2026;

const FALLBACK_MIN_YEAR_BASES: ZusAnnualReferenceBases = {
  preferential30: 1080.0, // 30% z 3600 zł (od VII 2023 – pkt 319)
  full60: 4161.0,
  max250: 17337.5,
};

const FALLBACK_LATEST_YEAR_BASES: ZusAnnualReferenceBases = {
  preferential30: 1441.8,
  full60: 5652.0,
  max250: 23550.0,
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
  2026: FALLBACK_LATEST_YEAR_BASES,
  // Szablon pod dopisanie roku 2027 (odkomentuj po ogłoszeniu wskaźników i ustaw ZUS_LATEST_CONFIGURED_YEAR = 2027):
  // 2027: {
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
