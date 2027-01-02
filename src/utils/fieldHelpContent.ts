interface FieldHelpEntry {
  title: string;
  whatToEnter: string;
  howItAffects: string;
  zusRule: string;
  pdfRef: string;
}

export type FieldHelpKey =
  | 'jdgStartDate'
  | 'voluntarySickness'
  | 'sicknessStartDate'
  | 'expectedBirthDate'
  | 'plannedL4Date'
  | 'insuranceCode'
  | 'quickMonthlyBase'
  | 'averageMonthlyIncome'
  | 'individualMinBase0590'
  | 'activeVariant'
  | 'childrenCount'
  | 'secondParent9Weeks'
  | 'contributionPeriods'
  | 'monthStatus'
  | 'minStatutoryBase'
  | 'priorTitleContinuity'
  | 'gapType'
  | 'gapBetweenL4AndBirth'
  | 'zusDebt'
  | 'rulePkt355'
  | 'leaveBasisType'
  | 'weeksBeforeBirth'
  | 'specialLeaves'
  | 'pitAndTopUp';

/**
 * Opisy pomocnicze dla 24 ikon informacyjnych (i), wyłącznie dla przedsiębiorców (JDG),
 * osób współpracujących (05 11) i wspólników jednoosobowych sp. z o.o. (05 43).
 *
 * Stan prawny: 1 stycznia 2027 r. (ustawy i rozporządzenia 2024–2026 oraz pomocniczo
 * Komentarz ZUS z 21.08.2023 r., Załącznik Nr 994800/0200/16/2023).
 */
export const FIELD_HELP_CONTENT: Record<FieldHelpKey, FieldHelpEntry> = {
  jdgStartDate: {
    title: 'Data rozpoczęcia działalności gospodarczej',
    whatToEnter:
      'Wpisz datę rozpoczęcia jednoosobowej działalności gospodarczej z wpisu w CEIDG albo ze zgłoszenia ZUS ZUA (blok IV/V) widocznego na koncie eZUS (PUE ZUS). Zmiana lub dodanie kodu PKD w trakcie tej samej JDG nie przerywa działalności — zostaw pierwotną datę. Jeśli JDG była wznawiana po zawieszeniu albo zamknięta i otwarta na nowo, wpisz datę wznowienia / rozpoczęcia nowej JDG. Uwaga: ponowne otwarcie JDG w ciągu 60 miesięcy od zamknięcia poprzedniej wyklucza ponowne skorzystanie z Ulgi na start (05 40 — art. 18 ust. 1 Prawa przedsiębiorców) oraz Preferencyjnego ZUS (05 70).',
    howItAffects:
      'Wyznacza minimalną datę dla dobrowolnego ubezpieczenia chorobowego oraz zakres miesięcy w tabeli 12 miesięcy. Pozwala też zweryfikować chronologię okresów opłacania składek.',
    zusRule:
      'Data rozpoczęcia JDG decyduje o prawie do ulg składkowych (art. 18 ust. 1 Prawa przedsiębiorców, art. 18a u.s.u.s.) oraz jest niezbędna do weryfikacji zasady pkt 355 (czy przez cały okres prowadzenia działalności — również przed przystąpieniem do dobrowolnego chorobowego — deklarowano podstawę co najmniej 60% prognozowanego wynagrodzenia).',
    pdfRef:
      'Art. 18 ust. 1 Prawa przedsiębiorców (t.j. Dz.U. 2026 poz. 1484), art. 11 ust. 2, art. 14 i art. 18a u.s.u.s. (t.j. Dz.U. 2026 poz. 1474); pomocniczo Komentarz ZUS: str. 3, pkt 355',
  },
  voluntarySickness: {
    title: 'Dobrowolna składka na ubezpieczenie chorobowe',
    whatToEnter:
      'Zaznacz „Tak”, jeśli opłacasz dobrowolną składkę chorobową (2,45% podstawy — sprawdzisz to na koncie eZUS (PUE ZUS) w zgłoszeniu ZUS ZUA sekcja VIII oraz w miesięcznej deklaracji ZUS DRA). Zaznacz „Nie”, jeśli korzystasz z Ulgi na start (kod 05 40, art. 18 ust. 1 Prawa przedsiębiorców) lub opłacasz wyłącznie składki obowiązkowe bez chorobowego.',
    howItAffects:
      'Bez zaznaczenia „Tak” kalkulator wyliczy zasiłek w kwocie 0,00 zł i zablokuje pole podstawy chorobowego, ponieważ bez podlegania ubezpieczeniu chorobowemu ZUS nie przyzna żadnego zasiłku z tytułu JDG.',
    zusRule:
      'Dla przedsiębiorcy (JDG), osoby współpracującej (05 11) i wspólnika (05 43) ubezpieczenie chorobowe jest wyłącznie dobrowolne (art. 11 ust. 2 i art. 14 u.s.u.s.). Warunkiem prawa do zasiłku chorobowego oraz zasiłku macierzyńskiego jest podleganie temu ubezpieczeniu w dniu powstania niezdolności do pracy lub porodu.',
    pdfRef:
      'Art. 11 ust. 2 i art. 14 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474), art. 18 ust. 1 Prawa przedsiębiorców (t.j. Dz.U. 2026 poz. 1484), art. 4 i art. 29 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); pomocniczo Komentarz ZUS: str. 3, pkt 10, pkt 104',
  },
  sicknessStartDate: {
    title: 'Data przystąpienia do dobrowolnego chorobowego',
    whatToEnter:
      'Wpisz dokładny dzień objęcia dobrowolnym ubezpieczeniem chorobowym z druku ZUS ZUA (sekcja VIII) lub z profilu eZUS (PUE ZUS) → zakładka „Ubezpieczenia i płatnicy”. Zwróć szczególną uwagę na dzień miesiąca — objęcie od 1. dnia a od 2. dnia miesiąca daje zupełnie inne wyliczenie!',
    howItAffects:
      'Decyduje, od kiedy upłynie 90-dniowy okres wyczekiwania na L4 w ciąży (dla zasiłku macierzyńskiego okres wyczekiwania wynosi 0 dni) oraz ile pełnych miesięcy kalendarzowych wejdzie do podstawy zasiłku i do mnożnika 1/12 nadwyżek.',
    zusRule:
      'Objęcie dobrowolnym ubezpieczeniem chorobowym następuje od dnia wskazanego w zgłoszeniu, nie wcześniej niż od dnia złożenia wniosku (art. 14 ust. 1 u.s.u.s.). Pełnym miesiącem kalendarzowym jest wyłącznie miesiąc, w którym chorobowe trwa od 1. dnia kalendarzowego (nawet gdy 1. dzień to weekend lub święto). Miesiąc rozpoczęty od 2. lub kolejnego dnia jest wyłączany jako niepełny.',
    pdfRef:
      'Art. 11 ust. 2 i art. 14 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474), art. 18 ust. 1 Prawa przedsiębiorców (Dz.U. 2026 poz. 1484), art. 4 ust. 1 pkt 2 i art. 48a ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); pomocniczo Komentarz ZUS: pkt 13, pkt 104, pkt 353',
  },
  expectedBirthDate: {
    title: 'Przewidywany termin porodu / przyjęcia dziecka',
    whatToEnter:
      'Wpisz przewidywaną datę porodu z karty ciąży (albo datę przyjęcia dziecka na wychowanie przy przysposobieniu lub w rodzinie zastępczej).',
    howItAffects:
      'Jeśli nie planujesz L4 w ciąży, od tej daty cofamy się o 12 pełnych miesięcy, by wyznaczyć okno podstawy ZUS. Data wyznacza również dokładny harmonogram wypłat, terminy złożenia wniosku ZAM w eZUS (PUE ZUS) i datę zakończenia zasiłku przed powrotem do działalności.',
    zusRule:
      'Od dnia porodu (lub przyjęcia dziecka) biegnie nieprzekraczalny termin 21 dni na złożenie wniosku ZAM w eZUS (PUE ZUS) o stałą stawkę 81,5% za cały okres (art. 30a ust. 1). Dla JDG zniesiono obowiązek składania odrębnego druku Z-3b (§ 3 ust. 1 pkt 2), a przy wypłacie przez ZUS nie trzeba składać polskiego odpisu aktu urodzenia — ZUS pobiera dane z rejestru PESEL (§ 13 ust. 2–4 rozp. MRPiPS Dz.U. 2026 poz. 1316).',
    pdfRef:
      'Art. 29a i art. 30a ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854), § 3 ust. 1 pkt 2 i § 13 ust. 2–4 rozp. MRPiPS (Dz.U. 2026 poz. 1316); pomocniczo Komentarz ZUS: pkt 108, pkt 122, pkt 171, pkt 181',
  },
  plannedL4Date: {
    title: 'Planowane przejście na L4 w ciąży (opcjonalnie)',
    whatToEnter:
      'Wpisz planowaną datę rozpoczęcia zwolnienia lekarskiego e-ZLA z kodem „B” (ciąża). Wniosek o wypłatę zasiłku składa się elektronicznie na druku ZAS-53 w eZUS (PUE ZUS) — bez wycofanego Z-3b. Jeśli planujesz prowadzić firmę aż do porodu, wyczyść pole przyciskiem „X”.',
    howItAffects:
      'Jeśli na dzień L4 spełniasz 90 dni wyczekiwania, okno 12 miesięcy do podstawy liczy się wstecz od miesiąca L4, a kalkulator wylicza zasiłek chorobowy 100% (zawsze z 12% PIT — ulgi PIT-0 nie obejmują L4) oraz przenosi podstawę na macierzyński przy przerwie krótszej niż pełny miesiąc kalendarzowy.',
    zusRule:
      'Zasiłek chorobowy w ciąży przysługuje od 1. dnia e-ZLA w wysokości 100% do 270 dni (brak limitu 91 dni po ustaniu tytułu — art. 8 ust. 2; po ustaniu tytułu obowiązuje jednak limit podstawy 100% przeciętnego wynagrodzenia: 9 317,01 zł do 28.02.2027 r., art. 46). Reforma L4 2026/2027 (t.j. Dz.U. 2026 poz. 854): dopuszczalne są wyłącznie czynności incydentalne (art. 17 ust. 1a–1b), od 1.01.2027 r. przy zbiegu tytułów możliwe jest wybiórcze L4 (art. 17 ust. 1d–1e), obowiązuje zasada jednego okresu zasiłkowego (art. 9 ust. 4 — ciąża otwiera nowy 270-dniowy okres), 3 dni na zawiadomienie ZUS o zmianie adresu pobytu (art. 59 ust. 5e) oraz 7 dni na zastrzeżenia do protokołu kontroli (art. 68e ust. 4).',
    pdfRef:
      'Art. 4 ust. 1 pkt 2, art. 8 ust. 2, art. 9 ust. 4, art. 11 ust. 2 pkt 1, art. 17 ust. 1a–1e, art. 46, art. 59 ust. 5e, art. 68e ust. 4 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); pomocniczo Komentarz ZUS: pkt 13, 43, 45, 47, 53, 62, 368, 373',
  },
  insuranceCode: {
    title: 'Aktualny kod tytułu ubezpieczenia ZUS',
    whatToEnter:
      'Sprawdź 4-cyfrowy kod na pierwszej stronie deklaracji ZUS DRA (blok III) lub ZUS ZUA (blok V) w eZUS (PUE ZUS): 05 10 (Duży / Pełny ZUS), 05 70 (Preferencyjny ZUS 24 mies.), 05 90 (Mały ZUS Plus), 05 40 (Ulga na start — bez chorobowego) albo 05 11 / 05 43 (osoba współpracująca / wspólnik jednoosobowej sp. z o.o.). W miesiącu wakacji składkowych na raportach RCA występują kody 05 14, 05 74 lub 05 94, a przy zwolnieniu ze składki zdrowotnej na macierzyńskim ≤ 1 000 zł — kody 05 80 (JDG) i 05 81 (osoba współpracująca).',
    howItAffects:
      'Automatycznie dobiera ustawową najniższą podstawę wymiaru dla każdego roku w tabeli 12 miesięcy i weryfikuje, czy kod daje prawo do dobrowolnego chorobowego (kod 05 40 blokuje zasiłki).',
    zusRule:
      'Kod ZUS z Załącznika nr 24 rozp. MRPiPS (Dz.U. 2026 poz. 518) wyznacza najniższą podstawę wymiaru (30% płacy min. dla 05 70, indywidualna dla 05 90 albo 60% prognozowanego przeciętnego wynagrodzenia dla 05 10, 05 11 i 05 43). Kody 05 14 / 05 74 / 05 94 oznaczają miesiąc wakacji składkowych (finansowany z budżetu od najniższej podstawy), zaś 05 80 (JDG) i 05 81 (osoba współpracująca) — zwolnienie ze składki zdrowotnej za pełny miesiąc pobierania zasiłku macierzyńskiego ≤ 1 000 zł (art. 82 ust. 9a u.ś.o.z.).',
    pdfRef:
      'Rozp. MRPiPS (Dz.U. 2026 poz. 518, Załącznik nr 24), art. 18, 18a, 18c u.s.u.s. (t.j. Dz.U. 2026 poz. 1474), art. 82 ust. 9a u.ś.o.z. (t.j. Dz.U. 2025 poz. 1461); pomocniczo Komentarz ZUS: str. 3, pkt 346, pkt 352–356, pkt 365',
  },
  quickMonthlyBase: {
    title: 'Zadeklarowana miesięczna podstawa chorobowego (zł)',
    whatToEnter:
      'Wpisz KWOTĘ PODSTAWY wymiaru składek na ubezpieczenie chorobowe z miesięcznej deklaracji ZUS DRA (blok IV/V). UWAGA: nie wpisuj kwoty przelewanej składki ZUS (np. 1 600 zł), tylko podstawę wymiaru (np. 5 652 zł w 2026 r. lub 6 019,80 zł w 2027 r. dla Pełnego ZUS). Przy zmiennych podstawach albo miesiącu z wakacjami składkowymi użyj tabeli 12 miesięcy poniżej.',
    howItAffects:
      'To główna liczba, od której kalkulator odlicza stałe 13,71%, nakłada górny limit 250% przeciętnego wynagrodzenia i wylicza dzienną oraz miesięczną kwotę zasiłku netto. Wpisanie tu samej składki zamiast podstawy mocno zaniży wynik.',
    zusRule:
      'Podstawę zasiłku stanowi przeciętna zadeklarowana podstawa z 12 pełnych miesięcy kalendarzowych (max 250% przeciętnego wynagrodzenia, art. 20 ust. 3 u.s.u.s.) po odliczeniu 13,71%. UWAGA 1 — zakaz korekty wstecznej (art. 18 ust. 8a u.s.u.s.): zadeklarowanej wyższej podstawy nie można wstecznie skorygować po upływie terminu płatności. UWAGA 2 — wakacje składkowe (art. 17a, 16 ust. 4a, 18d u.s.u.s.): za miesiąc wakacji ZUS finansuje wyłącznie najniższą podstawę dla kodu (bez proporcjonalnego pomniejszania), co przy opłacaniu wyższych składek obniży 12-miesięczną średnią.',
    pdfRef:
      'Art. 16 ust. 4a, art. 17a, art. 18 ust. 8a, art. 18d, art. 20 ust. 3 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474), art. 48–48a ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); pomocniczo Komentarz ZUS: pkt 339–340, pkt 346, pkt 352',
  },
  averageMonthlyIncome: {
    title: 'Średniomiesięczny dochód z działalności (zł)',
    whatToEnter:
      'Wpisz orientacyjny miesięczny dochód ze swojej firmy (przychód minus koszty z KPiR lub przybliżona kwota „na rękę” z ryczałtu). Możesz wpisać 0 zł, jeśli nie chcesz porównywać zasiłku z dotychczasowym dochodem.',
    howItAffects:
      'Nie zmienia kwoty zasiłku wyliczanego przez ZUS ani o grosz. Służy wyłącznie do pokazania w podsumowaniu procentowego wskaźnika zastąpienia dochodu (ile % obecnego dochodu pokryje zasiłek).',
    zusRule:
      'ZUS na JDG nie ustala podstawy zasiłku od faktycznego dochodu z faktur ani z PIT-36/PIT-28 — liczy się wyłącznie podstawa składek społecznych zadeklarowana w ZUS DRA (z wyjątkiem wyznaczania indywidualnej najniższej podstawy na Małym ZUS Plus 05 90 wg art. 18c u.s.u.s.).',
    pdfRef:
      'Art. 18c u.s.u.s. (t.j. Dz.U. 2026 poz. 1474) — dotyczy wyłącznie progu 05 90; dla podstawy zasiłku wskaźnik czysto pomocniczy',
  },
  individualMinBase0590: {
    title: 'Indywidualna najniższa podstawa dla Małego ZUS Plus (05 90)',
    whatToEnter:
      'Odczytaj kwotę z deklaracji ZUS DRA cz. II (lub ZUS RCA cz. II) złożonej za styczeń lub pierwszy miesiąc korzystania z Małego ZUS Plus — pole „Najniższa podstawa wymiaru składek” (połowa średniego miesięcznego dochodu z poprzedniego roku, w widełkach od 30% płacy minimalnej do 60% prognozowanego przeciętnego wynagrodzenia).',
    howItAffects:
      'Ustawia domyślną kolumnę „Najniższa podstawa” dla miesięcy z kodem 05 90. Jeśli przy stażu < 12 pełnych miesięcy płacisz wyższą podstawę niż to minimum, tylko część do minimum wejdzie w 100%, a nadwyżka po 1/12 za każdy pełny miesiąc.',
    zusRule:
      'Dla kodu 05 90 (art. 18c u.s.u.s.) najniższą podstawą we wzorze z art. 48a ustawy zasiłkowej jest indywidualna najniższa podstawa ustalona z dochodu za poprzedni rok — chyba że spełniono warunek z pkt 355 (deklaracja ≥ 60% przez cały okres prowadzenia JDG).',
    pdfRef:
      'Art. 18c u.s.u.s. (t.j. Dz.U. 2026 poz. 1474), art. 48a ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); pomocniczo Komentarz ZUS: pkt 354 przykład 2, pkt 355',
  },
  activeVariant: {
    title: 'Główny wariant wypłaty zasiłku (81,5% vs 100% + 70%)',
    whatToEnter:
      'Wybierz wariant, który ma być pokazany jako główny harmonogram miesięczny. W Kroku 4 kalkulator i tak zestawi oba warianty obok siebie z dokładną różnicą w złotych.',
    howItAffects:
      'Zmienia stawkę procentową w harmonogramie miesięcznym i w podglądzie na żywo: stałe 81,5% przez cały okres albo wyższe wypłaty 100% na macierzyńskim i niższe 70% na rodzicielskim.',
    zusRule:
      'Złożenie wniosku ZAM w eZUS (PUE ZUS) w terminie 21 dni po porodzie (lub przyjęciu dziecka) daje stałą stawkę 81,5% za urlop macierzyński i rodzicielski (art. 30a ust. 1 i art. 31 ust. 3 — poza nieprzenoszalnymi 9 tyg. drugiego rodzica na 70%). Brak wniosku w terminie 21 dni oznacza 100% za macierzyński i 70% za rodzicielski (wniosek o rodzicielski składa się przed jego rozpoczęciem).',
    pdfRef:
      'Art. 30a ust. 1 i art. 31 ust. 1–3 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); pomocniczo Komentarz ZUS: pkt 168, pkt 170–172, pkt 181',
  },
  childrenCount: {
    title: 'Liczba dzieci przy jednym porodzie lub przyjęciu',
    whatToEnter:
      'Wybierz liczbę dzieci urodzonych podczas jednego porodu (lub przyjętych jednocześnie na wychowanie przy przysposobieniu / w rodzinie zastępczej).',
    howItAffects:
      'Automatycznie wydłuża czas trwania urlopu macierzyńskiego i rodzicielskiego, przesuwa datę zakończenia zasiłku oraz zwiększa łączną sumę wypłat netto w harmonogramie.',
    zusRule:
      'Wymiar zasiłku za okres urlopu macierzyńskiego (art. 180 § 1 KP): 1 dziecko — 20 tyg., 2 dzieci — 31 tyg., 3 — 33 tyg., 4 — 35 tyg., 5 i więcej — 37 tyg. Urlop rodzicielski (art. 182¹a § 1 KP): 41 tyg. przy 1 dziecku i 43 tyg. przy porodzie mnogim (w tym 9 tyg. wyłącznych dla drugiego rodzica).',
    pdfRef:
      'Art. 180 § 1, art. 182¹a § 1 i art. 183 KP (t.j. Dz.U. 2026 poz. 1245), art. 29a ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); pomocniczo Komentarz ZUS: pkt 108, pkt 122, pkt 129, pkt 131',
  },
  secondParent9Weeks: {
    title: '9 tygodni dla drugiego rodzica (część nieprzenoszalna)',
    whatToEnter:
      'Zaznacz, aby doliczyć 9-tygodniową część urlopu rodzicielskiego przysługującą wyłącznie drugiemu rodzicowi (do wykorzystania do końca roku kalendarzowego, w którym dziecko kończy 6 lat). Możesz zostawić szacunek wg tej samej podstawy albo włączyć w Kroku 3 odrębną miesięczną podstawę i indywidualną stawkę PIT 2. rodzica (0% / 12% / 32%).',
    howItAffects:
      'Dodaje do harmonogramu i sumy rodzinnej 63 dni zasiłku liczone w stawce 70% od wybranej podstawy i stawki PIT 2. rodzica, wyraźnie oddzielone od głównej części urlopu mamy.',
    zusRule:
      'Każdemu z rodziców przysługuje wyłączne, nieprzenoszalne prawo do 9 tygodni urlopu rodzicielskiego (art. 182¹a § 4 KP), zawsze w wysokości 70% podstawy wymiaru (nawet gdy matka pobierała 81,5%). Podwyższenie zasiłku do minimum 1 000 zł netto (art. 31 ust. 3f ustawy zasiłkowej, pkt 190) ustalane jest dla drugiego rodzica niezależnie od zasiłku matki.',
    pdfRef:
      'Art. 182¹a § 4 i art. 182¹c § 1 KP (t.j. Dz.U. 2026 poz. 1245), art. 31 ust. 2 i 3f ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); pomocniczo Komentarz ZUS: pkt 129, pkt 170, pkt 190',
  },
  contributionPeriods: {
    title: 'Okresy opłacania składek (zmiana kodu lub podstawy)',
    whatToEnter:
      'Na podstawie deklaracji ZUS DRA z eZUS (PUE ZUS) z ostatnich 12 miesięcy dodaj osobny wiersz dla każdego przedziału, w którym zmienił się kod ZUS (np. przejście z 05 70 na 05 10 albo pojedynczy miesiąc wakacji składkowych 05 14 / 05 74 / 05 94) lub wysokość podstawy wymiaru. Następnie kliknij „Zastosuj okresy do 12 miesięcy”.',
    howItAffects:
      'Automatycznie wypełnia tabelę 12 miesięcy właściwymi podstawami zadeklarowanymi i ustawowymi minimami dla każdego miesiąca kalendarzowego z osobna, bez ręcznego przepisywania 12 wierszy.',
    zusRule:
      'Przy zmianie kodu ubezpieczenia w okresie 12 miesięcy ZUS ustala najniższą podstawę odrębnie dla każdego miesiąca i uśrednia je (art. 48a). Pamiętaj o zakazie wstecznej korekty zadeklarowanej wyższej podstawy (art. 18 ust. 8a u.s.u.s.) oraz o skutku wakacji składkowych (art. 17a, 16 ust. 4a, 18d u.s.u.s.): za miesiąc wakacji ZUS finansuje wyłącznie najniższą podstawę dla kodu (bez proporcjonalnego pomniejszania), co przy wyższych składkach obniży średnią z 12 miesięcy.',
    pdfRef:
      'Art. 16 ust. 4a, art. 17a, art. 18 ust. 8a, art. 18d u.s.u.s. (t.j. Dz.U. 2026 poz. 1474), art. 48a ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); pomocniczo Komentarz ZUS: pkt 354 (przykład 1 i 2)',
  },
  monthStatus: {
    title: 'Status miesiąca w tabeli 12 miesięcy',
    whatToEnter:
      'Sprawdź na koncie eZUS (PUE ZUS) lub w ZUS DRA: zostaw „Pełny kalendarzowy”, jeśli chorobowe trwało od 1. do ostatniego dnia miesiąca. Wybierz „Niepełny”, jeśli przystąpiłaś w trakcie miesiąca (od 2. dnia lub później). Wybierz „Wyłączony (<1/2 mies.)”, jeśli przez ponad połowę miesiąca kalendarzowego pobierałaś inny zasiłek (np. L4 lub opiekuńczy) i opłaciłaś proporcjonalnie niższą składkę.',
    howItAffects:
      'Miesiąc „Niepełny” oraz „Wyłączony (<1/2 mies.)” jest pomijany przy liczeniu średniej i nie powiększa liczby pełnych miesięcy — z wyjątkiem sytuacji, gdy wszystkie miesiące mają status < 1/2 (wtedy wchodzą kwoty faktyczne).',
    zusRule:
      'Na JDG liczą się wyłącznie dni kalendarzowe (nigdy dni robocze, art. 50). Podstawy za niepełny miesiąc nie uzupełnia się — przyjmuje się kwotę faktyczną, z jedynym wyjątkiem zdarzenia w 1. niepełnym miesiącu przy ciągłości ≤ 30 dni z poprzedniego tytułu (art. 49 ust. 2–3).',
    pdfRef:
      'Art. 48, art. 48a, art. 49 ust. 2–3 i art. 50 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); pomocniczo Komentarz ZUS: pkt 343–344, pkt 353, pkt 358',
  },
  minStatutoryBase: {
    title: 'Najniższa podstawa wymiaru w danym miesiącu',
    whatToEnter:
      'Pole uzupełnia się automatycznie według kodu ZUS i roku kalendarzowego. Zmień je ręcznie tylko wtedy, gdy w danym miesiącu obowiązywała Cię inna indywidualna podstawa z ZUS DRA cz. II (kod 05 90) albo historyczna stawka sprzed 2023 r.',
    howItAffects:
      'Przy stażu krótszym niż 12 pełnych miesięcy dzieli Twoją podstawę w danym miesiącu na część minimalną (wchodzącą w 100% po −13,71%) oraz nadwyżkę ponad minimum (wchodzącą po 1/12 za każdy pełny miesiąc). Przy pełnych 12 miesiącach nie zmienia wyniku.',
    zusRule:
      'We wzorze z art. 48a ustawy zasiłkowej podstawa wymiaru to suma przeciętnej najniższej podstawy po odliczeniu 13,71% oraz 1/12 przeciętnej kwoty nadwyżek po odliczeniu 13,71% pomnożonej przez liczbę pełnych miesięcy ubezpieczenia (maks. 12).',
    pdfRef:
      'Art. 48a ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854), art. 18, 18a i 18c u.s.u.s. (t.j. Dz.U. 2026 poz. 1474); pomocniczo Komentarz ZUS: pkt 352, pkt 354–355',
  },
  priorTitleContinuity: {
    title: 'Poprzednie ubezpieczenie chorobowe — przerwa ≤ 30 dni',
    whatToEnter:
      'Zaznacz, jeśli bezpośrednio przed dobrowolnym chorobowym na obecnej JDG podlegałaś ubezpieczeniu chorobowemu z innego wcześniejszego tytułu ALBO z poprzedniej JDG po jej zamknięciu lub zawieszeniu na maks. 30 dni (w tym pełny luty 28/29 dni), a przerwa nie przekroczyła 30 dni (sprawdzisz daty na ZUS ZWUA / eZUS (PUE ZUS)). Podaj liczbę pełnych miesięcy kalendarzowych sprzed przerwy (0–12), a w polu przerwy zostaw „Brak przerwy”. Przy zdarzeniu przed upływem 1. pełnego miesiąca wpisz uzupełnioną podstawę za 1. miesiąc.',
    howItAffects:
      'Przychód sprzed zamknięcia lub zawieszenia JDG nie wchodzi do średniej podstawy (tabela 12 mies. obejmuje tylko okres po wznowieniu / otwarciu nowej JDG), ale pełne miesiące sprzed przerwy skracają 90-dniowy okres wyczekiwania na L4 oraz podnoszą mnożnik 1/12 nadwyżek (np. 3 pełne mies. nowej JDG + 9 pełnych mies. poprzedniego tytułu = 12/12).',
    zusRule:
      'Poprzedni okres chorobowego z przerwą ≤ 30 dni dolicza się do 90 dni wyczekiwania na L4 (art. 4 ust. 2 — bezsporne także po zawieszeniu JDG ≤ 30 dni) oraz do liczby pełnych miesięcy we wzorze z nadwyżkami, łącznie maks. 12 (art. 48a ust. 2 i 4 — przy zawieszeniu tej samej JDG ≤ 30 dni warto potwierdzić zaliczenie do mnożnika 1/12 w oddziale ZUS, gdyż art. 48a ust. 4 odnosi się wprost do innego tytułu). UWAGA na granicę 90 dni: kalkulator szacuje dni poprzedniego tytułu przybliżeniem priorTitleFullMonths × 30, tymczasem ZUS liczy rzeczywiste dni kalendarzowe (pkt 29 Przykład 3) — przy łącznym stażu bliskim 90 dni zweryfikuj dokładną sumę dni na ZUS ZUA/ZWUA. Zdarzenie w 1. niepełnym miesiącu przy ciągłości ≤ 30 dni to jedyny wyjątek uzupełnienia podstawy w JDG (art. 49 ust. 2–3).',
    pdfRef:
      'Art. 4 ust. 2, art. 48a ust. 2 i 4, art. 49 ust. 2–3 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); pomocniczo Komentarz ZUS: pkt 16–18, pkt 21, pkt 29 (Przykład 3), pkt 356–358, pkt 360–362',
  },
  gapType: {
    title: 'Przerwa w dobrowolnym ubezpieczeniu chorobowym',
    whatToEnter:
      'Wybierz „Brak przerwy”, jeśli w analizowanym okresie JDG opłacałaś chorobowe bez wyłączeń — także przy zawieszeniu JDG na maks. 30 dni (w tym pełny luty 28/29 dni) albo zamknięciu i ponownym otwarciu JDG w ciągu 0–30 dni (wówczas w Kroku 1 wpisz datę wznowienia / nowej JDG, a pełne miesiące sprzed przerwy podaj w sekcji ciągłości ≤ 30 dni). Opcję „Przerwa > 30 dni” wybieraj wyłącznie wtedy, gdy w trakcie analizowanego okresu przerwa w chorobowym (w tym zawieszenie lub zamknięcie JDG) przekroczyła 30 dni.',
    howItAffects:
      'Przerwa > 30 dni w trakcie analizowanego okresu zeruje wcześniejszy staż (zarówno w tabeli 12 miesięcy, jak i w 90-dniowym wyczekiwaniu na L4 oraz wyłącza ciągłość z poprzedniego tytułu).',
    zusRule:
      'Przerwa przypadająca wyłącznie na niedzielę lub dzień ustawowo wolny od pracy nie przerywa ciągłości (art. 14 u.s.u.s.). Przerwa ≤ 30 dni przy trwającym tym samym tytule JDG (wyłączenie na wniosek bez zawieszania firmy) pozwala wliczyć przychód sprzed przerwy po upływie min. 1 pełnego miesiąca (pkt 357), lecz samo wyłączenie z chorobowego na wniosek przy dalszym prowadzeniu JDG nie daje prawa do zasiłku chorobowego po wyłączeniu (pkt 52). Przerwa > 30 dni resetuje podstawę i okres wyczekiwania.',
    pdfRef:
      'Art. 4 ust. 2, art. 48a i art. 49 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854), art. 14 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474); pomocniczo Komentarz ZUS: pkt 52, pkt 341, pkt 357, pkt 373',
  },
  gapBetweenL4AndBirth: {
    title: 'Przerwa między L4 w ciąży a dniem porodu',
    whatToEnter:
      'Wybierz, czy między ostatnim dniem zwolnienia L4 a porodem wystąpi przerwa krótsza niż pełny miesiąc kalendarzowy, co najmniej 1 pełny miesiąc kalendarzowy, czy też przerwa w samym dobrowolnym ubezpieczeniu chorobowym. Uwaga: „miesiąc kalendarzowy” to nie „30 dni” — przykład: koniec L4 15 marca i poród 20 kwietnia to 35 dni przerwy, ale bez pełnego miesiąca kalendarzowego pomiędzy nimi, więc ZUS nie przelicza podstawy na nowo (o ile trwało nieprzerwane chorobowe).',
    howItAffects:
      'Decyduje, czy zasiłek macierzyński przejmie dokładnie tę samą podstawę co L4 w ciąży, czy kalkulator przeliczy podstawę macierzyńskiego od nowa z 12 miesięcy przed porodem.',
    zusRule:
      'Przy przerwie między zasiłkami krótszej niż pełny miesiąc kalendarzowy ZUS nie przelicza podstawy na nowo (art. 43 w zw. z art. 52 — dopiero pełny miesiąc kalendarzowy przerwy, np. cały kwiecień od 1. do 30. dnia, wywołuje przeliczenie), CHYBA ŻE wystąpiła przerwa w dobrowolnym ubezpieczeniu chorobowym inna niż niedziela lub święto (pkt 373) — wtedy podstawę ustala się od nowa.',
    pdfRef:
      'Art. 43 i art. 52 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); pomocniczo Komentarz ZUS: pkt 368, pkt 373',
  },
  zusDebt: {
    title: 'Zadłużenie w ZUS powyżej 1% płacy minimalnej',
    whatToEnter:
      'Sprawdź saldo konta płatnika na eZUS (PUE ZUS) w zakładce „Rozliczenia z ZUS”. Samo spóźnienie w opłaceniu składki nie wyłącza już automatycznie z dobrowolnego chorobowego — zaznacz to pole wyłącznie wtedy, gdy na dzień powstania prawa do zasiłku masz zaległość w składkach społecznych przekraczającą 1% minimalnego wynagrodzenia (48,06 zł w 2026 r. / 49,50 zł w 2027 r.) i nie masz układu ratalnego ani odroczenia.',
    howItAffects:
      'Wstrzymuje i zeruje wypłatę zasiłku w kalkulatorze (0,00 zł, pusty harmonogram wypłat) do czasu spłaty całości zaległości w terminie 6 miesięcy — w panelu „Wzór” widoczna pozostaje sama wyliczona podstawa wymiaru i stawka dzienna 100%. Aby sprawdzić pełną wysokość wypłaty po uregulowaniu długu, odznacz tę opcję.',
    zusRule:
      'Zadłużenie w składkach społecznych > 1% płacy minimalnej (48,06 zł w 2026 r., 49,50 zł w 2027 r.) w dniu powstania prawa wstrzymuje wypłatę zasiłku do czasu spłaty całości długu (art. 2a ustawy zasiłkowej). Spłata całości zaległości w ciągu 6 miesięcy od powstania prawa przywraca prawo do wypłaty — ZUS wypłaca wówczas zasiłek w terminie do 60 dni od dnia spłaty (art. 64 ust. 3). Brak spłaty w ciągu 6 miesięcy powoduje przedawnienie prawa do świadczenia (art. 67 ust. 1).',
    pdfRef:
      'Art. 2a, art. 64 ust. 3 i art. 67 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); pomocniczo Komentarz ZUS: pkt 25–30',
  },
  rulePkt355: {
    title: 'Zasada pkt 355 (deklaracja ≥ 60% przez cały okres JDG)',
    whatToEnter:
      'Dotyczy wyłącznie kodów 05 70 (Preferencyjny ZUS) i 05 90 (Mały ZUS Plus). Zaznacz na podstawie archiwalnych deklaracji ZUS DRA tylko wtedy, gdy przez CAŁY okres prowadzenia działalności — także przed przystąpieniem do chorobowego — deklarowałaś składki od co najmniej 60% prognozowanego przeciętnego wynagrodzenia.',
    howItAffects:
      'Podnosi w tabeli 12 miesięcy pole „Najniższa podstawa” z 30% płacy minimalnej (lub indywidualnej podstawy 05 90) aż do 60% prognozowanego przeciętnego wynagrodzenia, co istotnie zwiększa podstawę przy stażu krótszym niż 12 pełnych miesięcy.',
    zusRule:
      'Jeśli osoba na kodzie 05 70 lub 05 90 przez cały okres prowadzenia działalności zadeklarowała podstawę wymiaru nie niższą niż 60% prognozowanego wynagrodzenia, ZUS we wzorze z art. 48a przyjmuje jako najniższą podstawę 60% prognozowanego wynagrodzenia (a nie 30% płacy minimalnej).',
    pdfRef:
      'Art. 48a ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854), art. 18a i 18c u.s.u.s. (t.j. Dz.U. 2026 poz. 1474); pomocniczo Komentarz ZUS: pkt 355 (str. 129–130)',
  },
  leaveBasisType: {
    title: 'Podstawa prawa do zasiłku macierzyńskiego',
    whatToEnter:
      'Zostaw „Urodzenie dziecka” przy standardowym porodzie. Jeśli przyjmujesz dziecko na wychowanie (przysposobienie lub rodzina zastępcza), wybierz właściwy wariant — w tym skrócony (min. 9 + 38 tyg., albo 62 tyg. z „Za życiem”), gdy dziecko zbliża się do granicy wieku 7, 10 lub 14 lat.',
    howItAffects:
      'Dostosowuje liczbę tygodni urlopu macierzyńskiego i rodzicielskiego w harmonogramie, etykietę terminu 21 dni („po porodzie” vs „po przyjęciu dziecka”) oraz listę dokumentów do ZUS.',
    zusRule:
      'Zasiłek za okres urlopu na warunkach urlopu macierzyńskiego przysługuje nie krócej niż 9 tygodni, a rodzicielski wynosi wtedy 38 tyg. lub 62 tyg. z zaświadczeniem „Za życiem” (art. 183 § 4³ pkt 3 i § 4⁵ KP, art. 4 ust. 3 u.z.ż., Dz.U. 2024 poz. 1829). Szczególne uprawnienia poza harmonogramem: uzupełniający urlop macierzyński dla wcześniaków/hospitalizowanych do 8 lub 15 tyg. w 100% (art. 180², art. 183 § 3¹ KP), martwe urodzenie — 8 tyg. bez wymogu ustalania płci (art. 180¹ KP, § 13 Dz.U. 2026 poz. 1316) oraz możliwość przerwania zasiłku przy hospitalizacji dziecka po 8 tyg. (art. 181 KP).',
    pdfRef:
      'Art. 180, 180¹, 180², 181 i 183 (§ 1, § 3¹, § 4³ pkt 3, § 4⁵) KP (t.j. Dz.U. 2026 poz. 1245), art. 4 ust. 3 u.z.ż. (t.j. Dz.U. 2024 poz. 1829), § 13 rozp. MRPiPS (Dz.U. 2026 poz. 1316); pomocniczo Komentarz ZUS: pkt 108, pkt 122–132',
  },
  weeksBeforeBirth: {
    title: 'Urlop macierzyński przed przewidywaną datą porodu (0–6 tyg.)',
    whatToEnter:
      'Wpisz liczbę pełnych tygodni (0–6), które chcesz wykorzystać przed przewidywaną datą porodu (wymagane zaświadczenie lekarskie o przewidywanej dacie porodu — § 13 ust. 1 rozp. MRPiPS). Zostaw 0, jeśli zasiłek macierzyński zaczynasz w dniu porodu.',
    howItAffects:
      'Przesuwa start wypłaty macierzyńskiego wcześniej niż data porodu (skracając ewentualne L4 przed porodem) i uwzględnia rozliczenie różnicy 100% → 81,5% w wariancie długiego wniosku.',
    zusRule:
      'Przed przewidywaną datą porodu można wykorzystać maks. 6 tygodni macierzyńskiego (art. 180 § 2 KP). W wariancie 81,5% okres przed porodem ZUS wypłaca wstępnie w stawce 100%, a po złożeniu wniosku ZAM o 81,5% w ciągu 21 dni po porodzie rozlicza nadpłatę z bieżącej wypłaty zasiłku.',
    pdfRef:
      'Art. 180 § 2 KP (t.j. Dz.U. 2026 poz. 1245), art. 29a i art. 30a ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854), § 13 ust. 1 rozp. MRPiPS (Dz.U. 2026 poz. 1316); pomocniczo Komentarz ZUS: pkt 108, pkt 172, pkt 210 ppkt 1',
  },
  specialLeaves: {
    title: 'Szczególne uprawnienia: „Za życiem”, rezygnacja, ojcowski i sytuacje szczególne',
    whatToEnter:
      'Zaznacz wyłącznie te opcje, które dotyczą Twojej sytuacji: zaświadczenie lekarskie z ustawy „Za życiem”, symulację rezygnacji z całego rodzicielskiego na wariancie 81,5% lub dodatkowy 2-tygodniowy zasiłek za okres urlopu ojcowskiego.',
    howItAffects:
      'Wydłuża urlop rodzicielski o 24 tygodnie („Za życiem”), przelicza jednorazowe wyrównanie ze stawki 81,5% do 100% oraz kwotę utraconą (przy rezygnacji) albo dopisuje osobne 14 dni wypłaty w 100% dla urlopu ojcowskiego.',
    zusRule:
      '„Za życiem” (art. 4 ust. 3 u.z.ż., Dz.U. 2024 poz. 1829; art. 183 § 4³ pkt 3 i § 4⁵ KP) podnosi wymiar rodzicielskiego o 24 tyg. (65 / 67 / 62 tyg.). Rezygnacja z pełnego rodzicielskiego na 81,5% (0 dni w 1. roku, art. 31 ust. 4) daje wyrównanie macierzyńskiego do 100% z weryfikacją nadpłaty dopłaty 1 000 zł. Ojcowski (art. 182³ KP) to 14 dni w 100% bez dopłaty 1 000 zł. Dodatkowo Kodeks pracy przewiduje: uzupełniający urlop macierzyński do 8 lub 15 tyg. w 100% (art. 180², art. 183 § 3¹ KP), 8 tyg. zasiłku przy martwym urodzeniu bez wymogu ustalania płci (art. 180¹ KP, § 13 Dz.U. 2026 poz. 1316) oraz przerwanie zasiłku przy hospitalizacji dziecka po 8 tyg. (art. 181 KP).',
    pdfRef:
      'Art. 180¹, 180², 181, 182³, 183 § 3¹, § 4³ pkt 3 i § 4⁵ KP (t.j. Dz.U. 2026 poz. 1245), art. 4 ust. 3 u.z.ż. (t.j. Dz.U. 2024 poz. 1829), art. 31 ust. 3a i 4 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854), § 13 rozp. MRPiPS (Dz.U. 2026 poz. 1316); pomocniczo Komentarz ZUS: pkt 130, 154–156, 161–164, 174–178, 186, 200–203',
  },
  pitAndTopUp: {
    title: 'Zaliczka PIT (ZPZ-1 / ulgi 0%) i podwyższenie do 1 000 zł',
    whatToEnter:
      'Wybierz stawkę zaliczki na podatek PIT dla zasiłku macierzyńskiego: domyślnie 12% (I próg), 32% (II próg) lub 0% (ulgi PIT-0 dla młodych, na powrót lub rodzin 4+ po złożeniu wniosku ZPZ-1 w eZUS — UWAGA: limit 85 528 zł rocznie i zwolnienie 0% dotyczą WYŁĄCZNIE zasiłku macierzyńskiego, NIE obejmują L4 w ciąży!). Przy równoległym zasiłku macierzyńskim z innego tytułu wpisz jego kwotę netto/mies.',
    howItAffects:
      'Określa zaliczkę PIT (zaokrąglaną do pełnych zł wg art. 63 § 1 Ordynacji podatkowej — kalkulator liczy zaliczkę bez pomniejszenia o 1/12 kwoty zmniejszającej 300 zł) oraz sprawdza, czy ZUS dopłaci nieopodatkowane wyrównanie do 1 000 zł netto miesięcznie. Przy stawce 0% kalkulator dla L4 nadal prawidłowo liczy 12% PIT.',
    zusRule:
      'Zasiłki z ZUS stanowią przychód z innych źródeł (art. 20 ustawy o PIT). ZUS pobiera domyślnie 12% zaliczki bez 1/12 kwoty zmniejszającej (art. 34 ust. 3 PIT — tak właśnie liczy kalkulator), jednak przedsiębiorca MOŻE złożyć bezpośrednio w eZUS formularz ZPZ-1 (art. 31b PIT) o stosowanie 1/12 (300 zł), 1/24 (150 zł) lub 1/36 (100 zł) kwoty zmniejszającej albo zwolnienia 0% PIT (limit 85 528 zł, art. 21 ust. 1 pkt 152–154 PIT — wyłącznie macierzyński, nigdy L4). Podwyższenie do 1 000 zł netto (art. 31 ust. 3a–3f w zw. z art. 17c u.ś.r.) przysługuje z urzędu, a przy zbiegu tytułów należy powiadomić ZUS i płatników (art. 62 ust. 4–6 ustawy zasiłkowej).',
    pdfRef:
      'Art. 20, art. 21 ust. 1 pkt 148, 152–154, art. 31b i art. 34 ust. 3 ustawy o PIT (t.j. Dz.U. 2026 poz. 592), art. 63 § 1 Ordynacji podatkowej (t.j. Dz.U. 2026 poz. 622), art. 17c u.ś.r. (t.j. Dz.U. 2026 poz. 1240), art. 31 ust. 3a–3f i art. 62 ust. 4–6 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); pomocniczo Komentarz ZUS: pkt 184–188, pkt 190–193, pkt 204–208',
  },
};
