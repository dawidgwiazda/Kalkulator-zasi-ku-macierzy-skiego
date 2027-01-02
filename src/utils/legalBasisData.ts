export type LegalBasisCategory =
  | 'statute'
  | 'regulation'
  | 'announcement'
  | 'zus_document';

export interface LegalBasisEntry {
  id: string;
  category: LegalBasisCategory;
  title: string;
  citation: string;
  scope: string;
  url: string;
  urlLabel: string;
}

export const LEGAL_STATE_DATE = '1 stycznia 2027 r.';

export const LEGAL_BASIS_SHORT_FOOTER =
  'Stan prawny na 1 stycznia 2027 r.: obowiązujące ustawy (m.in. t.j. Dz.U. 2026 poz. 854, 1474, 1484, 1245, 592) oraz pomocniczo Komentarz ZUS (21.08.2023 r., Nr 994800/0200/16/2023).';

export const LEGAL_BASIS_ENTRIES: LegalBasisEntry[] = [
  // 9 obowiązujących ustaw
  {
    id: 'ustawa-zasilkowa',
    category: 'statute',
    title:
      'Ustawa z dnia 25 czerwca 1999 r. o świadczeniach pieniężnych z ubezpieczenia społecznego w razie choroby i macierzyństwa (ustawa zasiłkowa)',
    citation: 't.j. Dz.U. 2026 poz. 854',
    scope:
      'Podstawa wymiaru zasiłków JDG (art. 48–50), okres wyczekiwania 90 dni na L4 i 0 dni na macierzyński, stawki 100% / 81,5% / 70%, podwyższenie do 1 000 zł, limit 100% po ustaniu tytułu (art. 46); obejmuje reformę L4 z Dz.U. 2026 poz. 26 (od 1.01.2027 r.).',
    url: 'https://eli.gov.pl/eli/DU/2026/854/ogl',
    urlLabel: 'eli.gov.pl (Dz.U. 2026 poz. 854)',
  },
  {
    id: 'ustawa-systemowa',
    category: 'statute',
    title: 'Ustawa z dnia 13 października 1998 r. o systemie ubezpieczeń społecznych (u.s.u.s.)',
    citation: 't.j. Dz.U. 2026 poz. 1474',
    scope:
      'Podleganie dobrowolnemu chorobowemu JDG (art. 11 ust. 2, art. 14), podstawy składek 30% / 60% / Mały ZUS Plus (art. 18, 18a, 18c), limit 250% (art. 20 ust. 3), wakacje składkowe (art. 17a, 18d), zakaz wstecznego obniżania wyższej podstawy (art. 18 ust. 8a) oraz finansowanie składek z budżetu na macierzyńskim (art. 9 ust. 1c, art. 16 ust. 8).',
    url: 'https://eli.gov.pl/eli/DU/2026/1474/ogl',
    urlLabel: 'eli.gov.pl (Dz.U. 2026 poz. 1474)',
  },
  {
    id: 'prawo-przedsiebiorcow',
    category: 'statute',
    title: 'Ustawa z dnia 6 marca 2018 r. – Prawo przedsiębiorców',
    citation: 't.j. Dz.U. 2026 poz. 1484',
    scope:
      'Ulga na start — kod 05 40 bez podlegania ubezpieczeniom społecznym i chorobowemu (art. 18 ust. 1) oraz zasady zawieszania wykonywania działalności gospodarczej.',
    url: 'https://eli.gov.pl/eli/DU/2026/1484/ogl',
    urlLabel: 'eli.gov.pl (Dz.U. 2026 poz. 1484)',
  },
  {
    id: 'kodeks-pracy',
    category: 'statute',
    title: 'Ustawa z dnia 26 czerwca 1974 r. – Kodeks pracy (KP)',
    citation: 't.j. Dz.U. 2026 poz. 1245',
    scope:
      'Wymiary urlopów: macierzyńskiego (art. 180), rodzicielskiego wraz z 9 tyg. drugiego rodzica (art. 182¹a), ojcowskiego (art. 182³), przysposobienia i pieczy zastępczej (art. 183), uzupełniającego urlopu macierzyńskiego (art. 180², art. 183 § 3¹) oraz szczególnych przypadków (art. 180¹, art. 181).',
    url: 'https://eli.gov.pl/eli/DU/2026/1245/ogl',
    urlLabel: 'eli.gov.pl (Dz.U. 2026 poz. 1245)',
  },
  {
    id: 'za-zyciem',
    category: 'statute',
    title: 'Ustawa z dnia 4 listopada 2016 r. o wsparciu kobiet w ciąży i rodzin „Za życiem”',
    citation: 't.j. Dz.U. 2024 poz. 1829',
    scope:
      'Zaświadczenie lekarskie z art. 4 ust. 3 uprawniające do wydłużonego urlopu rodzicielskiego (65 tyg. — 1 dziecko, 67 tyg. — poród mnogi, 62 tyg. — przyjęcie przed limitem wieku).',
    url: 'https://eli.gov.pl/eli/DU/2024/1829/ogl',
    urlLabel: 'eli.gov.pl (Dz.U. 2024 poz. 1829)',
  },
  {
    id: 'swiadczenia-rodzinne',
    category: 'statute',
    title: 'Ustawa z dnia 28 listopada 2003 r. o świadczeniach rodzinnych (u.ś.r.)',
    citation: 't.j. Dz.U. 2026 poz. 1240',
    scope:
      'Wysokość świadczenia rodzicielskiego 1 000 zł miesięcznie netto (art. 17c) stanowiąca próg podwyższenia zasiłku macierzyńskiego oraz reguła zaokrąglania w górę do pełnych 10 groszy za część miesiąca.',
    url: 'https://eli.gov.pl/eli/DU/2026/1240/ogl',
    urlLabel: 'eli.gov.pl (Dz.U. 2026 poz. 1240)',
  },
  {
    id: 'ustawa-pit',
    category: 'statute',
    title: 'Ustawa z dnia 26 lipca 1991 r. o podatku dochodowym od osób fizycznych (ustawa o PIT)',
    citation: 't.j. Dz.U. 2026 poz. 592',
    scope:
      'Zaliczki PIT 12% / 32% pobierane przez ZUS (art. 20, art. 27, art. 34 ust. 3), oświadczenie o kwocie zmniejszającej podatek ZPZ-1 (art. 31b) oraz zwolnienia PIT 0% (art. 21 ust. 1 pkt 148, 152, 153, 154, limit 85 528 zł — obejmujące zasiłek macierzyński, bez zasiłku chorobowego L4).',
    url: 'https://eli.gov.pl/eli/DU/2026/592/ogl',
    urlLabel: 'eli.gov.pl (Dz.U. 2026 poz. 592)',
  },
  {
    id: 'ordynacja-podatkowa',
    category: 'statute',
    title: 'Ustawa z dnia 29 sierpnia 1997 r. – Ordynacja podatkowa (OP)',
    citation: 't.j. Dz.U. 2026 poz. 622',
    scope: 'Zasady zaokrąglania zaliczek na podatek dochodowy PIT do pełnych złotych (art. 63 § 1).',
    url: 'https://eli.gov.pl/eli/DU/2026/622/ogl',
    urlLabel: 'eli.gov.pl (Dz.U. 2026 poz. 622)',
  },
  {
    id: 'ustawa-zdrowotna',
    category: 'statute',
    title:
      'Ustawa z dnia 27 sierpnia 2004 r. o świadczeniach opieki zdrowotnej finansowanych ze środków publicznych (ustawa zdrowotna)',
    citation: 't.j. Dz.U. 2025 poz. 1461',
    scope:
      'Zwolnienie przedsiębiorcy z opłacania składki zdrowotnej z JDG w okresie pobierania zasiłku macierzyńskiego nieprzekraczającego miesięcznie kwoty świadczenia rodzicielskiego 1 000 zł (art. 82 ust. 9a).',
    url: 'https://eli.gov.pl/eli/DU/2025/1461/ogl',
    urlLabel: 'eli.gov.pl (Dz.U. 2025 poz. 1461)',
  },

  // 4 rozporządzenia wykonawcze
  {
    id: 'rozp-dokumenty-zasilkowe-2026',
    category: 'regulation',
    title:
      'Rozporządzenie MRPiPS w sprawie zakresu informacji i dokumentów niezbędnych do przyznania i wypłaty zasiłków',
    citation: 'Dz.U. 2026 poz. 1316',
    scope:
      'Katalog dokumentów zasiłkowych obowiązujący od 24.10.2026 r., w tym § 13 dotyczący zaświadczenia lekarza położnika-ginekologa lub położnej przy martwym urodzeniu bez wymogu ustalania płci.',
    url: 'https://eli.gov.pl/eli/DU/2026/1316/ogl',
    urlLabel: 'eli.gov.pl (Dz.U. 2026 poz. 1316)',
  },
  {
    id: 'rozp-kody-zus-2026',
    category: 'regulation',
    title:
      'Rozporządzenie MRPiPS w sprawie określenia wzorów zgłoszeń do ubezpieczeń społecznych i zdrowotnego (Załącznik nr 24)',
    citation: 'Dz.U. 2026 poz. 518',
    scope:
      'Obowiązujące kody tytułu ubezpieczenia w Załączniku nr 24 (§ 2), w tym 05 10, 05 70, 05 90, 05 40, 05 11, 05 43 oraz kody zdrowotne przy zasiłku macierzyńskim 05 80 i 05 81.',
    url: 'https://eli.gov.pl/eli/DU/2026/518/ogl',
    urlLabel: 'eli.gov.pl (Dz.U. 2026 poz. 518)',
  },
  {
    id: 'rozp-placa-min-2027',
    category: 'regulation',
    title: 'Rozporządzenie Rady Ministrów w sprawie minimalnego wynagrodzenia za pracę w 2027 r.',
    citation: 'Dz.U. 2026 poz. 1213',
    scope:
      'Minimalne wynagrodzenie w 2027 r.: 4 950 zł (preferencyjna podstawa 30% = 1 485 zł; próg zadłużenia ZUS 1% = 49,50 zł).',
    url: 'https://eli.gov.pl/eli/DU/2026/1213/ogl',
    urlLabel: 'eli.gov.pl (Dz.U. 2026 poz. 1213)',
  },
  {
    id: 'rozp-placa-min-2026',
    category: 'regulation',
    title: 'Rozporządzenie Rady Ministrów w sprawie minimalnego wynagrodzenia za pracę w 2026 r.',
    citation: 'Dz.U. 2025 poz. 1242',
    scope:
      'Minimalne wynagrodzenie w 2026 r.: 4 806 zł (preferencyjna podstawa 30% = 1 441,80 zł; próg zadłużenia ZUS 1% = 48,06 zł).',
    url: 'https://eli.gov.pl/eli/DU/2025/1242/ogl',
    urlLabel: 'eli.gov.pl (Dz.U. 2025 poz. 1242)',
  },

  // 3 obwieszczenia i komunikaty
  {
    id: 'mp-prognoza-2027',
    category: 'announcement',
    title:
      'Obwieszczenie MRPiPS w sprawie prognozowanego przeciętnego wynagrodzenia na 2027 r.',
    citation: 'M.P. 2026 poz. 1098',
    scope:
      'Prognozowane przeciętne wynagrodzenie w 2027 r.: 10 033 zł (60% = 6 019,80 zł; limit 250% dobrowolnego chorobowego = 25 082,50 zł).',
    url: 'https://eli.gov.pl/eli/MP/2026/1098/ogl',
    urlLabel: 'eli.gov.pl (M.P. 2026 poz. 1098)',
  },
  {
    id: 'mp-gus-q3-2026',
    category: 'announcement',
    title: 'Komunikat Prezesa GUS w sprawie przeciętnego wynagrodzenia w III kwartale 2026 r.',
    citation: 'M.P. 2026 poz. 1122',
    scope:
      'Przeciętne wynagrodzenie za III kw. 2026 r.: 9 317,01 zł — górny limit 100% podstawy zasiłku chorobowego L4 po ustaniu tytułu JDG (art. 46) na okres XII 2026 – 28.02.2027 r.',
    url: 'https://eli.gov.pl/eli/MP/2026/1122/ogl',
    urlLabel: 'eli.gov.pl (M.P. 2026 poz. 1122)',
  },
  {
    id: 'mp-prognoza-2026',
    category: 'announcement',
    title:
      'Obwieszczenie MRPiPS w sprawie prognozowanego przeciętnego wynagrodzenia na 2026 r.',
    citation: 'M.P. 2025 poz. 1206',
    scope:
      'Prognozowane przeciętne wynagrodzenie w 2026 r.: 9 420 zł (60% = 5 652 zł; limit 250% dobrowolnego chorobowego = 23 550 zł).',
    url: 'https://eli.gov.pl/eli/MP/2025/1206/ogl',
    urlLabel: 'eli.gov.pl (M.P. 2025 poz. 1206)',
  },

  // Dokumenty ZUS
  {
    id: 'komunikat-ezus-2026-11-13',
    category: 'zus_document',
    title: 'Komunikat ZUS z 13.11.2026 r. w sprawie elektronicznych wniosków zasiłkowych w eZUS',
    citation: 'eZUS (PUE ZUS) · 13.11.2026 r.',
    scope:
      'Wdrożenie uproszczonych elektronicznych wniosków ZAM, Z-15 i ZAS-53 dla przedsiębiorców oraz likwidacja obowiązku składania odrębnego druku Z-3b przy wnioskach składanych przez eZUS (PUE ZUS).',
    url: 'https://www.zus.pl/ezus',
    urlLabel: 'zus.pl (portal eZUS)',
  },
  {
    id: 'druk-zpz-1',
    category: 'zus_document',
    title: 'Urzędowy formularz ZUS ZPZ-1 (oświadczenie w sprawie kwoty zmniejszającej podatek)',
    citation: 'Wzór zam. nr 2983/25(E)',
    scope:
      'Pozwala złożyć do ZUS wniosek o pomniejszanie zaliczki PIT od zasiłków o 1/12 (300 zł), 1/24 (150 zł) lub 1/36 (100 zł) kwoty zmniejszającej podatek (art. 31b ustawy o PIT), jeśli ulga nie jest wykorzystywana w innym źródle.',
    url: 'https://www.zus.pl/wzory-formularzy',
    urlLabel: 'zus.pl (wzory formularzy)',
  },
  {
    id: 'komentarz-zus-2023',
    category: 'zus_document',
    title:
      'Pomocniczo: Komentarz ZUS do ustawy zasiłkowej (wytyczne interpretacyjne z 21.08.2023 r.)',
    citation: 'Nr 994800/0200/16/2023',
    scope:
      'Pomocnicze źródło metodologii rachunkowej (odliczenie 13,71%, wzór 1/12, podwyższenie do 1 000 zł, wyrównanie przy rezygnacji). Pierwszeństwo mają zawsze obowiązujące ustawy i rozporządzenia z lat 2024–2026.',
    url: 'https://www.zus.pl',
    urlLabel: 'zus.pl',
  },
];

export const LEGAL_BASIS_GROUPS: {
  category: LegalBasisCategory;
  heading: string;
  description: string;
}[] = [
  {
    category: 'statute',
    heading: 'Obowiązujące ustawy (9 aktów)',
    description: 'Akty rangi ustawowej wyznaczające prawo, wysokość, terminy i opodatkowanie zasiłków w JDG.',
  },
  {
    category: 'regulation',
    heading: 'Rozporządzenia wykonawcze (4 akty)',
    description: 'Katalog dokumentów zasiłkowych, kody tytułów ZUS (Załącznik nr 24) oraz płaca minimalna 2026–2027.',
  },
  {
    category: 'announcement',
    heading: 'Obwieszczenia i komunikaty (3 akty)',
    description: 'Oficjalne wskaźniki prognozowanego wynagrodzenia i kwartalne limity GUS.',
  },
  {
    category: 'zus_document',
    heading: 'Dokumenty i wykładnia ZUS (3 pozycje)',
    description: 'Komunikaty eZUS, urzędowe druki ZUS oraz pomocniczy Komentarz ZUS (z pierwszeństwem ustaw).',
  },
];
