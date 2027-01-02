import React from 'react';
import {
  GapType,
  L4BirthGapType,
  SurveyCalculatorInput,
  sanitizeMoneyInput,
} from '../../utils/maternityCalculator';
import { FieldInfoButton } from '../FieldInfoButton';

export interface SpecialCasesDrawerContentProps {
  input: SurveyCalculatorInput;
  onUpdate: (patch: Partial<SurveyCalculatorInput>) => void;
}

export const SpecialCasesDrawerContent: React.FC<SpecialCasesDrawerContentProps> = ({
  input,
  onUpdate,
}) => {
  return (
    <div className="space-y-6 text-sm">
      <p className="text-xs leading-relaxed text-[#525B66]">
        Opcje poniżej wynikają z ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854, stan prawny
        1.01.2027 r.) oraz pomocniczo z Komentarza ZUS. Zaznacz tylko te okoliczności, które
        rzeczywiście dotyczą Twojej sytuacji.
      </p>

      {/* Ciągłość z poprzedniego tytułu lub poprzedniej JDG */}
      <section className="space-y-3 border border-[#E1E6EF] bg-[#F3F5F8] p-4">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            Poprzednie ubezpieczenie chorobowe — przerwa ≤ 30 dni (pkt 16, 356, 358, 361)
          </h3>
          <FieldInfoButton helpKey="priorTitleContinuity" />
        </div>
        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            checked={input.hasPriorTitleContinuity}
            onChange={(e) => onUpdate({ hasPriorTitleContinuity: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            Przystąpiłam do chorobowego na JDG w ciągu 30 dni od ustania poprzedniego ubezpieczenia
            chorobowego — dotyczy innego wcześniejszego tytułu oraz <strong>poprzedniej JDG po jej
            zamknięciu lub zawieszeniu na maks. 30 dni</strong> (w tym pełny luty 28/29 dni).
            Przychód sprzed przerwy nie wchodzi do średniej, ale pełne miesiące doliczają się do 90
            dni wyczekiwania i mnożnika 1/12 nadwyżek (pkt 16, 356, 361).{' '}
            <span className="text-[#525B66]">
              Uwaga przy zawieszeniu tej samej JDG (≤ 30 dni): doliczenie do 90 dni wyczekiwania
              jest bezsporne (art. 4 ust. 2 ustawy zasiłkowej), natomiast zaliczenie miesięcy sprzed
              zawieszenia do mnożnika 1/12 nadwyżek (art. 48a ust. 2 i 4 ustawy zasiłkowej) warto
              potwierdzić w oddziale ZUS — przepis literalnie dotyczy innego wcześniejszego tytułu
              (pomocniczo pkt 356 vs pkt 357 Komentarza ZUS).
            </span>
          </span>
        </label>

        {input.hasPriorTitleContinuity && (
          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prior-title-months"
                className="block text-xs font-medium text-[#1C244B]"
              >
                Pełne miesiące z poprzedniego tytułu (0–12)
              </label>
              <input
                id="prior-title-months"
                type="number"
                inputMode="numeric"
                min={0}
                max={12}
                value={input.priorTitleFullMonths}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) =>
                  onUpdate({
                    priorTitleFullMonths: Math.min(
                      12,
                      Math.max(0, Math.floor(Number(e.target.value) || 0))
                    ),
                  })
                }
                className="mt-1 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="current-month-declared"
                className="block text-xs font-medium text-[#1C244B]"
              >
                Uzupełniona podstawa za 1. miesiąc (pkt 358/361, zł)
              </label>
              <input
                id="current-month-declared"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={input.currentMonthDeclaredBase}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) =>
                  onUpdate({
                    currentMonthDeclaredBase: sanitizeMoneyInput(e.target.value),
                  })
                }
                className="mt-1 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-right font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
              />
              <p className="mt-1 text-[11px] leading-relaxed text-[#525B66]">
                Wypełnij tylko wtedy, gdy L4 lub poród przypada przed upływem 1. pełnego miesiąca
                JDG.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Przerwy w dobrowolnym ubezpieczeniu chorobowym */}
      <section className="space-y-3 border border-[#E1E6EF] bg-white p-4">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            Przerwa w dobrowolnym ubezpieczeniu chorobowym (pkt 341, 357)
          </h3>
          <FieldInfoButton helpKey="gapType" />
        </div>
        <select
          id="gap-type-select"
          aria-label="Rodzaj przerwy w ubezpieczeniu chorobowym"
          value={input.gapType}
          onChange={(e) => onUpdate({ gapType: e.target.value as GapType })}
          className="min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-base text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-xs"
        >
          <option value="none">Brak przerwy w ubezpieczeniu chorobowym</option>
          <option value="holiday_or_sunday_only">
            Przerwa wyłącznie w niedzielę lub dzień ustawowo wolny (pkt 341 — ciągłość zachowana)
          </option>
          <option value="within_30_same_title">
            Przerwa ≤ 30 dni (wyłączenie na wniosek przy trwającej JDG — pkt 357)
          </option>
          <option value="over_30_or_title_ended">
            Przerwa &gt; 30 dni w analizowanym okresie (w tym zawieszenie lub zamknięcie JDG z przerwą &gt; 30 dni — okres liczy się od nowa)
          </option>
        </select>
        <p className="text-xs leading-relaxed text-[#525B66]">
          <strong>Zawieszenie JDG na maks. 30 dni</strong> (w tym pełny luty 28/29 dni) lub{' '}
          <strong>zamknięcie i ponowne otwarcie JDG w ciągu 0–30 dni:</strong> w Kroku 1 wpisz datę
          wznowienia / nowej JDG, tutaj zostaw <em>„Brak przerwy”</em>, a pełne miesiące sprzed
          przerwy wpisz w sekcji <em>„Poprzednie ubezpieczenie chorobowe — przerwa ≤ 30 dni”</em>{' '}
          powyżej.
        </p>
      </section>

      {/* Przerwa między L4 w ciąży a porodem */}
      <section className="space-y-3 border border-[#E1E6EF] bg-white p-4">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            Przerwa między L4 w ciąży a dniem porodu (pkt 368 vs pkt 373)
          </h3>
          <FieldInfoButton helpKey="gapBetweenL4AndBirth" />
        </div>
        <select
          aria-label="Przerwa między L4 a porodem"
          value={input.gapBetweenL4AndBirth}
          onChange={(e) => onUpdate({ gapBetweenL4AndBirth: e.target.value as L4BirthGapType })}
          className="min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-base text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-xs"
        >
          <option value="none_or_under_month">
            Brak przerwy lub przerwa krótsza niż miesiąc kalendarzowy (ta sama podstawa — pkt 368)
          </option>
          <option value="sickness_gap_pkt373">
            Przerwa w dobrowolnym chorobowym między L4 a porodem (nowa podstawa — pkt 373)
          </option>
          <option value="month_or_more">
            Przerwa równa co najmniej pełnemu miesiącowi kalendarzowemu (nowa podstawa — pkt 368)
          </option>
        </select>
        <p className="text-xs leading-relaxed text-[#525B66]">
          <strong>Pełny miesiąc kalendarzowy ≠ 30 dni:</strong> np. koniec L4 15 marca i poród 20
          kwietnia to 35 dni przerwy, ale bez pełnego miesiąca kalendarzowego pomiędzy nimi —
          podstawa <strong>nie jest przeliczana na nowo</strong> (o ile nie było przerwy w
          chorobowym). Przeliczenie następuje dopiero przy przerwie obejmującej cały miesiąc
          kalendarzowy (np. cały kwiecień) albo przy przerwie w dobrowolnym chorobowym (pkt 373).
        </p>
      </section>

      {/* Zadłużenie, pkt 355, wyjątki wyczekiwania i ustanie tytułu */}
      <section className="space-y-2.5 border border-[#E1E6EF] bg-white p-4">
        <h3 className="font-display text-sm font-semibold text-[#1C244B]">
          Zadłużenie ZUS, wyjątki wyczekiwania i pkt 355
        </h3>

        <div className="flex items-start justify-between gap-2 py-1">
          <label className="flex min-h-[44px] flex-1 cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={input.hasZusDebtOver1Percent}
              onChange={(e) => onUpdate({ hasZusDebtOver1Percent: e.target.checked })}
              className="mt-1 h-4 w-4 accent-[#0141E4]"
            />
            <span className="text-xs leading-relaxed text-[#1F242E]">
              <strong>
                Zadłużenie składek ZUS &gt; 1% minimalnego wynagrodzenia (48,06 zł w 2026 r. /
                49,50 zł w 2027 r.)
              </strong>{' '}
              w dniu powstania prawa (bez układu ratalnego / odroczenia) — brak prawa do zasiłku do
              czasu spłaty; przedawnienie po 6 mies. (art. 2a ustawy zasiłkowej; rozp. Dz.U. 2025
              poz. 1242 i Dz.U. 2026 poz. 1213). Od 2022 r. samo spóźnienie w opłaceniu składki nie
              wyłącza już automatycznie z dobrowolnego chorobowego — decyduje wyłącznie saldo
              zadłużenia &gt; 1%.
            </span>
          </label>
          <div className="pt-0.5">
            <FieldInfoButton helpKey="zusDebt" />
          </div>
        </div>

        <div className="flex items-start justify-between gap-2 py-1">
          <label className="flex min-h-[44px] flex-1 cursor-pointer items-start gap-2.5">
            <input
              id="declared-at-least-60-always"
              type="checkbox"
              checked={input.declaredAtLeast60Always}
              onChange={(e) => onUpdate({ declaredAtLeast60Always: e.target.checked })}
              className="mt-1 h-4 w-4 accent-[#0141E4]"
            />
            <span className="text-xs leading-relaxed text-[#1F242E]">
              <strong>Zasada pkt 355 (dla 05 70 / 05 90):</strong> przez cały okres JDG (także przed
              chorobowym) deklarowałam składki społeczne od co najmniej 60% prognozowanego
              wynagrodzenia — wtedy najniższą podstawą we wzorze jest 60%, a nie 30%.
            </span>
          </label>
          <div className="pt-0.5">
            <FieldInfoButton helpKey="rulePkt355" />
          </div>
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1">
          <input
            id="second-month-full-incapacity-pkt360"
            type="checkbox"
            checked={Boolean(input.secondMonthFullIncapacityPkt360)}
            onChange={(e) => onUpdate({ secondMonthFullIncapacityPkt360: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            <strong>Zasada pkt 360 (cały 2. miesiąc po 1. niepełnym — tylko przy ciągłości ≤ 30 dni):</strong>{' '}
            niezdolność powstała w 2. miesiącu kalendarzowym i trwa nieprzerwanie cały miesiąc, a 1.
            miesiąc ubezpieczenia był niepełny — przy ciągłości ≤ 30 dni z poprzedniego tytułu
            podstawę ustala się z 1. miesiąca według wzoru z pkt 361 (bez ciągłości obowiązuje pkt
            365 — najniższa podstawa dla kodu po −13,71%).
          </span>
        </label>

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1">
          <input
            type="checkbox"
            checked={input.isRecentGraduate}
            onChange={(e) => onUpdate({ isRecentGraduate: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            Absolwentka szkoły, uczelni lub szkoły doktorskiej przystępująca w ciągu 90 dni od
            ukończenia — L4 bez 90-dniowego okresu wyczekiwania (pkt 22–23).
          </span>
        </label>

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1">
          <input
            type="checkbox"
            checked={input.isWorkCommuteAccident}
            onChange={(e) => onUpdate({ isWorkCommuteAccident: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            Niezdolność wskutek wypadku w drodze do/z miejsca prowadzenia działalności (ustawowo:
            wypadek w drodze do pracy lub z pracy) — L4 od 1. dnia bez wyczekiwania (pkt 24).
          </span>
        </label>

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1">
          <input
            type="checkbox"
            checked={input.l4TitleEndedBeforeEvent}
            onChange={(e) => onUpdate({ l4TitleEndedBeforeEvent: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            Wypłata zasiłku za okres po ustaniu tytułu JDG (np. zamknięcie lub zawieszenie firmy) —
            dla L4 limit podstawy 100% przeciętnego wynagrodzenia (art. 46 ustawy zasiłkowej); na
            JDG prawo do macierzyńskiego musi powstać w trakcie ubezpieczenia, a jego kontynuacja
            po ustaniu JDG nie ma limitu 100%. Wymagane oświadczenie Z-10.
          </span>
        </label>
      </section>
    </div>
  );
};
