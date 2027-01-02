import React from 'react';
import { AlertTriangle, Calculator, ShieldCheck } from 'lucide-react';
import {
  CalculationResult,
  INSURANCE_CODE_META,
  SurveyCalculatorInput,
  deduct1371,
  formatPLN,
  formatShortPolishDate,
  getEffectiveStatutoryParams,
  getLatestConfiguredYear,
  getPostTitleL4Cap100ForDate,
  getReferenceBasesForYear,
  getWindowMonthBounds,
} from '../utils/maternityCalculator';

interface BasisFormulaDrawerProps {
  input: SurveyCalculatorInput;
  result: CalculationResult;
}

export const BasisFormulaDrawer: React.FC<BasisFormulaDrawerProps> = ({
  input,
  result,
}) => {
  const { basis, selected, l4, milestones, resignationEqualization } = result;
  const { socialDeductionRate, minParentalBenefitNet } = getEffectiveStatutoryParams();
  const codeInfo = INSURANCE_CODE_META[input.insuranceCode];
  const isExcessFormula =
    basis.caseType === 'short_period_pkt352' ||
    basis.caseType === 'under_1_month_with_prior_pkt361' ||
    basis.caseType === 'second_month_full_incapacity_pkt360';

  const windowBounds = getWindowMonthBounds(milestones.eventReferenceDate);
  const refYear =
    Number(milestones.eventReferenceDate.slice(0, 4)) || getLatestConfiguredYear();
  const refYearBases = getReferenceBasesForYear(refYear);

  const coveredEntries = input.monthlyBases.filter((m) => m.hasSickness);
  const partialEntriesCount = coveredEntries.filter((m) => m.monthStatus === 'partial').length;
  const cappedEntries = coveredEntries.filter((m) => {
    const yr = Number(m.monthKey.slice(0, 4)) || refYear;
    return m.baseAmount > getReferenceBasesForYear(yr).max250 + 0.01;
  });
  const firstFullEntry = coveredEntries.find((m) => m.monthStatus === 'full');
  const firstFullYear = firstFullEntry
    ? Number(firstFullEntry.monthKey.slice(0, 4)) || refYear
    : refYear;
  const firstFullCapped = firstFullEntry
    ? Math.min(firstFullEntry.baseAmount, getReferenceBasesForYear(firstFullYear).max250)
    : 0;
  const firstFullAfter1371 = firstFullEntry ? deduct1371(firstFullCapped) : 0;

  const effectivePriorMonths =
    input.hasPriorTitleContinuity && input.gapType !== 'over_30_or_title_ended'
      ? Math.min(12, Math.max(0, Math.floor(input.priorTitleFullMonths || 0)))
      : 0;

  const l4RefDate =
    l4.planned && input.plannedL4Date.trim().length > 0
      ? input.plannedL4Date.trim()
      : milestones.eventReferenceDate;
  const postTitleCapInfo =
    input.l4TitleEndedBeforeEvent && l4.planned
      ? getPostTitleL4Cap100ForDate(l4RefDate)
      : null;

  const deductionPctLabel = `${(socialDeductionRate * 100).toFixed(2).replace('.', ',')}%`;
  const phase1RatePct = Math.round(selected.phase1Rate * 1000) / 10;
  const pitRatePct = Math.round(input.pitRate * 100);
  const isNoSickness = basis.caseType === 'no_sickness' || !basis.eligibleForMaternityZus;
  const isBlockedByDebt = basis.blockedByDebt;
  const hasActiveBenefit = !isNoSickness && !isBlockedByDebt && selected.phase1MonthlyNet30 > 0;
  const healthExemptHint =
    hasActiveBenefit &&
    selected.phase1MonthlyNet30 <= minParentalBenefitNet + 0.01 &&
    selected.phase1MonthlyGross30 <= minParentalBenefitNet + 0.01;

  return (
    <div className="space-y-6 text-sm">
      {/* Podsumowanie aktywnej ścieżki */}
      <section className="border border-[#E1E6EF] bg-[#F3F5F8] p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-base font-semibold text-[#1C244B]">
            {basis.caseTitle}
          </h3>
          <span className="font-mono text-xs font-medium text-[#0141E4]">
            {basis.commentaryPoints}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-[#1F242E]">{basis.caseExplanation}</p>
        <p className="mt-2 text-xs text-[#525B66]">
          Kod tytułu: <strong className="text-[#1C244B]">{codeInfo.name}</strong> · Potrącenie
          ustawowe: <strong className="font-mono text-[#1C244B]">{deductionPctLabel}</strong> ·
          Stan prawny: <strong className="text-[#1C244B]">1 stycznia 2027 r.</strong>
        </p>
      </section>

      {/* 8-krokowy ciąg obliczeń */}
      <section aria-labelledby="methodology-8-steps-heading" className="space-y-3">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
          <h3
            id="methodology-8-steps-heading"
            className="font-display text-base font-semibold text-[#1C244B]"
          >
            8-krokowa ścieżka obliczeń (na liczbach z bieżącej sprawy)
          </h3>
        </div>

        <ol className="divide-y divide-[#E1E6EF] border border-[#E1E6EF] bg-white">
          {/* Krok 1 */}
          <li className="p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-sm font-semibold text-[#1C244B]">
                1. Data odniesienia i 12-miesięczne okno podstawy
              </p>
              <span className="font-mono text-[11px] text-[#525B66]">
                art. 48 ust. 1, art. 43 ustawy zasiłkowej
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#1F242E]">
              Data powstania prawa (odniesienia):{' '}
              <strong className="font-mono text-[#1C244B] tabular-nums">
                {formatShortPolishDate(milestones.eventReferenceDate)}
              </strong>{' '}
              → okno 12 miesięcy poprzedzających:{' '}
              <strong className="font-mono text-[#1C244B] tabular-nums">
                {windowBounds.windowStart} – {windowBounds.windowEnd}
              </strong>
              .
              {l4.planned && input.gapBetweenL4AndBirth === 'none_or_under_month'
                ? ' Przerwa między L4 a porodem jest krótsza niż pełny miesiąc kalendarzowy — podstawa z L4 przechodzi bez ponownego przeliczania (art. 43).'
                : l4.planned
                  ? ' Ze względu na przerwę między L4 a porodem podstawa zasiłku macierzyńskiego ustalana jest na nowo na miesiąc porodu.'
                  : ''}
            </p>
          </li>

          {/* Krok 2 */}
          <li className="p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-sm font-semibold text-[#1C244B]">
                2. Kwalifikacja miesięcy w oknie 12 mies.
              </p>
              <span className="font-mono text-[11px] text-[#525B66]">
                art. 48, art. 48a ust. 2 i 4, art. 50; pkt 343, 353
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-2">
                <span className="block text-[11px] text-[#525B66]">Pełne od 1. dnia</span>
                <strong className="font-mono text-sm text-[#1C244B] tabular-nums">
                  {basis.countedFullMonths} mies.
                </strong>
              </div>
              <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-2">
                <span className="block text-[11px] text-[#525B66]">Niepełne (pkt 353)</span>
                <strong className="font-mono text-sm text-[#1C244B] tabular-nums">
                  {partialEntriesCount} mies.
                </strong>
              </div>
              <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-2">
                <span className="block text-[11px] text-[#525B66]">Wyłączone &lt; ½ (art. 50)</span>
                <strong className="font-mono text-sm text-[#1C244B] tabular-nums">
                  {basis.excludedHalfMonthsCount} mies.
                </strong>
              </div>
              <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-2">
                <span className="block text-[11px] text-[#525B66]">Doliczone ≤ 30 dni</span>
                <strong className="font-mono text-sm text-[#1C244B] tabular-nums">
                  {effectivePriorMonths} mies.
                </strong>
              </div>
            </div>
          </li>

          {/* Krok 3 */}
          <li className="p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-sm font-semibold text-[#1C244B]">
                3. Limit 250% i potrącenie {deductionPctLabel} osobno dla każdego miesiąca
              </p>
              <span className="font-mono text-[11px] text-[#525B66]">
                art. 20 ust. 3 u.s.u.s.; pkt 340, 346
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#1F242E]">
              Górny limit podstawy chorobowego dla {refYear} r. wynosi{' '}
              <strong className="font-mono text-[#1C244B] tabular-nums">
                {formatPLN(refYearBases.max250)}
              </strong>{' '}
              (250% prognozowanego wynagrodzenia). Przycięto do limitu:{' '}
              <strong className="font-mono text-[#1C244B] tabular-nums">
                {cappedEntries.length} mies.
              </strong>{' '}
              Od każdego miesiąca osobno odliczana jest kwota {deductionPctLabel} zaokrąglona do 1 gr.
              {firstFullEntry && (
                <>
                  {' '}
                  Przykład ({firstFullEntry.fullLabel}):{' '}
                  <span className="font-mono tabular-nums text-[#1C244B]">
                    {formatPLN(firstFullCapped)} − {deductionPctLabel} ={' '}
                    <strong>{formatPLN(firstFullAfter1371)}</strong>
                  </span>
                  .
                </>
              )}
            </p>
          </li>

          {/* Krok 4 */}
          <li className="p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-sm font-semibold text-[#1C244B]">
                4. Aktywna ścieżka podstawy wymiaru (100%)
              </p>
              <span className="font-mono text-[11px] text-[#525B66]">
                art. 48–49, art. 46 ustawy zasiłkowej
              </span>
            </div>

            <div className="mt-2 space-y-1.5 text-xs text-[#1F242E]">
              {isExcessFormula && (
                <>
                  <div className="flex items-center justify-between gap-4 border border-[#E1E6EF] bg-[#F3F5F8] px-3 py-2">
                    <span>
                      Przeciętna najniższa podstawa po −{deductionPctLabel}
                      {input.declaredAtLeast60Always ? ' (z zasadą pkt 355: 60%)' : ''}
                    </span>
                    <span className="font-mono font-semibold text-[#1C244B] tabular-nums">
                      {formatPLN(basis.averageMinPartAfter1371)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 border border-[#E1E6EF] bg-[#F3F5F8] px-3 py-2">
                    <span>
                      1/12 średniej nadwyżki ({formatPLN(basis.oneTwelfthExcess)}) ×{' '}
                      {basis.effectiveMonthsForExcess} mies.
                    </span>
                    <span className="font-mono font-semibold text-[#0141E4] tabular-nums">
                      +{formatPLN(basis.excessProductAdded)}
                    </span>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between gap-4 bg-[#1C244B] px-3.5 py-2.5 text-white">
                <span className="font-display font-semibold">Podstawa wymiaru zasiłku (100%)</span>
                <span className="font-mono text-base font-semibold tabular-nums">
                  {formatPLN(basis.allowanceBasis)}
                </span>
              </div>

              {postTitleCapInfo && (
                <div className="border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-950">
                  <strong>Limit 100% po ustaniu tytułu JDG dla L4 (art. 46):</strong>{' '}
                  <span className="font-mono font-semibold tabular-nums">
                    {formatPLN(postTitleCapInfo.amount)}
                  </span>{' '}
                  ({postTitleCapInfo.periodLabel}). Limit dotyczy wyłącznie zasiłku chorobowego L4
                  (stawka dzienna L4:{' '}
                  <span className="font-mono font-semibold tabular-nums">
                    {formatPLN(l4.dailyGross100)}
                  </span>
                  ) — kontynuacja zasiłku macierzyńskiego po ustaniu JDG nie podlega temu limitowi.
                </div>
              )}
            </div>
          </li>

          {/* Krok 5 */}
          <li className="p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-sm font-semibold text-[#1C244B]">
                5. Stawka dzienna brutto (÷ 30) i stawka dzienna wariantu
              </p>
              <span className="font-mono text-[11px] text-[#525B66]">
                art. 36 ust. 3, art. 31 ustawy zasiłkowej
              </span>
            </div>
            <div className="mt-2 space-y-1 text-xs text-[#1F242E]">
              <p>
                Stawka dzienna 100%:{' '}
                <span className="font-mono tabular-nums text-[#1C244B]">
                  {formatPLN(basis.allowanceBasis)} ÷ 30 ={' '}
                  <strong>{formatPLN(basis.dailyGross100)}</strong>
                </span>
              </p>
              <p>
                I faza ({phase1RatePct}%):{' '}
                <strong className="font-mono text-[#1C244B] tabular-nums">
                  {formatPLN(selected.phase1DailyGross)}/dzień
                </strong>{' '}
                → za 30 dni brutto:{' '}
                <strong className="font-mono text-[#1C244B] tabular-nums">
                  {formatPLN(selected.phase1MonthlyGross30)}
                </strong>
              </p>
              {input.activeVariant === 'split100_70' && (
                <p>
                  II faza (70%, rodzicielski):{' '}
                  <strong className="font-mono text-[#1C244B] tabular-nums">
                    {formatPLN(selected.phase2DailyGross)}/dzień
                  </strong>{' '}
                  → za 30 dni brutto:{' '}
                  <strong className="font-mono text-[#1C244B] tabular-nums">
                    {formatPLN(selected.phase2MonthlyGross30)}
                  </strong>
                </p>
              )}
            </div>
          </li>

          {/* Krok 6 */}
          <li className="p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-sm font-semibold text-[#1C244B]">
                6. Zaliczka na podatek PIT i formularz ZPZ-1
              </p>
              <span className="font-mono text-[11px] text-[#525B66]">
                art. 20, 27, 31b, 34 ust. 3 PIT; art. 63 § 1 OP
              </span>
            </div>
            <div className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-[#1F242E]">
              <p>
                Wybrana stawka PIT: <strong className="text-[#1C244B]">{pitRatePct}%</strong> →
                zaliczka PIT za 30 dni (I faza, zaokrąglona do pełnych złotych):{' '}
                <strong className="font-mono text-[#1C244B] tabular-nums">
                  −{formatPLN(selected.phase1MonthlyPit30, 0)}
                </strong>
                {input.activeVariant === 'split100_70' && (
                  <>
                    {' '}
                    (II faza 70%:{' '}
                    <strong className="font-mono text-[#1C244B] tabular-nums">
                      −{formatPLN(selected.phase2MonthlyPit30, 0)}
                    </strong>
                    )
                  </>
                )}
                .
              </p>
              <p className="text-[#525B66]">
                Domyślnie ZUS pobiera zaliczkę 12% bez kwoty zmniejszającej podatek. Jeśli ulga nie
                jest wykorzystywana w innym źródle dochodu, można złożyć do ZUS oświadczenie{' '}
                <strong className="text-[#1C244B]">ZPZ-1</strong> (art. 31b ustawy o PIT):
                pomniejszenie zaliczki o <span className="font-mono">1/12 = 300 zł</span>,{' '}
                <span className="font-mono">1/24 = 150 zł</span> albo{' '}
                <span className="font-mono">1/36 = 100 zł</span> miesięcznie.
              </p>
              {input.pitRate === 0 && (
                <p className="border border-amber-300 bg-amber-50 p-2.5 text-amber-950">
                  <strong>Ulga PIT 0% (limit 85 528 zł rocznie):</strong> obejmuje wyłącznie zasiłek
                  macierzyński (art. 21 ust. 1 pkt 148, 152, 153, 154 ustawy o PIT). Zasiłek
                  chorobowy L4 nie korzysta z tych zwolnień — dla L4 kalkulator nalicza zaliczkę 12%
                  {l4.planned && l4.eligible
                    ? ` (za 30 dni L4: −${formatPLN(l4.monthlyPit30, 0)} PIT).`
                    : '.'}
                </p>
              )}
            </div>
          </li>

          {/* Krok 7 */}
          <li className="p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-sm font-semibold text-[#1C244B]">
                7. Podwyższenie do {formatPLN(minParentalBenefitNet, 0)} netto, 2. rodzic i rezygnacja
              </p>
              <span className="font-mono text-[11px] text-[#525B66]">
                art. 31 ust. 3a–3f i 4 zasiłkowej; art. 17c u.ś.r.
              </span>
            </div>
            <div className="mt-2 space-y-2 text-xs leading-relaxed text-[#1F242E]">
              <div className="flex items-center justify-between gap-4 border border-[#E1E6EF] bg-[#F3F5F8] px-3 py-2">
                <span>
                  I faza netto (30 dni)
                  {isBlockedByDebt
                    ? ' — wypłata wstrzymana (zadłużenie ZUS > 1% — po spłacie w ciągu 6 mies. ZUS zweryfikuje dopłatę do 1 000 zł)'
                    : isNoSickness
                      ? ' — brak prawa do zasiłku z JDG (podwyższenie do 1 000 zł nie dotyczy)'
                      : selected.phase1MonthlyTopUp30 > 0
                        ? ` — w tym dopłata +${formatPLN(selected.phase1MonthlyTopUp30)} (bez PIT)`
                        : ' — bez dopłaty (netto ≥ 1 000 zł)'}
                </span>
                <strong className="font-mono text-sm text-[#0141E4] tabular-nums">
                  {formatPLN(selected.phase1MonthlyNet30)}
                </strong>
              </div>
              {input.activeVariant === 'split100_70' && (
                <div className="flex items-center justify-between gap-4 border border-[#E1E6EF] bg-[#F3F5F8] px-3 py-2">
                  <span>
                    II faza (70%) netto (30 dni)
                    {selected.phase2MonthlyTopUp30 > 0
                      ? ` — w tym dopłata +${formatPLN(selected.phase2MonthlyTopUp30)} (bez PIT)`
                      : ''}
                  </span>
                  <strong className="font-mono text-sm text-[#1C244B] tabular-nums">
                    {formatPLN(selected.phase2MonthlyNet30)}
                  </strong>
                </div>
              )}
              <p className="text-[#525B66]">
                Za niepełny miesiąc limit {formatPLN(minParentalBenefitNet, 0)} dzielony jest przez
                liczbę dni miesiąca, mnożony przez dni zasiłku i zaokrąglany w górę do 10 gr (bez
                PIT, pkt 208). Dla 9 tyg. drugiego rodzica podwyższenie do 1 000 zł netto liczone
                jest niezależnie od zasiłków matki (art. 31 ust. 3f, pkt 190).
              </p>
              {resignationEqualization.enabled && (
                <div className="border border-[#0141E4]/30 bg-[#EEF3FF] p-3 text-xs text-[#1C244B]">
                  <p className="font-semibold">
                    Aktywna symulacja rezygnacji z urlopu rodzicielskiego (art. 31 ust. 4):
                  </p>
                  <p className="mt-1 font-mono text-[11px] tabular-nums">
                    Wyrównanie brutto ({resignationEqualization.maternityDays} dni):{' '}
                    {formatPLN(resignationEqualization.maternityGross100)} −{' '}
                    {formatPLN(resignationEqualization.maternityGross815)} ={' '}
                    {formatPLN(resignationEqualization.grossDifference)} · PIT: −
                    {formatPLN(resignationEqualization.estimatedPitOnDifference, 0)}
                    {resignationEqualization.topUpReconciliationDeduction > 0
                      ? ` · potrącenie nadpłaty dopłaty: −${formatPLN(
                          resignationEqualization.topUpReconciliationDeduction
                        )}`
                      : ''}{' '}
                    → dopłata netto:{' '}
                    <strong>{formatPLN(resignationEqualization.netDifferenceAfterTopUp)}</strong>
                  </p>
                  <p className="mt-1 font-mono text-[11px] tabular-nums">
                    Łącznie netto po rezygnacji:{' '}
                    <strong>
                      {formatPLN(resignationEqualization.effectiveTotalNetAfterResignation)}
                    </strong>{' '}
                    · utracony rodzicielski netto:{' '}
                    <strong>{formatPLN(resignationEqualization.forfeitedParentalNet)}</strong> ·
                    bilans względem pełnego urlopu:{' '}
                    <strong>{formatPLN(resignationEqualization.netBalanceVsFullLeave)}</strong>
                  </p>
                </div>
              )}
            </div>
          </li>

          {/* Krok 8 */}
          <li className="p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-sm font-semibold text-[#1C244B]">
                8. Weryfikacja składek ZUS i kodów zdrowotnych 05 80 / 05 81
              </p>
              <span className="font-mono text-[11px] text-[#525B66]">
                art. 9 ust. 1c, art. 16 ust. 8 u.s.u.s.; art. 82 ust. 9a zdrowotnej
              </span>
            </div>
            <div className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-[#1F242E]">
              {input.insuranceCode === '0540' ? (
                <p className="border border-amber-300 bg-amber-50 p-2.5 text-amber-950">
                  <strong>Ulga na start (kod 05 40, art. 18 ust. 1 Prawa przedsiębiorców):</strong>{' '}
                  wyklucza podleganie ubezpieczeniom społecznym oraz dobrowolnemu chorobowemu i
                  oznacza brak prawa do zasiłku macierzyńskiego z JDG (0,00 zł). Opłacana jest
                  standardowa składka zdrowotna z kodem{' '}
                  <strong className="font-mono">05 40</strong> — zwolnienie ze składki zdrowotnej z
                  art. 82 ust. 9a ustawy zdrowotnej oraz kody{' '}
                  <strong className="font-mono">05 80 / 05 81</strong> nie mają zastosowania.
                </p>
              ) : isNoSickness ? (
                <p className="border border-amber-300 bg-amber-50 p-2.5 text-amber-950">
                  <strong>Brak aktywnego dobrowolnego ubezpieczenia chorobowego:</strong> oznacza
                  brak prawa do zasiłku macierzyńskiego (0,00 zł), brak finansowania składek
                  społecznych z budżetu państwa oraz brak zwolnienia ze składki zdrowotnej z art. 82
                  ust. 9a ustawy zdrowotnej — kodów{' '}
                  <strong className="font-mono">05 80 / 05 81</strong> nie stosuje się.
                </p>
              ) : isBlockedByDebt ? (
                <p className="border border-amber-300 bg-amber-50 p-2.5 text-amber-950">
                  <strong>Zadłużenie ZUS &gt; 1% płacy minimalnej (art. 2a):</strong> wypłata
                  zasiłku macierzyńskiego jest wstrzymana do czasu spłaty całości zaległości w ciągu
                  6 miesięcy. Do momentu uregulowania długu i podjęcia wypłaty brak bieżącego prawa
                  do zwolnienia ze składki zdrowotnej z art. 82 ust. 9a ustawy zdrowotnej oraz kodów{' '}
                  <strong className="font-mono">05 80 / 05 81</strong>.
                </p>
              ) : (
                <>
                  <p>
                    W okresie pobierania zasiłku macierzyńskiego obowiązkowe składki emerytalna i
                    rentowe finansuje budżet państwa (z JDG nie opłaca się składek społecznych; kody
                    zgłoszeniowe wyłącznie do ubezpieczenia zdrowotnego wg Załącznika nr 24{' '}
                    <span className="font-mono">Dz.U. 2026 poz. 518</span>:{' '}
                    <strong className="font-mono text-[#1C244B]">05 80</strong> dla przedsiębiorcy
                    oraz <strong className="font-mono text-[#1C244B]">05 81</strong> dla osoby
                    współpracującej).
                  </p>
                  <p className="text-[#525B66]">
                    <strong className="text-[#1C244B]">Zwolnienie ze składki zdrowotnej:</strong>{' '}
                    przysługuje na podstawie art. 82 ust. 9a ustawy zdrowotnej, gdy miesięczny
                    zasiłek macierzyński nie przekracza kwoty świadczenia rodzicielskiego (1 000 zł).
                    {healthExemptHint
                      ? ' W bieżącej symulacji zasiłek mieści się w progu 1 000 zł — zweryfikuj uprawnienie do zwolnienia ze składki zdrowotnej z JDG.'
                      : ' W bieżącej symulacji zasiłek przekracza 1 000 zł/mies. — składka zdrowotna z JDG pozostaje należna.'}
                  </p>
                </>
              )}
            </div>
          </li>
        </ol>
      </section>

      {basis.warnings.length > 0 && (
        <section aria-labelledby="formula-warnings-heading">
          <div className="mb-2.5 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
            <h3
              id="formula-warnings-heading"
              className="font-display text-sm font-semibold text-[#1C244B]"
            >
              Uwagi merytoryczne dla Twoich danych ({basis.warnings.length})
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
        aria-labelledby="accountant-audit-note-heading"
        className="border border-[#E1E6EF] border-l-4 border-l-[#1C244B] bg-[#F3F5F8] p-4"
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
          <h3
            id="accountant-audit-note-heading"
            className="font-display text-sm font-semibold text-[#1C244B]"
          >
            Podsumowanie dla biura rachunkowego (stan prawny 1.01.2027 r.)
          </h3>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#525B66]">
          Pełny wykaz aktów prawnych (9 ustaw, 4 rozporządzenia, 3 obwieszczenia oraz dokumenty eZUS)
          znajdziesz w panelu <strong className="text-[#1C244B]">„Podstawy prawne (2027)”</strong>{' '}
          w stopce aplikacji.
        </p>
      </section>
    </div>
  );
};

