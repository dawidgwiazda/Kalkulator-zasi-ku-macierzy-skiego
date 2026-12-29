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
