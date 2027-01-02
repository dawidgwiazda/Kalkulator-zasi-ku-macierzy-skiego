import {
  CalculationResult,
  SurveyCalculatorInput,
  formatPolishDate,
  formatShortPolishDate,
} from './maternityCalculator';

export type DocumentChecklistOwner = 'klientka' | 'ksiegowa' | 'wspolne';

export interface DocumentChecklistItem {
  id: string;
  title: string;
  reference: string;
  deadline?: string;
  description: string;
  appliesNow: boolean;
  owner: DocumentChecklistOwner;
}

/**
 * Wspólna lista dokumentów i terminów ZUS dla przedsiębiorców (JDG),
 * wykorzystywana w szufladzie dokumentów oraz w raporcie PDF (A4).
 * Stan prawny: 1 stycznia 2027 r. (eZUS / PUE ZUS, Dz.U. 2026 poz. 1316, poz. 518, poz. 854).
 */
export function buildZusDocumentsChecklist(
  input: SurveyCalculatorInput,
  result: CalculationResult
): DocumentChecklistItem[] {
  const isAdoption =
    input.leaveBasisType === 'adoption_foster' ||
    input.leaveBasisType === 'adoption_foster_age_limited';
  const hasTopUp = result.selected.appliedMinimumTopUp;
  const noSicknessInsurance =
    !result.basis.eligibleForMaternityZus && !result.basis.blockedByDebt;
  const isResigned = result.resignationEqualization.enabled;
  const deadline21BasisLabel =
    input.leaveBasisType === 'birth' ? '21 dni po porodzie' : '21 dni po przyjęciu dziecka';

  return [
    {
      id: 'z3b',
      title: 'Zgłoszenia płatnika ZUS (ZWUA / ZZA / DRA) — brak druku Z-3b',
      reference:
        '§ 3 ust. 1 pkt 2 rozp. MRPiPS (Dz.U. 2026 poz. 1316) · Załącznik nr 24 (Dz.U. 2026 poz. 518) · komunikat eZUS 13.11.2026',
      deadline: 'Od dnia startu zasiłku oraz przy powrocie do JDG (w eZUS / PUE ZUS)',
      description:
        'Dla JDG i osób współpracujących zniesiono obowiązek składania odrębnego druku Z-3b przy wnioskach składanych przez eZUS (PUE ZUS) — wnioski składa się na drukach ZAM (macierzyński / rodzicielski / ojcowski) oraz ZAS-53 (L4). Obowiązki księgowej: od dnia porodu/przyjęcia złóż ZWUA i ZZA z kodem bazowym (dla miesięcy niepełnych lub przy zasiłku > 1 000 zł) albo z kodem zwolnienia ze składki zdrowotnej 05 80 (JDG) / 05 81 (osoba współpracująca) z Załącznika nr 24 dla pełnych miesięcy z zasiłkiem ≤ 1 000 zł (art. 82 ust. 9a u.ś.o.z.). Po zakończeniu urlopu: ZWUA, ponowne ZUA i rozliczenie DRA.',
      appliesNow: !noSicknessInsurance,
      owner: 'ksiegowa',
    },
    {
      id: 'z10',
      title: 'Oświadczenie Z-10 (po ustaniu tytułu ubezpieczenia)',
      reference:
        'Art. 7, art. 13, art. 46 i art. 61b ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854) · § 2 rozp. MRPiPS (Dz.U. 2026 poz. 1316)',
      deadline: 'Jednorazowo po ustaniu tytułu ubezpieczenia chorobowego (eZUS / PUE ZUS)',
      description:
        'Wymagane dodatkowo, jeśli w okresie niezdolności do pracy lub przed zdarzeniem ustał tytuł ubezpieczenia (np. zamknięcie albo zawieszenie działalności). Wyłączenie na wniosek przy dalszym prowadzeniu JDG nie daje zasiłku po ustaniu (pkt 52). Po ustaniu tytułu limit 100% przeciętnego wynagrodzenia dotyczy wyłącznie L4 (nie dotyczy kontynuacji macierzyńskiego).',
      appliesNow: !noSicknessInsurance && input.l4TitleEndedBeforeEvent,
      owner: 'ksiegowa',
    },
    {
      id: 'l4-b',
      title: 'Zwolnienie lekarskie e-ZLA z kodem „B” + wniosek ZAS-53 w eZUS (ciąża — 100%)',
      reference:
        'Art. 8 ust. 2, art. 11 ust. 2 pkt 1, art. 59 ust. 5e, art. 68e ust. 4 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854) · § 3 ust. 1 pkt 2 (Dz.U. 2026 poz. 1316)',
      deadline: input.plannedL4Date
        ? `Planowane L4 od ${formatShortPolishDate(input.plannedL4Date)}`
        : 'Na okres niezdolności do pracy w ciąży',
      description:
        'Podstawą wypłaty 100% zasiłku chorobowego (do 270 dni, bez limitu 91 dni po ustaniu tytułu) jest e-ZLA z kodem literowym „B” (albo zaświadczenie potwierdzające ciążę) oraz elektroniczny wniosek ZAS-53 w eZUS (PUE ZUS) — bez wycofanego druku Z-3b. Nowe terminy z reformy L4: 3 dni na zawiadomienie ZUS o zmianie adresu pobytu w trakcie zwolnienia (art. 59 ust. 5e) oraz 7 dni na wniesienie zastrzeżeń do protokołu kontroli ZUS (art. 68e ust. 4).',
      appliesNow:
        !noSicknessInsurance && Boolean(input.plannedL4Date && input.selectedVariants.l4Pregnancy),
      owner: 'klientka',
    },
    {
      id: 'pre-birth',
      title: 'Zaświadczenie lekarskie o przewidywanej dacie porodu',
      reference:
        'Art. 180 § 2 KP (t.j. Dz.U. 2026 poz. 1245) · § 13 ust. 1 rozp. MRPiPS (Dz.U. 2026 poz. 1316)',
      deadline: `Przed rozpoczęciem macierzyńskiego (${formatShortPolishDate(result.milestones.maternityStart)})`,
      description:
        'Wymagane zaświadczenie lekarskie określające przewidywaną datę porodu (dołączane do wniosku ZAM w eZUS / PUE ZUS) za okres urlopu macierzyńskiego przypadający przed porodem — maksymalnie do 6 tygodni przed przewidywaną datą porodu.',
      appliesNow:
        !noSicknessInsurance &&
        input.leaveBasisType === 'birth' &&
        input.maternityWeeksBeforeBirth > 0,
      owner: 'klientka',
    },
    {
      id: 'birth-cert',
      title: 'Dane aktu urodzenia (pobierane przez ZUS z rejestru PESEL)',
      reference: '§ 8, § 13 ust. 2–4 i § 14 rozp. MRPiPS (Dz.U. 2026 poz. 1316)',
      deadline: `Od dnia porodu (${formatShortPolishDate(input.expectedBirthDate)})`,
      description:
        'Przy wypłacie zasiłku przez ZUS (JDG) nie ma obowiązku składania polskiego odpisu skróconego aktu urodzenia — ZUS pobiera dane bezpośrednio z rejestru PESEL (§ 13 ust. 2–4). Wyjątki: akty urodzenia sporządzone za granicą lub indywidualne wezwanie ZUS (z terminem min. 14 dni). Dla dokumentów z państw UE, EFTA, Szwajcarii i Wielkiej Brytanii nie wymaga się tłumaczenia przysięgłego (§ 8, § 14).',
      appliesNow: !noSicknessInsurance && !isAdoption,
      owner: 'klientka',
    },
    {
      id: 'adoption-docs',
      title: 'Dokumenty przysposobienia lub rodziny zastępczej',
      reference: '§ 16 ust. 1–2 rozp. MRPiPS (Dz.U. 2026 poz. 1316); pomocniczo pkt 213–214',
      deadline: 'Wraz z wnioskiem ZAM o urlop na warunkach macierzyńskiego (eZUS / PUE ZUS)',
      description:
        'Dla przysposobienia: zaświadczenie sądu opiekuńczego o dacie wystąpienia z wnioskiem o przysposobienie (z datą urodzenia dziecka) oraz oświadczenie o dacie przyjęcia dziecka. Dla rodziny zastępczej: prawomocne orzeczenie sądu, postanowienie sądu w trybie zabezpieczenia (§ 16 ust. 2 pkt 1 Dz.U. 2026 poz. 1316) albo umowa ze starostą oraz dokument wieku dziecka (i ew. decyzja o odroczeniu obowiązku szkolnego).',
      appliesNow: !noSicknessInsurance && isAdoption,
      owner: 'klientka',
    },
    {
      id: 'wniosek-21dni',
      title: 'Wniosek ZAM w eZUS o pełny zasiłek macierzyński i rodzicielski (stawka 81,5%)',
      reference:
        'Art. 30a ust. 1 i art. 67 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854) · § 26 rozp. MRPiPS (Dz.U. 2026 poz. 1316)',
      deadline: `Najpóźniej do ${formatPolishDate(result.milestones.longApplicationDeadline)} (${deadline21BasisLabel})`,
      description:
        'Zunifikowany wniosek ZAM złożony przez eZUS (PUE ZUS) w terminie 21 dni po porodzie lub przyjęciu dziecka (art. 30a) daje stałą stawkę 81,5% za cały okres urlopu macierzyńskiego i rodzicielskiego (poza nieprzenoszalnymi 9 tyg. drugiego rodzica na 70%). Jeśli część macierzyńskiego była przed porodem na 100%, ZUS rozliczy różnicę. Roszczenie o wypłatę zasiłku przedawnia się po 6 miesiącach (art. 67 ust. 1).',
      appliesNow:
        !noSicknessInsurance && (input.activeVariant === 'flat815' || input.selectedVariants.flat815),
      owner: 'wspolne',
    },
    {
      id: 'rodzicielski-jdg',
      title: 'Wniosek ZAM w eZUS o urlop rodzicielski dla JDG + oświadczenie o drugim rodzicu',
      reference:
        'Art. 29a i art. 67 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854) · § 26 i § 29 rozp. MRPiPS (Dz.U. 2026 poz. 1316)',
      deadline: `Najpóźniej przed ${formatShortPolishDate(result.milestones.parentalStart)} (przed rozpoczęciem korzystania)`,
      description:
        'Przedsiębiorca (JDG) składa zunifikowany wniosek ZAM w eZUS (PUE ZUS) najpóźniej przed dniem rozpoczęcia korzystania z zasiłku za okres urlopu rodzicielskiego (§ 26, § 29), dołączając oświadczenie o braku zamiaru albo okresie korzystania z rodzicielskiego przez drugiego rodzica. Gdy ostatni dzień terminu przypada na sobotę lub dzień ustawowo wolny od pracy, wniosek złożony najbliższego dnia roboczego jest terminowy; przedawnienie roszczenia wynosi 6 mies. (art. 67 ust. 1).',
      appliesNow: !noSicknessInsurance && !isResigned,
      owner: 'wspolne',
    },
    {
      id: 'za-zyciem',
      title: 'Oświadczenie o posiadaniu zaświadczenia „Za życiem”',
      reference:
        'Art. 183 § 4³ pkt 3 i § 4⁵ KP (t.j. Dz.U. 2026 poz. 1245) · art. 4 ust. 3 u.z.ż. (t.j. Dz.U. 2024 poz. 1829)',
      deadline: 'Dołączyć do wniosku ZAM w eZUS (PUE ZUS)',
      description:
        'Oświadczenie ubezpieczonego o posiadaniu przez dziecko zaświadczenia z art. 4 ust. 3 ustawy „Za życiem” (t.j. Dz.U. 2024 poz. 1829) uprawnia do wydłużonego wymiaru urlopu rodzicielskiego: 65 tyg. na 1 dziecko, 67 tyg. przy porodzie mnogim lub 62 tyg. przy przyjęciu dziecka przed granicą wieku (art. 183 § 4³ pkt 3 i § 4⁵ KP).',
      appliesNow: !noSicknessInsurance && input.zaZyciem,
      owner: 'klientka',
    },
    {
      id: 'rezygnacja',
      title: 'Wniosek o rezygnację z rodzicielskiego i wyrównanie macierzyńskiego do 100%',
      reference:
        'Art. 31 ust. 4 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854) · § 30 rozp. MRPiPS (Dz.U. 2026 poz. 1316)',
      deadline: 'Najpóźniej przed terminem rezygnacji z pobierania zasiłku (eZUS / PUE ZUS)',
      description:
        'Wniosek składany w eZUS (PUE ZUS) zawierający datę rezygnacji, żądanie jednorazowego wyrównania macierzyńskiego z 81,5% do 100% oraz oświadczenie, czy drugi rodzic będzie korzystał z urlopu rodzicielskiego za ten okres (warunek wyrównania: 0 dni rodzicielskiego wykorzystanych w 1. roku życia dziecka).',
      appliesNow: !noSicknessInsurance && isResigned,
      owner: 'wspolne',
    },
    {
      id: 'zbieg-1000',
      title: 'Oświadczenie o zbiegu tytułów przy podwyższeniu do 1 000 zł',
      reference:
        'Art. 31 ust. 3a–3f i art. 62 ust. 4 i 6 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854) · § 28 rozp. MRPiPS (Dz.U. 2026 poz. 1316)',
      deadline: 'W miesiącach z dopłatą do 1 000 zł netto',
      description:
        'Podwyższenie do 1 000 zł netto ZUS wypłaca z urzędu bez wniosku (art. 31 ust. 3a), jednak przy zbiegu tytułów ubezpieczony ma obowiązek poinformować ZUS i pozostałych płatników (art. 62 ust. 4 i 6 ustawy zasiłkowej) oraz złożyć oświadczenie z zaświadczeniami o miesięcznej kwocie netto zasiłku z pozostałych tytułów (§ 28 Dz.U. 2026 poz. 1316).',
      appliesNow:
        !noSicknessInsurance && (hasTopUp || input.otherTitleMonthlyMaternityNet > 0),
      owner: 'wspolne',
    },
    {
      id: 'ojcowski',
      title: 'Wniosek ZAM w eZUS o zasiłek za urlop ojcowski (2 tygodnie — JDG)',
      reference:
        'Art. 182³ KP (t.j. Dz.U. 2026 poz. 1245) · art. 67 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854) · § 33 rozp. MRPiPS (Dz.U. 2026 poz. 1316)',
      deadline: 'Przed rozpoczęciem korzystania (do 12 mies. życia dziecka / przysposobienia)',
      description:
        'Zunifikowany wniosek ZAM składany w eZUS (PUE ZUS) najpóźniej przed dniem rozpoczęcia urlopu ojcowskiego (§ 33), wskazujący datę startu oraz oświadczenie o niepobraniu zasiłku ojcowskiego z innego tytułu. Dane polskiego aktu urodzenia ZUS pobiera z rejestru PESEL (poza aktami zagranicznymi); roszczenie o wypłatę przedawnia się po 6 miesiącach (art. 67 ust. 1).',
      appliesNow: !noSicknessInsurance && input.includePaternity2Weeks,
      owner: 'wspolne',
    },
  ];
}
