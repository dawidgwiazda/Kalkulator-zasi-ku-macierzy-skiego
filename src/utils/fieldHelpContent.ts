export interface FieldHelpEntry {
  title: string;
  whatToEnter: string;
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
 * Opisy pomocnicze dla ikon informacyjnych (i), oparte wyłącznie na:
 * Komentarz ZUS do ustawy z 25.06.1999 r. (sierpień 2023 r., Załącznik Nr 994800/0200/16/2023).
 */
export const FIELD_HELP_CONTENT: Record<FieldHelpKey, FieldHelpEntry> = {
  jdgStartDate: {
    title: 'Data rozpoczęcia działalności gospodarczej',
    whatToEnter:
      'Wpisz dzień rozpoczęcia prowadzenia jednoosobowej działalności gospodarczej z wpisu CEIDG (lub z formularza ZUS ZUA). Jeśli działalność była wznawiana po zawieszeniu, możesz wpisać datę rozpoczęcia obecnego okresu prowadzenia firmy.',
    zusRule:
      'Data ta pozwala zweryfikować chronologię ubezpieczenia oraz określić, czy przez cały okres prowadzenia JDG deklarowałaś co najmniej 60% przeciętnego wynagrodzenia (zasada pkt 355).',
    pdfRef: 'Komentarz ZUS: pkt 3, pkt 355',
  },
  voluntarySickness: {
    title: 'Dobrowolna składka na ubezpieczenie chorobowe',
    whatToEnter:
      'Zaznacz „Tak”, jeśli opłacasz dobrowolną składkę chorobową (2,45% podstawy — widoczna w deklaracji ZUS DRA oraz w zgłoszeniu ZUS ZUA w sekcji VIII). Zaznacz „Nie”, jeśli korzystasz z Ulgi na start (kod 05 40) lub opłacasz wyłącznie składki obowiązkowe bez chorobowej.',
    zusRule:
      'Dla przedsiębiorcy (JDG) ubezpieczenie chorobowe jest dobrowolne. Bez objęcia tym ubezpieczeniem w dniu porodu lub zachorowania ZUS nie wypłaca zasiłku macierzyńskiego ani chorobowego L4.',
    pdfRef: 'Komentarz ZUS: pkt 3, pkt 10, pkt 104',
  },
  sicknessStartDate: {
    title: 'Data przystąpienia do dobrowolnego chorobowego',
    whatToEnter:
      'Wpisz dokładny dzień objęcia dobrowolnym ubezpieczeniem chorobowym z druku ZUS ZUA lub profilu PUE ZUS (zakładka „Ubezpieczenia i płatnicy”). Zwróć uwagę na dzień miesiąca — 1. dzień a 2. dzień miesiąca robi ogromną różnicę!',
    zusRule:
      'Dla JDG pełnym miesiącem kalendarzowym jest wyłącznie miesiąc rozpoczęty od 1. dnia (nawet jeśli 1. dzień to niedziela lub święto). Od tej daty liczy się 90 dni okresu wyczekiwania na L4 (macierzyński przysługuje od 1. dnia bez wyczekiwania).',
    pdfRef: 'Komentarz ZUS: pkt 13, pkt 104, pkt 353',
  },
  expectedBirthDate: {
    title: 'Przewidywany termin porodu / przyjęcia dziecka',
    whatToEnter:
      'Wpisz planowaną datę porodu z karty ciąży (lub datę przyjęcia dziecka na wychowanie przy przysposobieniu / rodzinie zastępczej).',
    zusRule:
      'Od dnia porodu biegnie kluczowy 21-dniowy termin na złożenie długiego wniosku o zasiłek w stałej wysokości 81,5% za cały okres. Data porodu wyznacza też daty urlopu macierzyńskiego, rodzicielskiego i powrotu do pracy.',
    pdfRef: 'Komentarz ZUS: pkt 108, pkt 122, pkt 169, pkt 171',
  },
  plannedL4Date: {
    title: 'Planowane przejście na L4 w ciąży (opcjonalnie)',
    whatToEnter:
      'Wpisz datę rozpoczęcia planowanego zwolnienia lekarskiego e-ZLA z kodem „B”. Jeśli planujesz pracować aż do porodu, wyczyść to pole przyciskiem „X”.',
    zusRule:
      'W ciąży zasiłek chorobowy wynosi 100% podstawy wymiaru (okres zasiłkowy do 270 dni), pod warunkiem spełnienia 90 dni nieprzerwanego chorobowego. Jeśli przerwa między L4 a porodem jest krótsza niż pełny miesiąc kalendarzowy i nie ma przerwy w chorobowym, podstawa z L4 przechodzi bez przeliczania na zasiłek macierzyński.',
    pdfRef: 'Komentarz ZUS: pkt 13, pkt 43, pkt 53, pkt 368, pkt 373',
  },
  insuranceCode: {
    title: 'Aktualny kod tytułu ubezpieczenia ZUS',
    whatToEnter:
      'Wybierz 4-cyfrowy kod z pierwszej strony deklaracji ZUS DRA lub zgłoszenia ZUS ZUA: 05 10 (Duży / Pełny ZUS), 05 70 (Preferencyjny ZUS przez 24 mies.), 05 90 (Mały ZUS Plus), 05 40 (Ulga na start — brak chorobowego) albo „Inny” (np. osoba współpracująca).',
    zusRule:
      'Kod ubezpieczenia określa ustawową najniższą podstawę wymiaru składek (30% minimalnego wynagrodzenia, indywidualna dla Małego ZUS Plus albo 60% prognozowanego wynagrodzenia). Przy okresie krótszym niż 12 pełnych miesięcy ma to kluczowy wpływ na sposób liczenia 1/12 nadwyżek.',
    pdfRef: 'Komentarz ZUS: pkt 3, pkt 346, pkt 352–355, pkt 365',
  },
  quickMonthlyBase: {
    title: 'Zadeklarowana miesięczna podstawa chorobowego (zł)',
    whatToEnter:
      'Wpisz kwotę PODSTAWY wymiaru składek na ubezpieczenie chorobowe (nie wysokość samej składki ZUS!). Znajdziesz ją na miesięcznej deklaracji ZUS DRA w bloku IV/V („Podstawa wymiaru składek na ubezpieczenie chorobowe”). Jeśli w ostatnich 12 miesiącach podstawa była różna, otwórz poniżej „Edytuj 12 miesięcy i okresy składek”.',
    zusRule:
      'ZUS przyjmuje średni przychód z 12 pełnych miesięcy kalendarzowych przed zdarzeniem, ograniczony w górę do 250% prognozowanego przeciętnego wynagrodzenia i pomniejszony o 13,71%. Przy krótszym stażu nadwyżka ponad minimum wlicza się po 1/12 za każdy pełny miesiąc.',
    pdfRef: 'Komentarz ZUS: pkt 339–340, pkt 346, pkt 352',
  },
  averageMonthlyIncome: {
    title: 'Średniomiesięczny dochód z działalności (zł)',
    whatToEnter:
      'Wpisz orientacyjny miesięczny dochód z firmy na rękę lub przed podatkiem (przychód minus koszty). Jeśli nie chcesz porównywać zasiłku z dochodem, możesz wpisać 0 zł.',
    zusRule:
      'Kwota dochodu NIE wpływa na wyliczenie zasiłku z ZUS (zasiłek zależy wyłącznie od zadeklarowanej podstawy składek społecznych). Służy jedynie do obliczenia wskaźnika, jaką część obecnego dochodu zastąpi zasiłek.',
    pdfRef: 'Informacja pomocnicza (poza podstawą ZUS)',
  },
  individualMinBase0590: {
    title: 'Indywidualna najniższa podstawa dla Małego ZUS Plus (05 90)',
    whatToEnter:
      'Wpisz najniższą podstawę składek wyliczoną dla Ciebie na dany rok w deklaracji ZUS DRA cz. II (połowa przeciętnego miesięcznego dochodu z poprzedniego roku, nie mniej niż 30% płacy minimalnej i nie więcej niż 60% prognozowanego wynagrodzenia).',
    zusRule:
      'Dla kodu 05 90 przy okresie chorobowego krótszym niż 12 pełnych miesięcy właśnie ta indywidualna podstawa jest „najniższą podstawą” we wzorze z pkt 352 — nadwyżka ponad nią jest mnożona przez 1/12 za każdy miesiąc.',
    pdfRef: 'Komentarz ZUS: pkt 354 przykład 2, pkt 355',
  },
  activeVariant: {
    title: 'Główny wariant wypłaty zasiłku (81,5% vs 100% + 70%)',
    whatToEnter:
      'Wybierz sposób wypłaty, który chcesz zobaczyć jako główny. W kroku 4 i tak pokażemy dokładne porównanie obu wariantów obok siebie z różnicą co do złotówki.',
    zusRule:
      'Złożenie jednego „długiego” wniosku w ciągu 21 dni po porodzie daje stałą stawkę 81,5% za urlop macierzyński i rodzicielski (poza 9 tyg. drugiego rodzica na 70%). Brak wniosku w terminie 21 dni oznacza stawkę 100% za macierzyński i 70% za rodzicielski.',
    pdfRef: 'Komentarz ZUS: pkt 168–172, pkt 181',
  },
  childrenCount: {
    title: 'Liczba dzieci przy jednym porodzie lub przyjęciu',
    whatToEnter:
      'Zaznacz, ile dzieci urodzi się przy jednym porodzie (lub zostanie jednocześnie przyjętych na wychowanie).',
    zusRule:
      'Od liczby dzieci zależy długość urlopu macierzyńskiego (1 dziecko: 20 tyg., 2 dzieci: 31 tyg., 3: 33 tyg., 4: 35 tyg., 5+: 37 tyg.) oraz rodzicielskiego (1 dziecko: 41 tyg., poród mnogi: 43 tyg., w tym 9 tyg. nieprzenoszalnych dla drugiego rodzica).',
    pdfRef: 'Komentarz ZUS: pkt 108, pkt 122, pkt 129, pkt 131',
  },
  secondParent9Weeks: {
    title: '9 tygodni dla drugiego rodzica (część nieprzenoszalna)',
    whatToEnter:
      'Zaznacz, jeśli chcesz doliczyć w harmonogramie orientacyjną wypłatę za 9-tygodniową część urlopu rodzicielskiego przysługującą wyłącznie drugiemu rodzicowi (przy założeniu tej samej podstawy wymiaru).',
    zusRule:
      'Każdemu z rodziców przysługuje wyłączne prawo do 9 tygodni urlopu rodzicielskiego, którego nie można przenieść na drugiego rodzica. Zasiłek za te 9 tygodni ZAWSZE wynosi 70% podstawy wymiaru — nawet przy złożeniu wniosku o 81,5%.',
    pdfRef: 'Komentarz ZUS: pkt 129, pkt 170',
  },
  contributionPeriods: {
    title: 'Okresy opłacania składek (zmiana kodu lub podstawy)',
    whatToEnter:
      'Dodaj osobny wiersz dla każdego okresu, w którym zmienił się Twój kod ZUS (np. przejście z 05 70 na 05 10) albo wysokość podstawy, a następnie kliknij „Zastosuj okresy do 12 miesięcy”.',
    zusRule:
      'Gdy w okresie 12 miesięcy zmienia się kod tytułu ubezpieczenia, ZUS dla każdego miesiąca przyjmuje najniższą podstawę właściwą dla kodu z tego konkretnego miesiąca i uśrednia je zgodnie z pkt 354.',
    pdfRef: 'Komentarz ZUS: pkt 354 (przykład 1 i przykład 2)',
  },
  monthStatus: {
    title: 'Status miesiąca w tabeli 12 miesięcy',
    whatToEnter:
      'Zostaw „Pełny kalendarzowy”, jeśli podlegałaś chorobowemu od 1. do ostatniego dnia miesiąca. Wybierz „Niepełny”, jeśli przystąpiłaś w trakcie miesiąca (np. od 2. dnia). Wybierz „Wyłączony (<1/2 mies.)”, jeśli przez ponad połowę miesiąca pobierałaś inny zasiłek (np. L4 lub opiekuńczy) i opłaciłaś proporcjonalnie niższą składkę.',
    zusRule:
      'Miesiąc niepełny (rozpoczęty po 1. dniu) jest wyłączany z podstawy (pkt 353). Miesiąc, w którym działalność wykonywano przez mniej niż połowę miesiąca wskutek pobierania zasiłku, wyłącza się z wyliczenia średniej — chyba że taka sytuacja zaszła we wszystkich miesiącach (wtedy przyjmuje się faktyczny przychód ze wszystkich, pkt 343–344).',
    pdfRef: 'Komentarz ZUS: pkt 343–344, pkt 353',
  },
  minStatutoryBase: {
    title: 'Najniższa podstawa wymiaru w danym miesiącu',
    whatToEnter:
      'Pole uzupełnia się automatycznie według wybranego kodu ZUS i roku. Zmień je ręcznie, jeśli w danym miesiącu obowiązywała Cię inna indywidualna najniższa podstawa (np. Mały ZUS Plus 05 90 w innym roku albo historyczna stawka z 2021–2023 r.).',
    zusRule:
      'Przy ubezpieczeniu krótszym niż 12 pełnych miesięcy ZUS rozdziela Twoją podstawę na część minimalną (wliczaną w całości po -13,71%) oraz nadwyżkę ponad minimum (wliczaną po 1/12 za każdy pełny miesiąc).',
    pdfRef: 'Komentarz ZUS: pkt 352, pkt 354–355',
  },
  priorTitleContinuity: {
    title: 'Ciągłość z poprzedniego tytułu ubezpieczenia (przerwa ≤ 30 dni)',
    whatToEnter:
      'Zaznacz, jeśli przed przejściem na chorobowe na JDG podlegałaś ubezpieczeniu chorobowemu z innego tytułu (np. umowa o pracę, umowa zlecenie), a przerwa między nimi nie przekroczyła 30 dni. Wpisz liczbę pełnych miesięcy kalendarzowych z poprzedniego tytułu (0–12). Jeśli zdarzenie nastąpi przed upływem 1. pełnego miesiąca na JDG, podaj też uzupełnioną podstawę za 1. miesiąc.',
    zusRule:
      'Poprzedni okres chorobowego z przerwą ≤ 30 dni dolicza się do 90 dni wyczekiwania na L4 (pkt 16) oraz zwiększa mnożnik 1/12 nadwyżek aż do 12/12 (pkt 356, 361). W 1. niepełnym miesiącu ZUS uzupełnia zadeklarowaną podstawę do pełnego miesiąca (z limitem 250%, pkt 358–361).',
    pdfRef: 'Komentarz ZUS: pkt 16, pkt 356, pkt 358–362',
  },
  gapType: {
    title: 'Przerwa w dobrowolnym ubezpieczeniu chorobowym',
    whatToEnter:
      'Wybierz „Brak przerwy”, jeśli opłacałaś chorobowe nieprzerwanie. Jeśli miałaś wyłączenie z chorobowego, wskaż rodzaj przerwy: tylko w niedzielę/święto, do 30 dni przy trwającej JDG albo dłuższą niż 30 dni / zawieszenie firmy.',
    zusRule:
      'Przerwa przypadająca wyłącznie na niedzielę lub święto nie przerywa ciągłości (pkt 341). Przerwa ≤ 30 dni przy trwającej JDG pozwala uwzględnić przychód sprzed przerwy, jeśli po przerwie upłynął min. 1 pełny miesiąc (pkt 357). Dłuższa przerwa lub zawieszenie JDG zeruje okres — liczy się tylko czas po przerwie.',
    pdfRef: 'Komentarz ZUS: pkt 341, pkt 357, pkt 373',
  },
  gapBetweenL4AndBirth: {
    title: 'Przerwa między L4 w ciąży a dniem porodu',
    whatToEnter:
      'Wybierz, czy między ostatnim dniem L4 a dniem porodu będzie przerwa w pobieraniu zasiłków lub przerwa w dobrowolnym ubezpieczeniu chorobowym.',
    zusRule:
      'Jeśli przerwa między zasiłkami jest krótsza niż pełny miesiąc kalendarzowy i nie było przerwy w chorobowym, ZUS przenosi podstawę z L4 na macierzyński (pkt 368). Przerwa ≥ 1 pełny miesiąc kalendarzowy albo jakakolwiek przerwa w chorobowym inna niż niedziela/święto (pkt 373) wymusza przeliczenie podstawy od nowa z 12 miesięcy przed porodem.',
    pdfRef: 'Komentarz ZUS: pkt 368, pkt 373',
  },
  zusDebt: {
    title: 'Zadłużenie w ZUS powyżej 1% płacy minimalnej',
    whatToEnter:
      'Zaznacz wyłącznie wtedy, gdy na dzień powstania prawa do zasiłku masz nieuregulowane zaległości w składkach społecznych przekraczające 1% minimalnego wynagrodzenia i nie masz podpisanego układu ratalnego ani odroczenia terminu płatności.',
    zusRule:
      'Zadłużenie > 1% minimalnego wynagrodzenia pozbawia prawa do wypłaty zasiłku chorobowego i macierzyńskiego do czasu spłaty całości zadłużenia. Spłata w ciągu 6 miesięcy przywraca prawo do wypłaty za cały okres; po 6 miesiącach prawo za ten okres się przedawnia.',
    pdfRef: 'Komentarz ZUS: pkt 25–30',
  },
  rulePkt355: {
    title: 'Zasada pkt 355 (deklaracja ≥ 60% przez cały okres JDG)',
    whatToEnter:
      'Dotyczy wyłącznie kodów 05 70 (Preferencyjny ZUS) i 05 90 (Mały ZUS Plus). Zaznacz, jeśli przez CAŁY okres prowadzenia działalności — również zanim przystąpiłaś do chorobowego — deklarowałaś składki od podstawy co najmniej 60% prognozowanego wynagrodzenia.',
    zusRule:
      'W takiej sytuacji ZUS przyjmuje we wzorze z pkt 352 jako najniższą podstawę kwotę 60% prognozowanego wynagrodzenia (a nie 30% minimalnego wynagrodzenia), co znacząco podwyższa podstawę zasiłku przy krótszym niż 12 mies. stażu.',
    pdfRef: 'Komentarz ZUS: pkt 355 (str. 129–130)',
  },
  leaveBasisType: {
    title: 'Podstawa prawa do zasiłku macierzyńskiego',
    whatToEnter:
      'Wybierz „Urodzenie dziecka” dla standardowego porodu. Przy przysposobieniu lub przyjęciu dziecka jako rodzina zastępcza wybierz właściwy wariant — w tym skrócony (min. 9 + 38 tyg.), gdy dziecko zbliża się do granicy wieku 7, 10 lub 14 lat.',
    zusRule:
      'Urlop na warunkach urlopu macierzyńskiego przysługuje w takim samym wymiarze jak po porodzie, lecz nie dłużej niż do ustawowej granicy wieku dziecka — przy czym nie krócej niż 9 tygodni (63 dni), a rodzicielski wynosi wówczas 38 tygodni (lub 62 tygodnie z zaświadczeniem „Za życiem”).',
    pdfRef: 'Komentarz ZUS: pkt 108, pkt 122–133',
  },
  weeksBeforeBirth: {
    title: 'Urlop macierzyński przed przewidywaną datą porodu (0–6 tyg.)',
    whatToEnter:
      'Wpisz liczbę pełnych tygodni (od 0 do 6), które chcesz wykorzystać przed przewidywaną datą porodu. Zostaw 0, jeśli urlop zaczynasz w dniu porodu.',
    zusRule:
      'Można wykorzystać maksymalnie 6 tygodni urlopu macierzyńskiego przed porodem (wymagane zaświadczenie lekarskie o przewidywanej dacie porodu). W wariancie 81,5% okres przed porodem ZUS wypłaci wstępnie w 100%, a po złożeniu długiego wniosku w ciągu 21 dni po porodzie rozliczy różnicę z bieżącej wypłaty.',
    pdfRef: 'Komentarz ZUS: pkt 108, pkt 172, pkt 210 ppkt 1',
  },
  specialLeaves: {
    title: 'Szczególne uprawnienia: „Za życiem”, rezygnacja, ojcowski',
    whatToEnter:
      'Zaznacz opcje dodatkowe, jeśli chcesz je uwzględnić: zaświadczenie z ustawy „Za życiem”, symulację rezygnacji z całego urlopu rodzicielskiego na stawce 81,5% lub dodatkowy 2-tygodniowy urlop ojcowski.',
    zusRule:
      '„Za życiem” wydłuża urlop rodzicielski o 24 tyg. (do 65 / 67 lub 62 tyg., pkt 130, 133). Rezygnacja z całego rodzicielskiego na 81,5% (0 dni w 1. roku) daje jednorazowe wyrównanie macierzyńskiego do 100% z weryfikacją dopłaty 1.000 zł (pkt 174–178, 200–203). Urlop ojcowski to 14 dni w 100%, bez podwyższenia do 1.000 zł (pkt 161–168, 186).',
    pdfRef: 'Komentarz ZUS: pkt 130, 133, 161–168, 174–178, 186, 200–203',
  },
  pitAndTopUp: {
    title: 'Zaliczka PIT, kwota zmniejszająca (PIT-2) i podwyższenie do 1.000 zł',
    whatToEnter:
      'Wybierz stawkę podatku PIT (zazwyczaj 12%, albo 0% przy uldze dla rodzin 4+ / młodych). Zaznacz 1/12 kwoty zmniejszającej (domyślnie 300 zł), jeśli składasz w ZUS oświadczenie PIT-2. Jeśli pobierasz też macierzyński z innego tytułu (np. z etatu), wpisz jego miesięczną kwotę netto.',
    zusRule:
      'ZUS potrąca zaliczkę PIT według indywidualnej stawki i oświadczenia PIT-2. Jeśli miesięczny zasiłek macierzyński netto jest niższy niż 1.000 zł (lub proporcjonalny limit za część miesiąca zaokrąglany do 10 gr w górę — pkt 192), ZUS z urzędu wypłaca nieopodatkowane podwyższenie. Przy zbiegu tytułów liczy się łączną kwotę netto ze wszystkich tytułów.',
    pdfRef: 'Komentarz ZUS: pkt 184–195, pkt 204–208',
  },
};
