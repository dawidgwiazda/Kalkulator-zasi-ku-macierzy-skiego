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
      <p className="text-xs leading-relaxed text-[#69727D]">
        Dostosuj szczególne rodzaje urlopów oraz parametry zaliczki na podatek dochodowy PIT (pkt
        108, 122–133, 161–178, 184–203).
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
          className="min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-xs text-[#1F242E] focus:border-[#0141E4] focus:outline-none"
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
            <strong>Ustawa „Za życiem”</strong> (zaświadczenie z art. 4 ust. 3) — urlop rodzicielski
            wydłużony do 65 tygodni (1 dziecko), 67 tygodni (poród mnogi) lub 62 tygodni (przyjęcie
            przed limitem wieku) (pkt 130, 133).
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
            podwyższenia 1.000 zł (pkt 174–178, 200–203).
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
            — niezależny od liczby dzieci, bez podwyższenia do 1.000 zł (pkt 161–168, 186).
          </span>
        </label>
      </section>

      {/* Podatek dochodowy PIT i równoległy tytuł */}
      <section className="space-y-4 border border-[#E1E6EF] bg-white p-4">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-[#1C244B]">
            Zaliczka PIT i podwyższenie do 1.000 zł (pkt 184, 193–195)
          </h3>
          <FieldInfoButton helpKey="pitAndTopUp" />
        </div>

        <div>
          <span className="block text-xs font-medium text-[#1C244B]">
            Stawka zaliczki na podatek dochodowy PIT (pkt 194)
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
        </div>

        <div className="space-y-2.5">
          <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={input.applyTaxReduction}
              onChange={(e) => onUpdate({ applyTaxReduction: e.target.checked })}
              className="mt-1 h-4 w-4 accent-[#0141E4]"
            />
            <span className="text-xs leading-relaxed text-[#1F242E]">
              Uwzględnij 1/12 kwoty zmniejszającej podatek (np. przy złożonym PIT-2 w ZUS — pkt
              195).
            </span>
          </label>

          {input.applyTaxReduction && (
            <div>
              <label
                htmlFor="tax-reduction-amount"
                className="block text-xs font-medium text-[#69727D]"
              >
                Miesięczna kwota zmniejszająca podatek (0–300 zł, domyślnie 300 zł)
              </label>
              <input
                id="tax-reduction-amount"
                type="number"
                inputMode="decimal"
                min={0}
                max={300}
                step="50"
                value={input.taxReductionAmount}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) =>
                  onUpdate({
                    taxReductionAmount: Math.min(300, Math.max(0, Number(e.target.value) || 0)),
                  })
                }
                className="mt-1 min-h-[44px] w-32 border border-[#E1E6EF] bg-white px-3 text-right font-mono text-base tabular-nums text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
              />
            </div>
          )}
        </div>

        <div>
          <label htmlFor="other-title-net" className="block text-xs font-medium text-[#1C244B]">
            Zasiłek macierzyński netto z innego równoległego tytułu (zł/mies., pkt 193)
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
          <p className="mt-1 text-xs text-[#69727D]">
            Wpisz 0, jeśli JDG to Twój jedyny tytuł. Przy kilku tytułach ZUS sumuje kwoty netto przy
            ustalaniu dopłaty do 1.000 zł (pkt 193, 206).
          </p>
        </div>
      </section>
    </div>
  );
};
