# Kalkulator Zasiłku Macierzyńskiego i Chorobowego (JDG)

Specjalistyczny kalkulator PWA (100% offline, bez backendu) do wyliczania zasiłku macierzyńskiego, rodzicielskiego, ojcowskiego oraz L4 w ciąży dla osób prowadzących jednoosobową działalność gospodarczą (JDG) i osób współpracujących.

Obliczenia opierają się wyłącznie na zasadach dla JDG (druk Z-3b, wypłata przez ZUS, brak PIT-2) zgodnie z Komentarzem ZUS z sierpnia 2023 r. (Załącznik Nr 994800/0200/16/2023).

## Stack technologiczny
- React + TypeScript + Vite
- Tailwind CSS v4
- PWA (`public/manifest.json`, `public/sw.js`) — działanie offline, zapis scenariuszy lokalnie w `localStorage`
- Wydruk raportu A4 PDF przez dedykowany widok `@media print`

## Struktura projektu
- `src/utils/` — silnik obliczeń ZUS (`zusBenefitCalculations.ts`), stawki roczne (`zusAnnualRates.ts`), okno 12 mies. (`zusDatesAndWindow.ts`), walidacja (`surveyValidation.ts`), lista dokumentów (`zusDocuments.ts`), testy jednostkowe i Golden Master
- `src/components/survey/` — 3 kroki ankiety i szuflady przypadków szczególnych
- `src/components/report/` — modułowy raport A4 do wydruku / zapisu PDF (4 komponenty)
- `src/components/` — podsumowanie wyników, tabela 12 miesięcy, harmonogram, ekran PIN, nawigacja
- `src/hooks/` — obsługa fokusu okien dialogowych i instalacji PWA
- `.github/workflows/deploy.yml` — automatyczne wdrożenie na GitHub Pages (`npm`)

## Uruchomienie i testy

```bash
# Instalacja zależności
npm install

# Tryb deweloperski (port 3000)
npm run dev

# Build produkcyjny i lokalny podgląd
npm run build
npm run preview

# Kontrola typów TypeScript (tsc --noEmit)
npm run lint

# Uruchomienie wszystkich testów (jednostkowe, Golden Master, PIN, zapis scenariuszy)
npm test
```

## Roczna aktualizacja stawek ZUS (przed 1 stycznia każdego roku)
1. Otwórz `src/utils/zusAnnualRates.ts`.
2. Zaktualizuj `ZUS_LATEST_CONFIGURED_YEAR` na nowy rok.
3. Wydziel poprzedni rok jako jawny obiekt w `ZUS_ANNUAL_REFERENCE_BASES`, aby zachować historię bez zmian.
4. Zaktualizuj `FALLBACK_LATEST_YEAR_BASES` o nowe oficjalne progi (`preferential30`, `full60`, `max250`) i przypisz je pod nowy rok w `ZUS_ANNUAL_REFERENCE_BASES`.
5. Zaktualizuj test progu roku orientacyjnego w `src/utils/maternityCalculator.test.ts` i uruchom pełny zestaw testów (`npm test`).

## Prywatność i dane
- Aplikacja nie wysyła danych użytkowników na żaden serwer zewnętrzny.
- Zapisane scenariusze są przechowywane wyłącznie lokalnie w `localStorage` przeglądarki.
- Ekran blokady PIN (`src/utils/pinAuth.ts`) weryfikuje skrót SHA-256 bez przechowywania jawnego PIN-u w kodzie ani testach.

## Harmonogram aktualizacji danych i przepisów (checklista serwisowa)

### Szybka ścieżka aktualizacji przez panel w aplikacji
1. Otwórz aplikację i kliknij dyskretny przycisk **`Stawki ZUS / GUS`** w stopce strony (domyślnie działa w trybie tylko do odczytu dla wszystkich użytkowników).
2. Kliknij **`Odblokuj edycję (PIN)`** i wpisz 4-cyfrowy kod administratora weryfikowany przez `src/utils/pinAuth.ts` (stan odblokowania pozostaje wyłącznie w pamięci sesji).
3. Dodaj nowy rok ZUS, nowy kwartał GUS lub zaktualizuj parametry ustawowe, a następnie kliknij **`Sprawdź zmiany i przygotuj plik do publikacji`**, przejrzyj zestawienie różnic (`było → teraz`) i ewentualne ostrzeżenia kontrolne, po czym wygeneruj jeden gotowy plik **`zusRatesData.json`**.
4. Wgraj pobrany plik do repozytorium `dawidgwiazda/kalkulator-zasi-ku-macierzy-skiego` w folderze `src/data/` (zastępując obecny `src/data/zusRatesData.json`) i zatwierdź commit — po odświeżeniu aplikacji lokalne nadpisania wyczyszczą się automatycznie.

### Tabela aktualizacji cyklicznych i ustawowych

| Częstotliwość | Parametr / zakres danych | Plik i sekcja / stała | Skąd pobrać oficjalne dane |
| :--- | :--- | :--- | :--- |
| **Co kwartał** (ogłoszenie: II, V, VIII, XI; obowiązuje od: III, VI, IX, XII) | Limit 100% przeciętnego wynagrodzenia dla L4 po ustaniu tytułu JDG (pkt 348) | `src/data/zusRatesData.json` (`postTitleL4Caps100`) / panel `Stawki ZUS / GUS` | Komunikat Prezesa GUS w sprawie przeciętnego wynagrodzenia za poprzedni kwartał |
| **Raz w roku** (jesień / przełom roku) | Roczne podstawy ZUS: `preferential30` (30% płacy min.), `full60` (60% prognozowanego przeciętnego), `max250` (limit 250% dobrowolnego chorobowego) | `src/data/zusRatesData.json` (`annualBases`) / panel `Stawki ZUS / GUS` | Obwieszczenie ZUS / MRPiPS o prognozowanym przeciętnym wynagrodzeniu oraz rozporządzenie o płacy minimalnej *(uwaga: w latach z dwukrotną podwyżką płacy minimalnej sprawdź stawkę od I i od VII)* |
| **Raz w roku** (opcjonalnie, styczeń) | Odświeżenie dat w 3 szybkich przykładach w ankiecie | `src/utils/exampleScenarios.ts` (`EXAMPLE_SCENARIO_PRESETS`) — *bez potrzeby nie zmieniaj dat w `createDefaultSurveyInput()` (`src/utils/zusDatesAndWindow.ts`), ponieważ korzystają z nich testy jednostkowe* | Bieżący rok kalendarzowy |
| **Po zmianie ustaw** (weryfikacja raz w roku w styczniu) | Kwota świadczenia rodzicielskiego / minimum netto (`1 000 zł`), odliczenie `13,71%`, wyczekiwanie `90 dni`, termin wniosku `21 dni`, maks. L4 `270 dni`, stawki `81,5% / 70%`, urlop ojcowski `14 dni`, `9 tyg.` drugiego rodzica | `src/data/zusRatesData.json` (`statutoryParams`) / panel `Stawki ZUS / GUS` + ewentualna aktualizacja opisów w `src/utils/fieldHelpContent.ts`, `src/utils/textReportGenerator.ts`, `src/components/ResultsSummaryPanel.tsx`, `src/components/report/ReportScheduleAndDocs.tsx` | Dziennik Ustaw (nowelizacja ustawy zasiłkowej / Kodeksu pracy) oraz komunikaty ZUS |
| **Po zmianie ustaw** (weryfikacja raz w roku w styczniu) | Stawki zaliczki PIT (`0% / 12% / 32%`) | `PitRateOption` w `src/utils/maternityCalculator.ts`, `src/components/survey/LeaveTaxDrawerContent.tsx`, `src/utils/scenariosStorage.ts` | Ustawa o PIT (skala podatkowa) |
| **Po zmianie ustaw** (weryfikacja raz w roku w styczniu) | Wymiary urlopów (`20–37` tyg. macierzyńskiego, `41/43` tyg. rodzicielskiego, „Za życiem” `65/67/62` tyg.) | `src/utils/zusBenefitCalculations.ts` (`getLeaveDurations`) | Kodeks pracy i ustawa „Za życiem” |
| **Po zmianie ustaw** (weryfikacja raz w roku w styczniu) | Druki ZUS (`Z-3b`, `Z-10`, `ZAS-53`), próg zadłużenia (`1%` płacy min., 6 mies.) oraz noty prawne (urlop uzupełniający dla wcześniaków `8/15` tyg., składka zdrowotna JDG) | `src/utils/zusDocuments.ts`, `src/utils/fieldHelpContent.ts`, `src/utils/textReportGenerator.ts`, `src/components/ResultsSummaryPanel.tsx`, `src/components/report/ReportScheduleAndDocs.tsx` | Komentarz ZUS, komunikaty ZUS i ustawa o świadczeniach opieki zdrowotnej |

### Procedura po każdej aktualizacji (3 kroki)
1. Podmień plik `src/data/zusRatesData.json` w repozytorium na GitHubie (przez **Add file → Upload files** w folderze `src/data/`) albo po zmianach lokalnych uruchom kolejno: `npm test`, `npm run lint`, `npm run build` i wypchnij commit (`git push`).
2. Poczekaj ok. 1–2 minuty, aż workflow GitHub Actions automatycznie uruchomi pełny zestaw testów (w tym Golden Master), kontrolę typów TypeScript oraz budowanie produkcyjne.
3. Po zielonym statusie wdrożenia na GitHub Pages odśwież aplikację w przeglądarce — nowe wskaźniki będą aktywne dla wszystkich użytkowników, a lokalne nadpisania zsynchronizowane z serwerem usuną się automatycznie.

