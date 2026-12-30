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
 * Opisy pomocnicze dla ikon informacyjnych (i), oparte wyłącznie na przepisach dla JDG:
 * Komentarz ZUS do ustawy z 25.06.1999 r. (sierpień 2023 r., Załącznik Nr 994800/0200/16/2023).
 */
export const FIELD_HELP_CONTENT: Record<FieldHelpKey, FieldHelpEntry> = {
  jdgStartDate: {
    title: 'Data rozpoczęcia działalności gospodarczej',
    whatToEnter:
      'Wpisz datę rozpoczęcia jednoosobowej działalności gospodarczej z wpisu w CEIDG albo z formularza ZUS ZUA (blok IV/V). Zmiana lub dodanie kodu PKD w trakcie tej samej JDG nie przerywa działalności — zostaw pierwotną datę. Jeśli JDG była wznawiana po zawieszeniu albo zamknięta i otwarta na nowo, wpisz datę wznowienia / rozpoczęcia nowej JDG. Uwaga: ponowne otwarcie JDG w ciągu 60 miesięcy od zamknięcia poprzedniej wyklucza ponowne skorzystanie z Ulgi na start (05 40) oraz Preferencyjnego ZUS (05 70).',
    howItAffects:
      'Wyznacza minimalną datę dla dobrowolnego chorobowego oraz zakres miesięcy w tabeli 12 miesięcy. Pozwala też sprawdzić chronologię okresów składek.',
    zusRule:
      'Data rozpoczęcia JDG jest potrzebna m.in. do weryfikacji zasady pkt 355 (czy przez cały okres prowadzenia działalności — nawet przed przystąpieniem do chorobowego — deklarowano podstawę co najmniej 60% prognozowanego wynagrodzenia).',
    pdfRef: 'Komentarz ZUS: str. 3 (wstęp), pkt 355',
  },
  voluntarySickness: {
    title: 'Dobrowolna składka na ubezpieczenie chorobowe',
    whatToEnter:
      'Zaznacz „Tak”, jeśli opłacasz dobrowolną składkę chorobową (2,45% podstawy — sprawdzisz to w zgłoszeniu ZUS ZUA w sekcji VIII oraz na miesięcznej deklaracji ZUS DRA w polu składek chorobowych). Zaznacz „Nie”, jeśli korzystasz z Ulgi na start (kod 05 40) lub opłacasz wyłącznie składki obowiązkowe bez chorobowego.',
    howItAffects:
      'Bez zaznaczenia „Tak” kalkulator wyliczy zasiłek w kwocie 0,00 zł i zablokuje pole podstawy chorobowego, ponieważ ZUS nie przyzna żadnego zasiłku z tytułu JDG.',
    zusRule:
      'Dla przedsiębiorcy (JDG) ubezpieczenie chorobowe jest wyłącznie dobrowolne. Warunkiem prawa do zasiłku chorobowego oraz zasiłku macierzyńskiego jest podleganie temu ubezpieczeniu w dniu powstania niezdolności do pracy lub porodu.',
    pdfRef: 'Komentarz ZUS: str. 3 (wstęp), pkt 10, pkt 104',
  },
  sicknessStartDate: {
    title: 'Data przystąpienia do dobrowolnego chorobowego',
    whatToEnter:
      'Wpisz dokładny dzień objęcia dobrowolnym ubezpieczeniem chorobowym z druku ZUS ZUA (sekcja VIII) lub z profilu PUE ZUS → zakładka „Ubezpieczenia i płatnicy”. Zwróć szczególną uwagę na dzień miesiąca — 1. dzień a 2. dzień miesiąca daje zupełnie inne wyliczenie!',
    howItAffects:
      'Decyduje, od kiedy upłynie 90-dniowy okres wyczekiwania na L4 w ciąży (dla macierzyńskiego okres wyczekiwania wynosi 0 dni) oraz ile pełnych miesięcy kalendarzowych wejdzie do podstawy zasiłku i do mnożnika 1/12 nadwyżek.',
    zusRule:
      'Dla JDG pełnym miesiącem kalendarzowym jest wyłącznie miesiąc, w którym dobrowolne ubezpieczenie chorobowe trwa od 1. dnia kalendarzowego (nawet gdy 1. dzień to niedziela lub święto). Miesiąc rozpoczęty od 2. lub kolejnego dnia jest wyłączany jako niepełny.',
    pdfRef: 'Komentarz ZUS: pkt 13, pkt 104, pkt 353',
  },
  expectedBirthDate: {
    title: 'Przewidywany termin porodu / przyjęcia dziecka',
    whatToEnter:
      'Wpisz przewidywaną datę porodu z karty ciąży (albo datę przyjęcia dziecka na wychowanie przy przysposobieniu lub w rodzinie zastępczej).',
    howItAffects:
      'Jeśli nie planujesz L4 w ciąży, od tej daty cofamy się o 12 pełnych miesięcy, by wyznaczyć okno podstawy ZUS. Data wyznacza również dokładny harmonogram wypłat, terminy złożenia wniosków w ZUS i datę zakończenia zasiłku przed powrotem do działalności.',
    zusRule:
      'Od dnia porodu biegnie nieprzekraczalny termin 21 dni na złożenie długiego wniosku o stałą stawkę 81,5% za cały okres (macierzyński + rodzicielski). W przypadku JDG zasiłek wypłaca wyłącznie ZUS na podstawie druku Z-3b i wymaganych zaświadczeń.',
    pdfRef: 'Komentarz ZUS: pkt 108, pkt 122, pkt 171, pkt 181',
  },
  plannedL4Date: {
    title: 'Planowane przejście na L4 w ciąży (opcjonalnie)',
    whatToEnter:
      'Wpisz planowaną datę rozpoczęcia zwolnienia lekarskiego e-ZLA z kodem „B” (ciąża). Jeśli planujesz prowadzić działalność aż do porodu, wyczyść pole przyciskiem „X”.',
    howItAffects:
      'Jeśli na dzień L4 spełniasz 90 dni wyczekiwania, okno 12 miesięcy do podstawy liczy się wstecz od miesiąca L4, a kalkulator wylicza także kwotę zasiłku chorobowego 100% za okres przed porodem oraz przenosi podstawę na macierzyński (przy braku długiej przerwy).',
    zusRule:
      'Na JDG zasiłek chorobowy w ciąży wypłaca ZUS od 1. dnia e-ZLA, w wysokości 100% podstawy do 270 dni, po 90 dniach nieprzerwanego chorobowego; jeśli przerwa między L4 a porodem jest krótsza niż pełny miesiąc kalendarzowy i bez przerwy w chorobowym, podstawa nie jest ustalana na nowo. W ciąży nie działa limit 91 dni zasiłku po ustaniu tytułu (pkt 45), L4 w ciąży po przerwie ≤ 60 dni od zwykłego L4 otwiera nowy 270-dniowy okres zasiłkowy (pkt 47), a przy wypłacie 80% bez kodu „B” po porodzie przysługuje wyrównanie do 100% na wniosek (pkt 62).',
    pdfRef: 'Komentarz ZUS: pkt 13, pkt 43, pkt 45, pkt 47, pkt 53, pkt 62, pkt 368, pkt 373',
  },
  insuranceCode: {
    title: 'Aktualny kod tytułu ubezpieczenia ZUS',
    whatToEnter:
      'Sprawdź 4-cyfrowy kod na pierwszej stronie deklaracji ZUS DRA (blok III) lub zgłoszenia ZUS ZUA (blok V): 05 10 (Duży / Pełny ZUS), 05 70 (Preferencyjny ZUS przez 24 mies.), 05 90 (Mały ZUS Plus), 05 40 (Ulga na start — bez chorobowego) albo opcję 05 11 / Inny (osoba współpracująca przy JDG — kod 05 11, lub wspólnik jednoosobowej sp. z o.o. — kod 05 43).',
    howItAffects:
      'Automatycznie dobiera ustawową najniższą podstawę wymiaru dla każdego roku w tabeli 12 miesięcy i weryfikuje, czy kod daje prawo do dobrowolnego chorobowego (kod 05 40 wyklucza zasiłki).',
    zusRule:
      'Kod ZUS decyduje o wysokości najniższej podstawy wymiaru (30% płacy minimalnej dla 05 70, indywidualna dla 05 90 albo 60% prognozowanego przeciętnego wynagrodzenia dla 05 10, 05 11 i 05 43). Osoba współpracująca (05 11) oraz wspólnik jednoosobowej sp. z o.o. (05 43) nie mają prawa do ulg 05 40, 05 70 ani 05 90 (zawsze obowiązuje min. 60%). Przejście między prowadzeniem JDG a statusem osoby współpracującej (05 11) to zmiana tytułu ubezpieczenia — przy przerwie ≤ 30 dni dolicza się pełne miesiące (ciągłość), ale nie przenosi się średniego przychodu z poprzedniego tytułu.',
    pdfRef: 'Komentarz ZUS: str. 3 (wstęp), pkt 346, pkt 352–356, pkt 365',
  },
  quickMonthlyBase: {
    title: 'Zadeklarowana miesięczna podstawa chorobowego (zł)',
    whatToEnter:
      'Wpisz KWOTĘ PODSTAWY wymiaru składek na ubezpieczenie chorobowe z miesięcznej deklaracji ZUS DRA (blok IV/V, kolumna „Podstawa wymiaru składek na ubezpieczenie chorobowe”). UWAGA: nie wpisuj tu wysokości przelewanej co miesiąc składki ZUS (np. 1 600 zł), tylko podstawę wymiaru (np. 5 652 zł dla Pełnego ZUS w 2026 r.). Przy zmiennych podstawach użyj tabeli 12 miesięcy poniżej.',
    howItAffects:
      'To główna liczba, od której kalkulator odlicza 13,71%, nakłada limit 250% przeciętnego wynagrodzenia i wylicza dzienną oraz miesięczną kwotę zasiłku netto. Wpisanie tu kwoty samej składki zamiast podstawy mocno zaniży wynik.',
    zusRule:
      'Podstawę wymiaru zasiłku stanowi przeciętny miesięczny przychód (zadeklarowana podstawa) z 12 pełnych miesięcy kalendarzowych poprzedzających zdarzenie, ograniczony w górę do 250% prognozowanego przeciętnego wynagrodzenia i pomniejszony o stałe 13,71% (bez limitu 30-krotności). Przy stażu < 12 mies. nadwyżka ponad minimum wchodzi po 1/12 za każdy pełny miesiąc.',
    pdfRef: 'Komentarz ZUS: pkt 339–340, pkt 346, pkt 352',
  },
  averageMonthlyIncome: {
    title: 'Średniomiesięczny dochód z działalności (zł)',
    whatToEnter:
      'Wpisz orientacyjny miesięczny dochód ze swojej firmy (przychód minus koszty z KPiR lub przybliżona kwota „na rękę” z ryczałtu). Możesz wpisać 0 zł, jeśli nie chcesz porównywać zasiłku z dotychczasowym dochodem.',
    howItAffects:
      'Nie zmienia kwoty zasiłku wyliczanego przez ZUS ani o grosz. Służy wyłącznie do pokazania w podsumowaniu procentowego wskaźnika zastąpienia dochodu (ile % obecnego dochodu pokryje zasiłek).',
    zusRule:
      'ZUS na JDG nie ustala podstawy zasiłku od faktycznego dochodu z faktur ani z PIT-36/PIT-28 — liczy się wyłącznie podstawa składek społecznych zadeklarowana w ZUS DRA (z wyjątkiem ustalania indywidualnej najniższej podstawy na Małym ZUS Plus 05 90).',
    pdfRef: 'Wskaźnik pomocniczy (nie wpływa na podstawę ZUS)',
  },
  individualMinBase0590: {
    title: 'Indywidualna najniższa podstawa dla Małego ZUS Plus (05 90)',
    whatToEnter:
      'Odczytaj kwotę z deklaracji ZUS DRA cz. II (lub ZUS RCA cz. II) złożonej za styczeń lub pierwszy miesiąc korzystania z Małego ZUS Plus — pole „Najniższa podstawa wymiaru składek” (połowa średniego miesięcznego dochodu z poprzedniego roku, w przedziale od 30% płacy minimalnej do 60% prognozowanego wynagrodzenia).',
    howItAffects:
      'Ustawia domyślną kolumnę „Najniższa podstawa” dla miesięcy z kodem 05 90. Jeśli płacisz wyższą podstawę niż to minimum przy stażu krótszym niż 12 pełnych miesięcy, tylko część do tego minimum wejdzie w 100%, a reszta w 1/12 za każdy pełny miesiąc.',
    zusRule:
      'Zgodnie z przykładem 2 do pkt 354 Komentarza ZUS dla kodu 05 90 najniższą podstawą we wzorze z pkt 352 jest indywidualna najniższa podstawa ustalona z dochodu za poprzedni rok — chyba że spełniono warunek pkt 355 (deklaracja ≥ 60% przez cały okres JDG).',
    pdfRef: 'Komentarz ZUS: pkt 354 przykład 2, pkt 355',
  },
  activeVariant: {
    title: 'Główny wariant wypłaty zasiłku (81,5% vs 100% + 70%)',
    whatToEnter:
      'Wybierz wariant, który ma być pokazany jako główny harmonogram miesięczny. W kroku 4 kalkulator i tak zestawi oba warianty obok siebie z dokładną różnicą w złotych.',
    howItAffects:
      'Zmienia stawkę procentową w harmonogramie miesięcznym i w podglądzie na żywo: stałe 81,5% przez cały okres albo wyższe wypłaty 100% na macierzyńskim i niższe 70% na rodzicielskim.',
    zusRule:
      'Długi wniosek złożony do ZUS w ciągu 21 dni po porodzie daje stałą stawkę 81,5% za urlop macierzyński i rodzicielski (poza nieprzenoszalnymi 9 tyg. drugiego rodzica — zawsze 70%). Brak wniosku w terminie 21 dni oznacza 100% za macierzyński i 70% za rodzicielski (wniosek o rodzicielski składa się najpóźniej przed dniem jego rozpoczęcia).',
    pdfRef: 'Komentarz ZUS: pkt 168, pkt 170–172, pkt 181',
  },
  childrenCount: {
    title: 'Liczba dzieci przy jednym porodzie lub przyjęciu',
    whatToEnter:
      'Wybierz liczbę dzieci urodzonych podczas jednego porodu (lub przyjętych jednocześnie na wychowanie przy przysposobieniu / w rodzinie zastępczej).',
    howItAffects:
      'Automatycznie wydłuża czas trwania urlopu macierzyńskiego i rodzicielskiego, przesuwa datę zakończenia zasiłku oraz zwiększa łączną sumę wypłat netto w harmonogramie.',
    zusRule:
      'Wymiar zasiłku za okres urlopu macierzyńskiego: 1 dziecko — 20 tyg., 2 dzieci — 31 tyg., 3 — 33 tyg., 4 — 35 tyg., 5 i więcej — 37 tyg. Rodzicielski: 41 tyg. przy 1 dziecku i 43 tyg. przy porodzie mnogim (w tym 9 tyg. wyłącznych dla drugiego rodzica).',
    pdfRef: 'Komentarz ZUS: pkt 108, pkt 122, pkt 129, pkt 131',
  },
  secondParent9Weeks: {
    title: '9 tygodni dla drugiego rodzica (część nieprzenoszalna)',
    whatToEnter:
      'Zaznacz, jeśli chcesz doliczyć w raporcie i harmonogramie orientacyjną wartość 9-tygodniowej części urlopu rodzicielskiego przysługującej wyłącznie drugiemu rodzicowi (przy założeniu tej samej podstawy wymiaru).',
    howItAffects:
      'Dodaje do harmonogramu i sumy końcowej 63 dni zasiłku liczone według stawki 70%, wyraźnie oddzielone od 32/34 tygodni mamy.',
    zusRule:
      'Każdemu z rodziców przysługuje wyłączne, nieprzenoszalne prawo do 9 tygodni urlopu rodzicielskiego. Zasiłek za te 9 tygodni ZAWSZE wynosi 70% podstawy wymiaru — niezależnie od tego, czy matka złożyła wniosek o 81,5%.',
    pdfRef: 'Komentarz ZUS: pkt 129, pkt 170',
  },
  contributionPeriods: {
    title: 'Okresy opłacania składek (zmiana kodu lub podstawy)',
    whatToEnter:
      'Na podstawie deklaracji ZUS DRA z ostatnich 12 miesięcy dodaj osobny wiersz dla każdego przedziału, w którym zmienił się kod ZUS (np. przejście z 05 70 na 05 10) albo wysokość podstawy wymiaru. Następnie kliknij „Zastosuj okresy do 12 miesięcy”.',
    howItAffects:
      'Automatycznie wypełnia tabelę 12 miesięcy właściwymi podstawami zadeklarowanymi i ustawowymi minimami dla każdego miesiąca kalendarzowego z osobna, bez ręcznego przepisywania 12 wierszy.',
    zusRule:
      'Przy zmianie kodu ubezpieczenia w okresie 12 miesięcy ZUS dla każdego miesiąca ustala najniższą podstawę właściwą dla kodu z tego konkretnego miesiąca i uśrednia je zgodnie z pkt 354 Komentarza ZUS.',
    pdfRef: 'Komentarz ZUS: pkt 354 (przykład 1 i przykład 2)',
  },
  monthStatus: {
    title: 'Status miesiąca w tabeli 12 miesięcy',
    whatToEnter:
      'Sprawdź w PUE ZUS lub w ZUS DRA: zostaw „Pełny kalendarzowy”, jeśli chorobowe trwało od 1. do ostatniego dnia miesiąca. Wybierz „Niepełny”, jeśli przystąpiłaś w trakcie miesiąca (od 2. dnia lub później). Wybierz „Wyłączony (<1/2 mies.)”, jeśli przez ponad połowę miesiąca kalendarzowego pobierałaś inny zasiłek (np. L4 lub opiekuńczy) i opłaciłaś proporcjonalnie niższą składkę.',
    howItAffects:
      'Miesiąc „Niepełny” oraz „Wyłączony (<1/2 mies.)” jest pomijany przy liczeniu średniej i nie powiększa liczby pełnych miesięcy — z wyjątkiem sytuacji, gdy wszystkie miesiące mają status < 1/2 (wtedy wchodzą kwoty faktyczne).',
    zusRule:
      'Na JDG liczą się wyłącznie dni kalendarzowe (nigdy dni robocze). Podstawy za niepełny miesiąc nie uzupełnia się — przyjmuje się kwotę faktyczną, z jedynym wyjątkiem zdarzenia w 1. niepełnym miesiącu przy ciągłości ≤ 30 dni z poprzedniego tytułu (pkt 358, 361).',
    pdfRef: 'Komentarz ZUS: pkt 343–344, pkt 353, pkt 358',
  },
  minStatutoryBase: {
    title: 'Najniższa podstawa wymiaru w danym miesiącu',
    whatToEnter:
      'Pole uzupełnia się automatycznie według kodu ZUS i roku kalendarzowego. Zmień je ręcznie tylko wtedy, gdy w danym miesiącu obowiązywała Cię inna indywidualna podstawa z ZUS DRA cz. II (kod 05 90) albo historyczna stawka sprzed 2023 r.',
    howItAffects:
      'Przy stażu krótszym niż 12 pełnych miesięcy dzieli Twoją podstawę w danym miesiącu na część minimalną (wchodzącą w 100% po −13,71%) oraz nadwyżkę ponad minimum (wchodzącą po 1/12 za każdy pełny miesiąc). Przy pełnych 12 miesiącach nie zmienia wyniku.',
    zusRule:
      'We wzorze z pkt 352 podstawa wymiaru to suma przeciętnej najniższej podstawy po odliczeniu 13,71% oraz 1/12 przeciętnej kwoty nadwyżek po odliczeniu 13,71% pomnożonej przez liczbę pełnych miesięcy ubezpieczenia (maks. 12).',
    pdfRef: 'Komentarz ZUS: pkt 352, pkt 354–355',
  },
  priorTitleContinuity: {
    title: 'Poprzednie ubezpieczenie chorobowe — przerwa ≤ 30 dni',
    whatToEnter:
      'Zaznacz, jeśli bezpośrednio przed dobrowolnym chorobowym na obecnej JDG podlegałaś ubezpieczeniu chorobowemu z innego wcześniejszego tytułu ALBO z poprzedniej JDG po jej zamknięciu lub zawieszeniu na maks. 30 dni (w tym pełny luty 28/29 dni), a przerwa nie przekroczyła 30 dni (sprawdzisz daty na ZUS ZWUA / PUE ZUS). Podaj liczbę pełnych miesięcy kalendarzowych sprzed przerwy (0–12), a w polu „Przerwa w dobrowolnym ubezpieczeniu chorobowym” zostaw „Brak przerwy”. Jeśli zdarzenie nastąpi przed upływem 1. pełnego miesiąca po wznowieniu / otwarciu JDG, wpisz uzupełnioną podstawę za 1. miesiąc.',
    howItAffects:
      'Przychód sprzed zamknięcia lub zawieszenia JDG nie wchodzi do średniej podstawy (tabela 12 mies. obejmuje tylko okres po wznowieniu / otwarciu nowej JDG), ale pełne miesiące sprzed przerwy skracają 90-dniowy okres wyczekiwania na L4 oraz podnoszą mnożnik 1/12 nadwyżek (np. 3 pełne mies. nowej JDG + 9 pełnych mies. poprzedniego okresu = 12/12 nadwyżki).',
    zusRule:
      'Poprzedni okres chorobowego z przerwą ≤ 30 dni dolicza się do 90 dni wyczekiwania na L4 (pkt 16) i do liczby pełnych miesięcy we wzorze z nadwyżkami — łącznie maks. 12 (pkt 356, 361). Uwaga ostrożnościowa przy zawieszeniu tej samej JDG (≤ 30 dni): doliczenie do 90 dni wyczekiwania jest bezsporne (pkt 16), natomiast zaliczenie miesięcy sprzed zawieszenia do mnożnika 1/12 nadwyżek (pkt 356) warto potwierdzić w oddziale ZUS, ponieważ pkt 356 literalnie dotyczy innego tytułu, a pkt 357 wyłącza okres zawieszenia. W JDG nie działa pracownicze zwolnienie z wyczekiwania po 10 latach stażu (pkt 18), natomiast do 90 dni dolicza się poprzedni KRUS (pkt 17) oraz okresy po przerwie wynikającej z urlopu wychowawczego/bezpłatnego, z wyłączeniem zasiłków pobieranych po ustaniu tytułu (pkt 16, 21). Przy zdarzeniu w 1. niepełnym miesiącu to JEDYNY przypadek uzupełnienia podstawy w JDG (do pełnego miesiąca, maks. 250% po −13,71%, pkt 358, 361).',
    pdfRef: 'Komentarz ZUS: pkt 16–18, pkt 21, pkt 356–358, pkt 360–362',
  },
  gapType: {
    title: 'Przerwa w dobrowolnym ubezpieczeniu chorobowym',
    whatToEnter:
      'Wybierz „Brak przerwy”, jeśli w obecnie analizowanym okresie JDG opłacałaś chorobowe bez wyłączeń — także przy zawieszeniu JDG na maks. 30 dni (w tym pełny luty 28/29 dni) albo zamknięciu i ponownym otwarciu JDG w ciągu 0–30 dni (wówczas w Kroku 1 wpisz datę wznowienia / nowej JDG, a pełne miesiące sprzed przerwy wpisz w sekcji „Poprzednie ubezpieczenie chorobowe — przerwa ≤ 30 dni”). Opcję „Przerwa > 30 dni” wybieraj wyłącznie wtedy, gdy w trakcie analizowanego okresu przerwa w chorobowym (w tym z powodu zawieszenia lub zamknięcia JDG) przekroczyła 30 dni.',
    howItAffects:
      'Przerwa > 30 dni w trakcie analizowanego okresu zeruje wcześniejszy staż (zarówno w tabeli 12 miesięcy, jak i w 90-dniowym wyczekiwaniu na L4 oraz wyłącza ciągłość z poprzedniego tytułu).',
    zusRule:
      'Przerwa przypadająca wyłącznie na niedzielę lub dzień ustawowo wolny od pracy nie przerywa ciągłości (pkt 341). Przerwa ≤ 30 dni przy trwającym tym samym tytule JDG (wyłączenie na wniosek bez zawieszania firmy) pozwala wliczyć przychód sprzed przerwy, jeśli po przerwie upłynął min. 1 pełny miesiąc (pkt 357), lecz samo wyłączenie z chorobowego na wniosek przy dalszym prowadzeniu JDG nie daje prawa do zasiłku chorobowego po wyłączeniu (pkt 52). Przerwa > 30 dni (w tym zawieszenie/zamknięcie JDG > 30 dni) resetuje podstawę i okres wyczekiwania.',
    pdfRef: 'Komentarz ZUS: pkt 52, pkt 341, pkt 357, pkt 373',
  },
  gapBetweenL4AndBirth: {
    title: 'Przerwa między L4 w ciąży a dniem porodu',
    whatToEnter:
      'Wybierz, czy między ostatnim dniem zwolnienia L4 a porodem wystąpi przerwa krótsza niż pełny miesiąc kalendarzowy, co najmniej 1 pełny miesiąc kalendarzowy, czy też przerwa w samym dobrowolnym ubezpieczeniu chorobowym. Uwaga: „miesiąc kalendarzowy” to nie „30 dni” — przykład: koniec L4 15 marca i poród 20 kwietnia to 35 dni przerwy, ale bez pełnego miesiąca kalendarzowego pomiędzy nimi, więc ZUS nie przelicza podstawy na nowo (o ile trwało nieprzerwane chorobowe).',
    howItAffects:
      'Decyduje, czy zasiłek macierzyński przejmie dokładnie tę samą podstawę co L4 w ciąży, czy kalkulator przeliczy podstawę macierzyńskiego od nowa z 12 miesięcy przed porodem.',
    zusRule:
      'Przy przerwie między zasiłkami krótszej niż pełny miesiąc kalendarzowy ZUS nie przelicza podstawy na nowo (pkt 368 — dopiero pełny miesiąc kalendarzowy przerwy, np. cały kwiecień od 1. do 30. dnia, wywołuje przeliczenie), CHYBA ŻE wystąpiła przerwa w dobrowolnym ubezpieczeniu chorobowym inna niż niedziela lub święto (pkt 373) — wtedy podstawę ustala się od nowa.',
    pdfRef: 'Komentarz ZUS: pkt 368, pkt 373',
  },
  zusDebt: {
    title: 'Zadłużenie w ZUS powyżej 1% płacy minimalnej',
    whatToEnter:
      'Sprawdź saldo konta płatnika na PUE ZUS („Rozliczenia z ZUS”). Od 2022 r. samo spóźnienie w opłaceniu składki nie wyłącza już automatycznie z dobrowolnego ubezpieczenia chorobowego — zaznacz to pole wyłącznie wtedy, gdy na dzień powstania prawa do zasiłku masz zaległość w składkach społecznych wyższą niż 1% minimalnego wynagrodzenia i nie masz układu ratalnego ani odroczenia.',
    howItAffects:
      'Dodaje w raporcie ostrzeżenie blokujące wypłatę świadczenia do momentu uregulowania zaległości (pokazuje przy tym wyliczoną kwotę, którą ZUS wypłaci po spłacie w ciągu 6 miesięcy).',
    zusRule:
      'Od 1 stycznia 2022 r. nieterminowa wpłata składki nie powoduje już automatycznego ustania dobrowolnego chorobowego, lecz zadłużenie w składkach na ubezpieczenia społeczne przekraczające 1% płacy minimalnej w dniu powstania prawa wstrzymuje wypłatę zasiłku do czasu spłaty całości długu. Spłata w ciągu 6 miesięcy od powstania prawa przywraca wypłatę za cały okres (ZUS wypłaca zasiłek w terminie do 60 dni od dnia spłaty całości zadłużenia — pkt 30); po 6 miesiącach prawo się przedawnia.',
    pdfRef: 'Komentarz ZUS: pkt 25–30',
  },
  rulePkt355: {
    title: 'Zasada pkt 355 (deklaracja ≥ 60% przez cały okres JDG)',
    whatToEnter:
      'Dotyczy wyłącznie kodów 05 70 (Preferencyjny ZUS) i 05 90 (Mały ZUS Plus). Zaznacz na podstawie archiwalnych deklaracji ZUS DRA tylko wtedy, gdy przez CAŁY okres prowadzenia działalności — także przed przystąpieniem do chorobowego — deklarowałaś składki od co najmniej 60% prognozowanego wynagrodzenia.',
    howItAffects:
      'Podnosi w tabeli 12 miesięcy pole „Najniższa podstawa” z 30% płacy minimalnej (lub podstawy 05 90) aż do 60% prognozowanego przeciętnego wynagrodzenia, co istotnie zwiększa podstawę przy stażu krótszym niż 12 miesięcy.',
    zusRule:
      'Jeśli osoba na 05 70 lub 05 90 przez cały okres prowadzenia działalności zadeklarowała podstawę wymiaru nie niższą niż 60% prognozowanego wynagrodzenia, ZUS we wzorze z pkt 352 przyjmuje jako najniższą podstawę 60% prognozowanego wynagrodzenia (a nie 30% minimalnego wynagrodzenia).',
    pdfRef: 'Komentarz ZUS: pkt 355 (str. 129–130)',
  },
  leaveBasisType: {
    title: 'Podstawa prawa do zasiłku macierzyńskiego',
    whatToEnter:
      'Zostaw „Urodzenie dziecka” przy standardowym porodzie. Jeśli przyjmujesz dziecko na wychowanie (przysposobienie lub rodzina zastępcza), wybierz właściwy wariant — w tym skrócony (min. 9 + 38 tyg.), gdy dziecko zbliża się do granicy wieku 7, 10 lub 14 lat.',
    howItAffects:
      'Dostosowuje liczbę tygodni urlopu macierzyńskiego i rodzicielskiego w harmonogramie oraz listę wymaganych dokumentów do ZUS.',
    zusRule:
      'Zasiłek za okres urlopu na warunkach urlopu macierzyńskiego przysługuje w wymiarze analogicznym do porodu, lecz nie dłużej niż do ustawowej granicy wieku dziecka — przy czym nie krócej niż 9 tygodni (63 dni), a rodzicielski wynosi wówczas 38 tygodni (lub 62 tygodnie z zaświadczeniem „Za życiem”).',
    pdfRef: 'Komentarz ZUS: pkt 108, pkt 122–133',
  },
  weeksBeforeBirth: {
    title: 'Urlop macierzyński przed przewidywaną datą porodu (0–6 tyg.)',
    whatToEnter:
      'Wpisz liczbę pełnych tygodni (0–6), które chcesz wykorzystać przed przewidywaną datą porodu (wymagane zaświadczenie lekarskie o przewidywanej dacie porodu). Zostaw 0, jeśli zasiłek macierzyński zaczynasz w dniu porodu.',
    howItAffects:
      'Przesuwa start wypłaty macierzyńskiego wcześniej niż data porodu (skracając ewentualne L4 przed porodem) i uwzględnia rozliczenie różnicy 100% → 81,5% w wariancie długiego wniosku.',
    zusRule:
      'Przed przewidywaną datą porodu można wykorzystać maks. 6 tygodni macierzyńskiego. W wariancie 81,5% okres przed porodem ZUS wypłaca wstępnie w stawce 100%, a po złożeniu wniosku o 81,5% w ciągu 21 dni po porodzie rozlicza nadpłatę z bieżącej wypłaty zasiłku.',
    pdfRef: 'Komentarz ZUS: pkt 108, pkt 172, pkt 210 ppkt 1',
  },
  specialLeaves: {
    title: 'Szczególne uprawnienia: „Za życiem”, rezygnacja, ojcowski',
    whatToEnter:
      'Zaznacz wyłącznie te opcje, które dotyczą Twojej sytuacji: zaświadczenie lekarskie z ustawy „Za życiem”, symulację rezygnacji z całego rodzicielskiego na wariancie 81,5% lub dodatkowy 2-tygodniowy zasiłek za okres urlopu ojcowskiego.',
    howItAffects:
      'Wydłuża urlop rodzicielski o 24 tygodnie („Za życiem”), przelicza jednorazowe wyrównanie ze stawki 81,5% do 100% (przy rezygnacji) albo dopisuje osobne 14 dni wypłaty w 100% dla urlopu ojcowskiego.',
    zusRule:
      '„Za życiem” podnosi wymiar rodzicielskiego o 24 tyg. (do 65 / 67 tyg. lub 62 tyg. — pkt 130, 133, art. 183 § 4³ KP). Rezygnacja z całego rodzicielskiego na 81,5% (0 dni wykorzystanych w 1. roku) daje wyrównanie macierzyńskiego do 100% z weryfikacją podwyższenia do 1 000 zł (pkt 174–178, 200–203). Ojcowski to 14 dni w 100% bez podwyższenia do 1 000 zł — wniosek najpóźniej przed dniem rozpoczęcia (pkt 161–164, 186). Urodzenie kolejnego dziecka w trakcie urlopu rodzicielskiego uruchamia nowy zasiłek macierzyński od dnia porodu (pkt 154–156).',
    pdfRef: 'Komentarz ZUS: pkt 130, 133 (art. 183 § 4³ KP), 154–156, 161–164, 167–168, 174–178, 186, 200–203',
  },
  pitAndTopUp: {
    title: 'Zaliczka PIT (JDG) i podwyższenie do 1 000 zł',
    whatToEnter:
      'Wybierz stawkę zaliczki na podatek dochodowy PIT: standardowo 12% (I próg podatkowy), 32% (II próg) lub 0% (np. ulga dla rodzin 4+ albo ulga dla młodych po złożeniu oświadczenia w ZUS). Jeśli pobierasz zasiłek macierzyński także z innego tytułu, wpisz jego miesięczną kwotę netto.',
    howItAffects:
      'Określa kwotę zaliczki PIT potrącanej od zasiłku brutto oraz sprawdza, czy ZUS dopłaci nieopodatkowane wyrównanie do gwarantowanego minimum 1 000 zł netto miesięcznie.',
    zusRule:
      'Dla przedsiębiorców (JDG) ZUS potrąca zaliczkę PIT od zasiłku brutto (zaokrągloną do pełnych złotych) BEZ 1/12 kwoty zmniejszającej podatek (pkt 194). Gdy miesięczny zasiłek macierzyński netto jest niższy niż 1 000 zł (za część miesiąca limit proporcjonalny zaokrąglany do 10 gr w górę — pkt 192), ZUS z urzędu wypłaca nieopodatkowane podwyższenie. Przy zbiegu tytułów sumuje się netto ze wszystkich tytułów.',
    pdfRef: 'Komentarz ZUS: pkt 184–188, pkt 190–194, pkt 204–208',
  },
};
