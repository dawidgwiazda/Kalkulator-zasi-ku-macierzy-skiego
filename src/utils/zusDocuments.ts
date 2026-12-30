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
 */
export function buildZusDocumentsChecklist(
  input: SurveyCalculatorInput,
  result: CalculationResult
): DocumentChecklistItem[] {
  const isAdoption =
    input.leaveBasisType === 'adoption_foster' ||
    input.leaveBasisType === 'adoption_foster_age_limited';
  const hasTopUp = result.selected.appliedMinimumTopUp;

  return [
    {
      id: 'z3b',
      title: 'Zaświadczenie płatnika składek Z-3b (JDG)',
      reference: 'str. 4 (lit. b) · pkt 69',
      deadline: 'Przy pierwszym wniosku o zasiłek (przez PUE ZUS lub papierowo)',
      description:
        'Podstawowy druk składany przez osoby prowadzące działalność pozarolniczą i osoby współpracujące. W przypadku kolejnego, nieprzerwanego zwolnienia L4 wystarczy wypełnić Z-3b tylko do pkt 1 albo złożyć wniosek ZAS-53 / wydruk e-ZLA.',
      appliesNow: true,
      owner: 'ksiegowa',
    },
    {
      id: 'z10',
      title: 'Oświadczenie Z-10 (po ustaniu tytułu ubezpieczenia)',
      reference: 'str. 4 · pkt 31–33, 52',
      deadline: 'Jednorazowo po ustaniu tytułu ubezpieczenia chorobowego',
      description:
        'Wymagane dodatkowo, jeśli w okresie niezdolności do pracy lub przed zdarzeniem ustał tytuł ubezpieczenia (np. zamknięcie albo zawieszenie działalności). Wyłączenie na wniosek przy dalszym prowadzeniu JDG nie daje zasiłku po ustaniu (pkt 52).',
      appliesNow: input.l4TitleEndedBeforeEvent,
      owner: 'ksiegowa',
    },
    {
      id: 'l4-b',
      title: 'Zwolnienie lekarskie e-ZLA z kodem „B” (ciąża — 100%)',
      reference: 'pkt 43, 53, 55, 69',
      deadline: input.plannedL4Date
        ? `Planowane L4 od ${formatShortPolishDate(input.plannedL4Date)}`
        : 'Na okres niezdolności do pracy w ciąży',
      description:
        'Podstawą wypłaty 100% zasiłku chorobowego (do 270 dni okresu zasiłkowego) jest e-ZLA z kodem literowym „B” albo odrębne zaświadczenie lekarskie potwierdzające stan ciąży. Postępowanie dla JDG wszczyna Z-3b, ZAS-53 lub wydruk e-ZLA.',
      appliesNow: Boolean(input.plannedL4Date && input.selectedVariants.l4Pregnancy),
      owner: 'klientka',
    },
    {
      id: 'pre-birth',
      title: 'Zaświadczenie lekarskie o przewidywanej dacie porodu',
      reference: 'pkt 108, 172, 210 ppkt 1',
      deadline: `Przed rozpoczęciem macierzyńskiego (${formatShortPolishDate(result.milestones.maternityStart)})`,
      description:
        'Wymagane na zwykłym druku za okres urlopu macierzyńskiego przypadający przed porodem (maksymalnie do 6 tygodni przed przewidywaną datą porodu).',
      appliesNow: input.leaveBasisType === 'birth' && input.maternityWeeksBeforeBirth > 0,
      owner: 'klientka',
    },
    {
      id: 'birth-cert',
      title: 'Odpis skrócony aktu urodzenia dziecka (lub kopia potwierdzona)',
      reference: 'pkt 210 ppkt 2',
      deadline: `Od dnia porodu (${formatShortPolishDate(input.expectedBirthDate)})`,
      description:
        'Podstawowy dowód do wypłaty zasiłku macierzyńskiego za okres od dnia porodu. Kopia musi być potwierdzona za zgodność z oryginałem przez płatnika składek albo ZUS.',
      appliesNow: !isAdoption,
      owner: 'klientka',
    },
    {
      id: 'adoption-docs',
      title: 'Dokumenty przysposobienia lub rodziny zastępczej',
      reference: 'pkt 213–214',
      deadline: 'Wraz z wnioskiem o urlop na warunkach macierzyńskiego',
      description:
        'Dla przysposobienia: zaświadczenie sądu opiekuńczego o dacie wniosku (z datą urodzenia dziecka) oraz oświadczenie o dacie przyjęcia. Dla rodziny zastępczej: prawomocne orzeczenie sądu lub umowa ze starostą oraz dokument wieku dziecka (i ew. decyzja o odroczeniu obowiązku szkolnego).',
      appliesNow: isAdoption,
      owner: 'klientka',
    },
    {
      id: 'wniosek-21dni',
      title: 'Wniosek o pełny zasiłek macierzyński i rodzicielski (stawka 81,5%)',
      reference: 'pkt 171, 172, 181',
      deadline: `Najpóźniej do ${formatPolishDate(result.milestones.longApplicationDeadline)} (21 dni po porodzie/przyjęciu)`,
      description:
        'Złożenie wniosku w terminie 21 dni po porodzie lub przyjęciu dziecka daje stawkę 81,5% za cały okres urlopu macierzyńskiego i rodzicielskiego (poza nieprzenoszalnymi 9 tyg. drugiego rodzica na 70%). Jeśli część macierzyńskiego była przed porodem na 100%, ZUS rozliczy różnicę (pkt 172).',
      appliesNow: input.activeVariant === 'flat815' || input.selectedVariants.flat815,
      owner: 'wspolne',
    },
    {
      id: 'rodzicielski-jdg',
      title: 'Wniosek o urlop rodzicielski dla JDG + oświadczenie o drugim rodzicu',
      reference: 'pkt 140, 229',
      deadline: `Najpóźniej przed ${formatShortPolishDate(result.milestones.parentalStart)} (przed rozpoczęciem korzystania)`,
      description:
        'Przedsiębiorca (JDG) składa wniosek do ZUS przed rozpoczęciem korzystania z zasiłku za okres urlopu rodzicielskiego. Dołącza się oświadczenie o braku zamiaru albo okresie korzystania z rodzicielskiego przez drugiego rodzica. Gdy ostatni dzień terminu przypada na sobotę lub dzień ustawowo wolny od pracy, wniosek złożony następnego dnia niebędącego dniem wolnym uznaje się za złożony w terminie.',
      appliesNow: !(input.resignFullParental && input.activeVariant === 'flat815'),
      owner: 'wspolne',
    },
    {
      id: 'za-zyciem',
      title: 'Oświadczenie o posiadaniu zaświadczenia „Za życiem”',
      reference: 'pkt 130, 133, 226 · art. 183 § 4³ KP',
      deadline: 'Dołączyć do wniosku o zasiłek macierzyński / rodzicielski',
      description:
        'Oświadczenie ubezpieczonego o posiadaniu przez dziecko zaświadczenia z art. 4 ust. 3 ustawy „Za życiem” uprawnia do wyższego wymiaru urlopu rodzicielskiego (65 tyg. na 1 dziecko, 67 tyg. przy porodzie mnogim lub 62 tyg. przy przyjęciu przed granicą wieku — pkt 130, 133, art. 183 § 4³ KP).',
      appliesNow: input.zaZyciem,
      owner: 'klientka',
    },
    {
      id: 'rezygnacja',
      title: 'Pisemny wniosek o rezygnację z rodzicielskiego i wyrównanie do 100%',
      reference: 'pkt 153, 174–176, 232',
      deadline: 'Najpóźniej przed terminem rezygnacji z pobierania zasiłku',
      description:
        'Wniosek zawiera datę rezygnacji, żądanie jednorazowego wyrównania macierzyńskiego z 81,5% do 100% oraz oświadczenie, czy ubezpieczony ojciec dziecka będzie korzystał z urlopu rodzicielskiego za ten okres (warunek: 0 dni rodzicielskiego wykorzystanych w 1. roku życia dziecka).',
      appliesNow: input.resignFullParental && input.activeVariant === 'flat815',
      owner: 'wspolne',
    },
    {
      id: 'zbieg-1000',
      title: 'Oświadczenie o zbiegu tytułów przy podwyższeniu do 1 000 zł',
      reference: 'pkt 193, 204–206, 236',
      deadline: 'W miesiącach z dopłatą do 1 000 zł netto',
      description:
        'Podwyższenie do 1 000 zł netto ZUS wypłaca z urzędu bez wniosku (pkt 204), ale przy równoległym tytule ubezpieczenia wymagane jest oświadczenie o zbiegu tytułów i zaświadczenia pozostałych płatników o miesięcznej kwocie netto zasiłku.',
      appliesNow: hasTopUp || input.otherTitleMonthlyMaternityNet > 0,
      owner: 'wspolne',
    },
    {
      id: 'ojcowski',
      title: 'Wniosek o zasiłek za urlop ojcowski (2 tygodnie — JDG)',
      reference: 'pkt 161–164, 167, 239–240',
      deadline: 'Przed rozpoczęciem korzystania (do 12 mies. życia dziecka)',
      description:
        'Wniosek wskazujący datę rozpoczęcia urlopu, skrócony akt urodzenia (lub postanowienie o przysposobieniu) oraz oświadczenie, czy zasiłek ojcowski nie został pobrany z innego tytułu.',
      appliesNow: input.includePaternity2Weeks,
      owner: 'wspolne',
    },
  ];
}
