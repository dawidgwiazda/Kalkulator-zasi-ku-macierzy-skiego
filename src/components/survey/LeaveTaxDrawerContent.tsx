import React from 'react';
import {
  LeaveBasisType,
  PitRateOption,
  SurveyCalculatorInput,
  sanitizeMoneyInput,
} from '../../utils/maternityCalculator';
import { FieldInfoButton } from '../FieldInfoButton';

export interface LeaveTaxDrawerContentProps {
  input: SurveyCalculatorInput;
  onUpdate: (patch: Partial<SurveyCalculatorInput>) => void;
}

export const LeaveTaxDrawerContent: React.FC<LeaveTaxDrawerContentProps> = ({
  input,
  onUpdate,
}) => {
  return (
    <div className="space-y-6 text-sm">
      <p className="text-xs leading-relaxed text-[#525B66]">
        Dostosuj szczególne rodzaje urlopów oraz parametry zaliczki na podatek dochodowy PIT (stan
        prawny 1.01.2027 r.: Kodeks pracy, ustawa zasiłkowa t.j. Dz.U. 2026 poz. 854 oraz ustawa o
        PIT).
      </p>

      {/* Tytuł do urlopu */}
      <section className="space-y-3 border border-[#E1E6EF] bg-[#F3F5F8] p-4">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            Podstawa prawa do zasiłku macierzyńskiego
          </h3>
          <FieldInfoButton helpKey="leaveBasisType" />
        </div>
        <select
          aria-label="Podstawa prawa do urlopu"
          value={input.leaveBasisType}
          onChange={(e) => onUpdate({ leaveBasisType: e.target.value as LeaveBasisType })}
          className="min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-base text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-xs"
        >
          <option value="birth">Urodzenie dziecka (pkt 108, 129)</option>
          <option value="adoption_foster">
            Przyjęcie dziecka na wychowanie / przysposobienie — pełny wymiar (pkt 122, 131)
          </option>
          <option value="adoption_foster_age_limited">
            Przyjęcie dziecka tuż przed limitem wieku 7/10/14 lat — minimum 9 tyg. + 38 tyg. (pkt
            126, 132)
          </option>
        </select>

        {input.leaveBasisType === 'birth' && (
          <div>
            <div className="flex items-center gap-2">
              <label
                htmlFor="weeks-before-birth"
                className="text-xs font-medium text-[#1C244B]"
              >
                Tygodnie urlopu macierzyńskiego przed przewidywanym porodem (0–6 tyg., pkt 108, 172)
              </label>
              <FieldInfoButton helpKey="weeksBeforeBirth" />
            </div>
            <input
              id="weeks-before-birth"
              type="number"
              inputMode="numeric"
              min={0}
              max={6}
              value={input.maternityWeeksBeforeBirth}
              onWheel={(e) => e.currentTarget.blur()}
              onChange={(e) =>
                onUpdate({
                  maternityWeeksBeforeBirth: Math.min(
                    6,
                    Math.max(0, Math.floor(Number(e.target.value) || 0))
                  ),
                })
              }
              className="mt-1 min-h-[44px] w-28 border border-[#E1E6EF] bg-white px-3 font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
            />
          </div>
        )}
      </section>

      {/* Opcje urlopowe szczególne */}
      <section className="space-y-2.5 border border-[#E1E6EF] bg-white p-4">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            Szczególne uprawnienia urlopowe
          </h3>
          <FieldInfoButton helpKey="specialLeaves" />
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1">
          <input
            type="checkbox"
            checked={input.zaZyciem}
            onChange={(e) => onUpdate({ zaZyciem: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            <strong>Ustawa „Za życiem”</strong> (zaświadczenie z art. 4 ust. 3 ustawy „Za życiem”,
            t.j. Dz.U. 2024 poz. 1829) — wyższy wymiar urlopu rodzicielskiego: 65 tygodni (1
            dziecko), 67 tygodni (poród mnogi) lub 62 tygodni (przyjęcie dziecka przed limitem
            wieku — art. 183 § 4³ pkt 3 i § 4⁵ KP).
          </span>
        </label>

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1">
          <input
            type="checkbox"
            checked={input.resignFullParental}
            onChange={(e) => onUpdate({ resignFullParental: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            <strong>Symuluj rezygnację z całego urlopu rodzicielskiego</strong> w wariancie 81,5% —
            wylicza jednorazowe wyrównanie za urlop macierzyński do 100% oraz weryfikację
            podwyższenia 1 000 zł (pkt 174–178, 200–203).
          </span>
        </label>
        {input.resignFullParental && input.activeVariant !== 'flat815' && (
          <p className="border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            Wyrównanie do 100% dotyczy wyłącznie wariantu 81,5%. Przełącz wariant na „81,5% przez
            cały okres”, aby zobaczyć kwotę dopłaty w Kroku 4.
          </p>
        )}

        <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 py-1">
          <input
            type="checkbox"
            checked={input.includePaternity2Weeks}
            onChange={(e) => onUpdate({ includePaternity2Weeks: e.target.checked })}
            className="mt-1 h-4 w-4 accent-[#0141E4]"
          />
          <span className="text-xs leading-relaxed text-[#1F242E]">
            <strong>Symuluj urlop ojcowski (2 tygodnie / 14 dni)</strong> w wysokości 100% podstawy
            — niezależny od liczby dzieci, bez podwyższenia do 1 000 zł (pkt 161–164, 167–168, 186).
          </span>
        </label>
      </section>

      {/* Podatek dochodowy PIT i równoległy tytuł */}
      <section className="space-y-4 border border-[#E1E6EF] bg-white p-4">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            Zaliczka PIT i podwyższenie do 1 000 zł (art. 31 ust. 3a–3g u.z., art. 34 ust. 3 PIT)
          </h3>
          <FieldInfoButton helpKey="pitAndTopUp" />
        </div>

        <div>
          <span className="block text-xs font-medium text-[#1C244B]">
            Stawka zaliczki na podatek dochodowy PIT (art. 34 ust. 3 u.p.d.o.f.)
          </span>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(
              [
                { value: 0.12 as PitRateOption, label: '12% (I próg)' },
                { value: 0.32 as PitRateOption, label: '32% (II próg)' },
                { value: 0 as PitRateOption, label: '0% (ulga)' },
              ] as const
            ).map((opt) => {
              const active = input.pitRate === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => onUpdate({ pitRate: opt.value })}
                  aria-pressed={active}
                  className={`min-h-[44px] border px-2 py-2 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#0141E4] bg-[#0141E4] text-white'
                      : 'border-[#E1E6EF] bg-white text-[#1C244B] hover:border-[#0141E4]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#525B66]">
            Domyślnie ZUS pobiera zaliczkę <strong>12%</strong> bez kwoty zmniejszającej podatek
            (art. 34 ust. 3 u.p.d.o.f.). Na wniosek złożony na formularzu <strong>ZPZ-1</strong>{' '}
            (art. 31b u.p.d.o.f.) ZUS może stosować kwotę zmniejszającą 1/12 (300 zł), 1/24 (150 zł)
            albo 1/36 (100 zł) miesięcznie, jeśli nie korzystasz z niej z innego tytułu. Zwolnienie{' '}
            <strong>0% PIT</strong> (art. 21 ust. 1 pkt 148, 152–154 u.p.d.o.f., limit 85 528 zł/rok)
            dotyczy wyłącznie zasiłku macierzyńskiego — dla L4 w ciąży ZUS pobiera zaliczkę 12%.
          </p>
        </div>

        <div>
          <label htmlFor="other-title-net" className="block text-xs font-medium text-[#1C244B]">
            Zasiłek macierzyński netto z innego równoległego tytułu (zł/mies., art. 31 ust. 3e u.z.)
          </label>
          <input
            id="other-title-net"
            type="number"
            inputMode="decimal"
            min={0}
            step="10"
            value={input.otherTitleMonthlyMaternityNet}
            onWheel={(e) => e.currentTarget.blur()}
            onChange={(e) =>
              onUpdate({
                otherTitleMonthlyMaternityNet: sanitizeMoneyInput(e.target.value),
              })
            }
            className="mt-1 min-h-[44px] w-44 border border-[#E1E6EF] bg-white px-3 text-right font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
          />
          <p className="mt-1 text-xs text-[#525B66]">
            Wpisz 0, jeśli JDG to Twój jedyny tytuł. Przy kilku tytułach ZUS sumuje kwoty netto przy
            ustalaniu dopłaty do 1 000 zł (art. 31 ust. 3e–3g ustawy zasiłkowej).
          </p>
        </div>
      </section>

      {/* M4.1: Zwijana sekcja informacyjna — strata dziecka lub hospitalizacja */}
      <details className="border border-[#E1E6EF] bg-[#F3F5F8]/70">
        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-xs font-medium text-[#1C244B] transition-colors hover:bg-[#F3F5F8]">
          <span>Sytuacje szczególne: strata dziecka lub hospitalizacja (informacje prawne)</span>
          <span className="text-[11px] font-normal text-[#525B66]">Rozwiń</span>
        </summary>
        <div className="space-y-3 border-t border-[#E1E6EF] bg-white p-4 text-xs leading-relaxed text-[#1F242E]">
          <div>
            <p className="font-semibold text-[#1C244B]">
              Martwe urodzenie lub zgon dziecka przed upływem 8 tygodni życia (art. 180¹ § 1 KP)
            </p>
            <p className="mt-1 text-[#525B66]">
              Zasiłek macierzyński przysługuje przez <strong>8 tygodni (56 dni)</strong> w wysokości{' '}
              <strong>100%</strong> podstawy, nie krócej jednak niż <strong>7 dni</strong> od dnia
              zgonu dziecka (z wyrównaniem do 100%, jeśli wcześniej wypłacano 81,5%). Na podstawie{' '}
              <strong>§ 13 rozp. Dz.U. 2026 poz. 1316</strong> podstawą wypłaty przy martwym
              urodzeniu może być zaświadczenie lekarza położnika-ginekologa lub położnej — bez
              konieczności ustalania płci dziecka.
            </p>
          </div>

          <div>
            <p className="font-semibold text-[#1C244B]">
              Zgon dziecka po upływie 8 tygodni życia (art. 180¹ § 2 KP)
            </p>
            <p className="mt-1 text-[#525B66]">
              Ubezpieczona zachowuje prawo do zasiłku macierzyńskiego przez okres{' '}
              <strong>7 dni</strong> od dnia zgonu dziecka.
            </p>
          </div>

          <div>
            <p className="font-semibold text-[#1C244B]">
              Hospitalizacja dziecka po upływie 8 tygodni życia (art. 181 KP)
            </p>
            <p className="mt-1 text-[#525B66]">
              Po wykorzystaniu pierwszych 8 tygodni urlopu macierzyńskiego można przerwać pobieranie
              zasiłku na czas pobytu dziecka w szpitalu i wykorzystać pozostałą część po wyjściu
              dziecka ze szpitala.
            </p>
          </div>

          <div className="border-t border-[#E1E6EF] pt-2.5 text-[#525B66]">
            <strong className="text-[#1C244B]">
              Odróżnienie od uzupełniającego urlopu macierzyńskiego (art. 180², art. 183 § 3¹ KP):
            </strong>{' '}
            uzupełniający urlop macierzyński (do 8 lub 15 tygodni, 100% podstawy) przysługuje po
            podstawowym urlopie macierzyńskim przy wcześniactwie lub hospitalizacji noworodka
            bezpośrednio po porodzie i <strong>wydłuża</strong> łączny okres zasiłku (w przeciwieństwie
            do przerwy z art. 181 KP).
          </div>
        </div>
      </details>
    </div>
  );
};
