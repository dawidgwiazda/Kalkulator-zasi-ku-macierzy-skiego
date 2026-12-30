import React from 'react';
import { AlertTriangle, BookOpen, Calculator, Scale } from 'lucide-react';
import {
  CalculationResult,
  INSURANCE_CODE_META,
  SurveyCalculatorInput,
  formatPLN,
  getEffectiveStatutoryParams,
} from '../utils/maternityCalculator';

interface BasisFormulaDrawerProps {
  input: SurveyCalculatorInput;
  result: CalculationResult;
}

export const BasisFormulaDrawer: React.FC<BasisFormulaDrawerProps> = ({
  input,
  result,
}) => {
  const { basis, selected } = result;
  const { socialDeductionRate, minParentalBenefitNet } = getEffectiveStatutoryParams();
  const codeInfo = INSURANCE_CODE_META[input.insuranceCode];
  const isExcessFormula =
    basis.caseType === 'short_period_pkt352' ||
    basis.caseType === 'under_1_month_with_prior_pkt361' ||
    basis.caseType === 'second_month_full_incapacity_pkt360';

  const pitDescription =
    input.pitRate === 0
      ? '0% (ulga podatkowa — np. ulga dla rodzin 4+ lub ulga dla młodych)'
      : `${Math.round(input.pitRate * 100)}% (bez 1/12 kwoty zmniejszającej podatek — JDG)`;

  return (
    <div className="space-y-6">
      <section className="border border-[#E1E6EF] bg-[#F3F5F8] p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-base font-semibold text-[#1C244B]">
            {basis.caseTitle}
          </h3>
          <span className="font-mono text-xs font-medium text-[#0141E4]">
            {basis.commentaryPoints}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-[#1F242E]">
          {basis.caseExplanation}
        </p>
        <p className="mt-2 text-xs text-[#525B66]">
          Aktualny kod tytułu ubezpieczenia: <strong className="text-[#1C244B]">{codeInfo.name}</strong>
          {' · '}Potrącenie ustawowe:{' '}
          <strong className="font-mono text-[#1C244B]">
            {(socialDeductionRate * 100).toFixed(2).replace('.', ',')}%
          </strong>{' '}
          (pkt 340)
        </p>
      </section>

      <section aria-labelledby="formula-steps-heading">
        <div className="mb-3 flex items-center gap-2">
          <Calculator className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
          <h3 id="formula-steps-heading" className="font-display text-base font-semibold text-[#1C244B]">
            Krok po kroku: jak ZUS liczy podstawę wymiaru
          </h3>
        </div>

        <div className="divide-y divide-[#E1E6EF] border border-[#E1E6EF] bg-white">
          <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
            <div>
              <p className="font-medium text-[#1C244B]">Pełne miesiące z okresu 12 mies.</p>
              <p className="text-xs text-[#525B66]">
                Pełnym miesiącem dla JDG jest tylko miesiąc rozpoczęty 1. dnia (pkt 353)
                {basis.excludedHalfMonthsCount > 0
                  ? ` · wyłączono ${basis.excludedHalfMonthsCount} mies. (<1/2 mies., pkt 343)`
                  : ''}
              </p>
            </div>
            <span className="font-mono text-base font-semibold text-[#1C244B] tabular-nums">
              {basis.countedFullMonths} mies.
            </span>
          </div>

          {isExcessFormula && (
            <>
              <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                <div>
                  <p className="font-medium text-[#1C244B]">
                    1. Przeciętna najniższa podstawa po -13,71%
                  </p>
                  <p className="text-xs text-[#525B66]">
                    Podstawa ustawowa dla kodu z danego miesiąca (pkt 354–355)
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold text-[#1C244B] tabular-nums">
                  {formatPLN(basis.averageMinPartAfter1371)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                <div>
                  <p className="font-medium text-[#1C244B]">
                    2. Przeciętna nadwyżka ponad minimum po -13,71%
                  </p>
                  <p className="text-xs text-[#525B66]">
                    1/12 nadwyżki = <span className="font-mono tabular-nums">{formatPLN(basis.oneTwelfthExcess)}</span> ×{' '}
                    <span className="font-mono tabular-nums">{basis.effectiveMonthsForExcess}</span> mies. (pkt 352, 356, 361)
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold text-[#0141E4] tabular-nums">
                  +{formatPLN(basis.excessProductAdded)}
                </span>
              </div>
            </>
          )}

          <div className="flex items-center justify-between gap-4 bg-[#F3F5F8] px-4 py-3.5 text-sm">
            <div>
              <p className="font-display font-semibold text-[#1C244B]">
                Podstawa wymiaru zasiłku (100%)
              </p>
              <p className="text-xs text-[#525B66]">
                Po odliczeniu 13,71% i ewentualnym limicie 250% (pkt 340, 346)
              </p>
            </div>
            <span className="font-mono text-lg font-semibold text-[#1C244B] tabular-nums">
              {formatPLN(basis.allowanceBasis)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
            <div>
              <p className="font-medium text-[#1C244B]">Stawka dzienna brutto (100%)</p>
              <p className="text-xs text-[#525B66]">
                Podstawa wymiaru ÷ 30 dni kalendarzowych (zaokrąglenie do 1 gr)
              </p>
            </div>
            <span className="font-mono text-sm font-semibold text-[#1C244B] tabular-nums">
              {formatPLN(basis.dailyGross100)}
            </span>
          </div>
        </div>
      </section>

      <section aria-labelledby="pit-net-heading">
        <div className="mb-3 flex items-center gap-2">
          <Scale className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
          <h3 id="pit-net-heading" className="font-display text-base font-semibold text-[#1C244B]">
            Przeliczenie na kwotę netto (30 dni) — {input.activeVariant === 'flat815' ? 'Wariant 81,5%' : 'Wariant 100% + 70%'}
          </h3>
        </div>

        <div className="divide-y divide-[#E1E6EF] border border-[#E1E6EF] bg-white text-sm">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <div>
              <p className="font-medium text-[#1C244B]">
                I faza ({Math.round(selected.phase1Rate * 1000) / 10}%) — brutto za 30 dni
              </p>
              <p className="text-xs text-[#525B66]">
                Stawka dzienna: <span className="font-mono tabular-nums">{formatPLN(selected.phase1DailyGross)}</span> × 30 dni
              </p>
            </div>
            <span className="font-mono font-medium text-[#1C244B] tabular-nums">
              {formatPLN(selected.phase1MonthlyGross30)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <div>
              <p className="font-medium text-[#1C244B]">Zaliczka na podatek PIT (pkt 194)</p>
              <p className="text-xs text-[#525B66]">{pitDescription}</p>
            </div>
            <span className="font-mono font-medium text-[#1C244B] tabular-nums">
              -{formatPLN(selected.phase1MonthlyPit30, 0)}
            </span>
          </div>

          {selected.phase1MonthlyTopUp30 > 0 && (
            <div className="flex items-center justify-between gap-4 bg-[#F3E8ED]/55 px-4 py-3">
              <div>
                <p className="font-medium text-[#1C244B]">
                  Podwyższenie do {formatPLN(minParentalBenefitNet, 0)} netto (pkt 184–194, 208)
                </p>
                <p className="text-xs text-[#525B66]">
                  Od kwoty podwyższenia nie nalicza się zaliczki PIT (pkt 208).
                </p>
              </div>
              <span className="font-mono font-semibold text-[#0141E4] tabular-nums">
                +{formatPLN(selected.phase1MonthlyTopUp30)}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 bg-[#1C244B] px-4 py-3.5 text-white">
            <span className="font-display font-semibold">I faza netto (30 dni)</span>
            <span className="font-mono text-lg font-semibold tabular-nums">
              {formatPLN(selected.phase1MonthlyNet30)}
            </span>
          </div>

          {input.activeVariant === 'split100_70' && (
            <div className="flex items-center justify-between gap-4 bg-[#F3F5F8] px-4 py-3">
              <div>
                <p className="font-medium text-[#1C244B]">II faza (70%, rodzicielski) netto za 30 dni</p>
                <p className="text-xs text-[#525B66]">
                  Brutto: <span className="font-mono tabular-nums">{formatPLN(selected.phase2MonthlyGross30)}</span> · PIT: <span className="font-mono tabular-nums">-{formatPLN(selected.phase2MonthlyPit30, 0)}</span>
                  {selected.phase2MonthlyTopUp30 > 0
                    ? ` · dopłata +${formatPLN(selected.phase2MonthlyTopUp30)}`
                    : ''}
                </p>
              </div>
              <span className="font-mono text-base font-semibold text-[#1C244B] tabular-nums">
                {formatPLN(selected.phase2MonthlyNet30)}
              </span>
            </div>
          )}
        </div>
      </section>

      {basis.warnings.length > 0 && (
        <section aria-labelledby="formula-warnings-heading">
          <div className="mb-2.5 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
            <h3 id="formula-warnings-heading" className="font-display text-sm font-semibold text-[#1C244B]">
              Uwagi z Komentarza ZUS dla Twoich danych ({basis.warnings.length})
            </h3>
          </div>
          <ul className="space-y-2">
            {basis.warnings.map((warning, idx) => (
              <li
                key={idx}
                className="border border-amber-300 bg-amber-50/70 p-3 text-xs leading-relaxed text-[#1F242E]"
              >
                {warning}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section
        aria-labelledby="accountant-methodology-heading"
        className="border border-[#E1E6EF] border-l-4 border-l-[#1C244B] bg-[#F3F5F8] p-4"
      >
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
          <h3
            id="accountant-methodology-heading"
            className="font-display text-sm font-semibold text-[#1C244B]"
          >
            Nota metodologiczna dla księgowej (ZUS JDG)
          </h3>
        </div>
        <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#1F242E]">
          <li>
            <strong className="font-semibold text-[#1C244B]">Odliczenie 13,71% (pkt 340):</strong>{' '}
            każda miesięczna podstawa (ograniczona do 250% prognozowanego wynagrodzenia) jest
            pomniejszana o 13,71% i zaokrąglana do 1 gr przed wyliczeniem średniej.
          </li>
          <li>
            <strong className="font-semibold text-[#1C244B]">Stawka dzienna (÷ 30):</strong>{' '}
            podstawa wymiaru dzielona jest przez 30 dni kalendarzowych (niezależnie od liczby dni w
            miesiącu), a stawka dzienna zaokrąglana jest do 1 gr.
          </li>
          <li>
            <strong className="font-semibold text-[#1C244B]">Zaliczka PIT (pkt 194):</strong>{' '}
            liczona od kwoty zasiłku brutto z zaokrągleniem do pełnych złotych, dla JDG bez
            odliczania 1/12 kwoty zmniejszającej podatek.
          </li>
          <li>
            <strong className="font-semibold text-[#1C244B]">
              Podwyższenie do 1 000 zł netto (pkt 184–192, 208):
            </strong>{' '}
            kwota dopłaty jest nieopodatkowana (bez PIT); za niepełny miesiąc limit proporcjonalny
            zaokrąglany jest w górę do pełnych 10 groszy.
          </li>
        </ul>
      </section>
    </div>
  );
};
