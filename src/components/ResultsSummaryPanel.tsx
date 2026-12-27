import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkPlus,
  Calculator,
  CalendarDays,
  Check,
  Copy,
  FileCheck2,
  Printer,
  SlidersHorizontal,
  Table2,
} from 'lucide-react';
import {
  BenefitVariant,
  CalculationResult,
  SurveyCalculatorInput,
  buildTextReport,
  formatPLN,
  formatPolishDate,
  formatShortPolishDate,
} from '../utils/maternityCalculator';

interface ResultsSummaryPanelProps {
  input: SurveyCalculatorInput;
  result: CalculationResult;
  onSelectVariant: (variant: BenefitVariant) => void;
  onBackToSurvey: (step?: 1 | 2 | 3) => void;
  onOpenDrawer: (
    drawer: 'formula' | 'schedule' | 'documents' | 'months' | 'specialCases' | 'leaveTax' | 'saved'
  ) => void;
  onRequestSave: () => void;
}

export const ResultsSummaryPanel: React.FC<ResultsSummaryPanelProps> = ({
  input,
  result,
  onSelectVariant,
  onBackToSurvey,
  onOpenDrawer,
  onRequestSave,
}) => {
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const { basis, l4, durations, milestones, selected, comparison, incomeComparison } = result;
  const activeShortLabel = selected.variant === 'flat815' ? '81,5%' : '100% + 70%';

  const markCopied = () => {
    setCopied(true);
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copiedTimerRef.current = null;
    }, 2600);
  };

  const handleCopyReport = async () => {
    const report = buildTextReport(input, result);
    try {
      await navigator.clipboard.writeText(report);
      markCopied();
    } catch {
      const area = document.createElement('textarea');
      area.value = report;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      markCopied();
    }
  };

  return (
    <div className="space-y-6">
      {/* Główny panel wyniku netto po PIT */}
      <section className="border border-[#1C244B] bg-[#1C244B] p-5 text-white sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/15 pb-5">
          <div>
            <p className="text-xs font-medium text-[#A8C4FF]">
              Krok 4 z 4 · Wynik kalkulacji netto po potrąceniu zaliczki PIT
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-white sm:text-3xl">
              Twój szacowany zasiłek macierzyński
            </h1>
            <p className="mt-1.5 text-sm text-white/80">
              {basis.caseTitle} · {basis.commentaryPoints}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onBackToSurvey(1)}
              className="inline-flex min-h-[44px] items-center gap-1.5 border border-white/30 bg-transparent px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-white hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Zmień dane
            </button>
            <button
              type="button"
              onClick={onRequestSave}
              className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#0141E4] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#467FF7]"
            >
              <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
              Zapisz wariant
            </button>
          </div>
        </div>

        {/* 4 kluczowe liczby */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border border-white/15 bg-white/5 p-4">
            <p className="text-xs text-white/75">
              {selected.variant === 'flat815'
                ? 'Miesięcznie netto (30 dni · 81,5%)'
                : 'Macierzyński netto (30 dni · 100%)'}
            </p>
            <p
              data-testid="result-monthly-net"
              className="mt-2 whitespace-nowrap font-mono text-2xl font-semibold tabular-nums text-white xl:text-[26px]"
            >
              {formatPLN(selected.phase1MonthlyNet30)}
            </p>
            <p className="mt-1 text-xs text-white/70">
              {selected.variant === 'split100_70'
                ? `Rodzicielski 70%: ${formatPLN(selected.phase2MonthlyNet30)} / 30 dni`
                : `Średnio miesięcznie: ${formatPLN(selected.averageMonthlyPrimaryNet)}`}
            </p>
          </div>

          <div className="border border-white/15 bg-white/5 p-4">
            <p className="text-xs text-white/75">
              Łącznie netto za cały urlop ({durations.totalPrimaryWeeks} tyg.)
            </p>
            <p
              data-testid="result-total-net"
              className="mt-2 whitespace-nowrap font-mono text-2xl font-semibold tabular-nums text-white xl:text-[26px]"
            >
              {formatPLN(selected.totalPrimaryNet)}
            </p>
            <p className="mt-1 text-xs text-white/70">
              Brutto {formatPLN(selected.totalPrimaryGross)} · PIT −
              {formatPLN(selected.totalPrimaryPit)}
              {selected.totalPrimaryTopUp > 0 && ` · dopłata +${formatPLN(selected.totalPrimaryTopUp)}`}
            </p>
          </div>

          <div className="border border-white/15 bg-white/5 p-4">
            <p className="text-xs text-white/75">L4 w ciąży netto (30 dni · 100%)</p>
            <p className="mt-2 whitespace-nowrap font-mono text-2xl font-semibold tabular-nums text-white xl:text-[26px]">
              {l4.eligible ? formatPLN(l4.monthlyNet30) : '0,00\u00A0zł'}
            </p>
            <p className="mt-1 text-xs text-white/70">
              {l4.blockedByDebt
                ? 'Zablokowane zadłużeniem ZUS > 1%'
                : !l4.planned
                  ? basis.eligibleForMaternityZus
                    ? 'Nie planowano L4 przed porodem'
                    : 'Brak aktywnego chorobowego'
                  : l4.eligible
                    ? `Do urlopu: ${l4.daysUntilBirth} dni (limit 270 dni)`
                    : l4.waitingPeriodDaysLeft > 0
                      ? `Brakuje ${l4.waitingPeriodDaysLeft} dni z 90-dniowego wyczekiwania`
                      : basis.eligibleForMaternityZus
                        ? 'Data L4 przypada przed objęciem chorobowym'
                        : 'Brak aktywnego chorobowego'}
            </p>
          </div>

          <div className="border border-white/15 bg-white/5 p-4">
            <p className="text-xs text-white/75">Zastąpienie dochodu z JDG</p>
            <p className="mt-2 whitespace-nowrap font-mono text-2xl font-semibold tabular-nums text-white xl:text-[26px]">
              {incomeComparison.averageMonthlyIncome > 0
                ? `${incomeComparison.replacementRatioPercent.toFixed(0)}%`
                : '—'}
            </p>
            <p className="mt-1 text-xs text-white/70">
              {incomeComparison.averageMonthlyIncome > 0
                ? `Wobec dochodu ${formatPLN(incomeComparison.averageMonthlyIncome, 0)} / mies.`
                : 'Uzupełnij dochód w kroku 2'}
            </p>
          </div>
        </div>
      </section>

      {/* 3 główne odnośniki do okien bocznych */}
      <section className="no-print grid grid-cols-1 gap-3 md:grid-cols-3">
        <button
          type="button"
          onClick={() => onOpenDrawer('formula')}
          className="flex min-h-[44px] items-center justify-between gap-3 border border-[#E1E6EF] bg-white p-4 text-left transition-colors hover:border-[#0141E4]"
        >
          <div className="flex items-start gap-3">
            <Calculator className="mt-0.5 h-5 w-5 shrink-0 text-[#0141E4]" aria-hidden="true" />
            <div>
              <span className="block font-display text-sm font-semibold text-[#1C244B]">
                Wzór i szczegóły podstawy ZUS
              </span>
              <span className="mt-0.5 block text-xs text-[#69727D]">
                Podstawa{' '}
                <span className="font-mono tabular-nums">{formatPLN(basis.allowanceBasis)}</span> ·
                stawka dzienna{' '}
                <span className="font-mono tabular-nums">{formatPLN(basis.dailyGross100)}</span>
              </span>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenDrawer('schedule')}
          className="flex min-h-[44px] items-center justify-between gap-3 border border-[#E1E6EF] bg-white p-4 text-left transition-colors hover:border-[#0141E4]"
        >
          <div className="flex items-start gap-3">
            <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-[#0141E4]" aria-hidden="true" />
            <div>
              <span className="block font-display text-sm font-semibold text-[#1C244B]">
                Harmonogram miesiąc po miesiącu
              </span>
              <span className="mt-0.5 block text-xs text-[#69727D]">
                {selected.schedule.length} wypłat · brutto, PIT, dopłata 1.000 zł i netto
              </span>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenDrawer('documents')}
          className="flex min-h-[44px] items-center justify-between gap-3 border border-[#E1E6EF] bg-white p-4 text-left transition-colors hover:border-[#0141E4]"
        >
          <div className="flex items-start gap-3">
            <FileCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0141E4]" aria-hidden="true" />
            <div>
              <span className="block font-display text-sm font-semibold text-[#1C244B]">
                Dokumenty i terminy ZUS
              </span>
              <span className="mt-0.5 block text-xs text-[#69727D]">
                Z-3b, ZAM{input.l4TitleEndedBeforeEvent ? ', Z-10' : ''}, termin 21 dni (
                {formatShortPolishDate(milestones.longApplicationDeadline)})
              </span>
            </div>
          </div>
        </button>
      </section>

      {/* Ostrzeżenia z przepisów ZUS (jeśli występują) */}
      {basis.warnings.length > 0 && (
        <section className="border border-amber-300 bg-amber-50 p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-amber-950">
            <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
            Istotne uwagi z Komentarza ZUS dla Twojego przypadku
          </h2>
          <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-amber-950">
            {basis.warnings.map((warning, idx) => (
              <li key={idx}>• {warning}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Porównanie wariantów 81,5% vs 100% + 70% */}
      <section className="border border-[#E1E6EF] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E1E6EF] pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1C244B]">
              Porównanie wariantów wypłaty
            </h2>
            <p className="mt-0.5 text-xs text-[#69727D]">
              Kliknij wariant, aby przełączyć aktywny harmonogram i raport.
            </p>
          </div>
          <p className="text-xs font-medium text-[#1C244B]">
            Różnica netto:{' '}
            <span className="font-mono tabular-nums text-[#0141E4]">
              {formatPLN(Math.abs(comparison.differencePrimaryNet))}
            </span>
            {comparison.betterVariant !== 'equal' && (
              <span className="text-[#69727D]">
                {' '}
                (wyższy wariant:{' '}
                {comparison.betterVariant === 'flat815' ? '81,5%' : '100% + 70%'})
              </span>
            )}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {(
            [
              {
                key: 'flat815' as BenefitVariant,
                title: 'Wariant 81,5% przez cały okres',
                subtitle: 'Wniosek w ciągu 21 dni od porodu (pkt 169, 171)',
                data: comparison.flat815,
              },
              {
                key: 'split100_70' as BenefitVariant,
                title: 'Wariant 100% + 70%',
                subtitle: '100% za macierzyński, 70% za rodzicielski (pkt 168)',
                data: comparison.split100_70,
              },
            ] as const
          ).map((card) => {
            const isActive = input.activeVariant === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => onSelectVariant(card.key)}
                aria-pressed={isActive}
                className={`flex flex-col justify-between border p-4 text-left transition-colors ${
                  isActive
                    ? 'border-[#0141E4] bg-[#F3F5F8]'
                    : 'border-[#E1E6EF] bg-white hover:border-[#0141E4]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-[#1C244B]">
                      {card.title}
                    </span>
                    <span className="text-xs font-medium text-[#0141E4]">
                      {isActive ? 'Aktywny' : 'Wybierz'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#69727D]">{card.subtitle}</p>
                </div>

                <dl className="mt-4 space-y-1.5 border-t border-[#E1E6EF] pt-3 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#69727D]">
                      {card.key === 'flat815'
                        ? 'Miesięcznie netto (30 dni · 81,5%)'
                        : 'Macierzyński netto (30 dni · 100%)'}
                    </dt>
                    <dd className="font-mono font-semibold tabular-nums text-[#1C244B]">
                      {formatPLN(card.data.phase1MonthlyNet30)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#69727D]">
                      {card.key === 'flat815'
                        ? 'Rodzicielski netto (30 dni · 81,5%)'
                        : 'Rodzicielski netto (30 dni · 70%)'}
                    </dt>
                    <dd className="font-mono font-semibold tabular-nums text-[#1C244B]">
                      {formatPLN(card.data.phase2MonthlyNet30)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 border-t border-[#E1E6EF] pt-1.5">
                    <dt className="font-medium text-[#1C244B]">
                      Łącznie netto ({durations.totalPrimaryWeeks} tyg.)
                    </dt>
                    <dd className="font-mono text-sm font-semibold tabular-nums text-[#0141E4]">
                      {formatPLN(card.data.totalPrimaryNet)}
                    </dd>
                  </div>
                </dl>
              </button>
            );
          })}
        </div>
      </section>

      {/* Kluczowe daty i etapy urlopu */}
      <section className="border border-[#E1E6EF] bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-[#1C244B]">
          Kluczowe daty i wymiar urlopu
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-3.5">
            <p className="text-xs text-[#69727D]">
              Urlop macierzyński ({durations.maternityWeeks} tyg. · {durations.maternityDays} dni)
            </p>
            <p className="mt-1 font-mono text-xs font-semibold text-[#1C244B]">
              {formatShortPolishDate(milestones.maternityStart)} –{' '}
              {formatShortPolishDate(milestones.maternityEnd)}
            </p>
          </div>

          <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-3.5">
            <p className="text-xs text-[#69727D]">Termin na wniosek o 81,5% (21 dni)</p>
            <p className="mt-1 font-mono text-xs font-semibold text-[#0141E4]">
              do {formatPolishDate(milestones.longApplicationDeadline)}
            </p>
          </div>

          <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-3.5">
            <p className="text-xs text-[#69727D]">
              Urlop rodzicielski ({durations.primaryParentalWeeks} tyg. ·{' '}
              {durations.primaryParentalDays} dni)
            </p>
            <p className="mt-1 font-mono text-xs font-semibold text-[#1C244B]">
              {formatShortPolishDate(milestones.parentalStart)} –{' '}
              {formatShortPolishDate(milestones.parentalEnd)}
            </p>
          </div>

          <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-3.5">
            <p className="text-xs text-[#69727D]">Powrót do działalności (po urlopie)</p>
            <p className="mt-1 font-mono text-xs font-semibold text-[#1C244B]">
              {formatPolishDate(milestones.returnToWorkDate)}
            </p>
          </div>
        </div>

        {/* Dodatkowe sekcje: 9 tyg. 2. rodzic, wyrównanie po rezygnacji, ojcowski 2 tyg. */}
        {(input.selectedVariants.secondParent9Weeks ||
          result.resignationEqualization.enabled ||
          result.paternity2Weeks.enabled) && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#E1E6EF] pt-4 md:grid-cols-3">
            {input.selectedVariants.secondParent9Weeks && (
              <div className="border border-[#E1E6EF] bg-white p-3.5">
                <p className="font-display text-xs font-semibold text-[#1C244B]">
                  9 tygodni drugiego rodzica (70%, pkt 170)
                </p>
                <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#0141E4]">
                  {formatPLN(selected.secondParentMonthlyNet30)} / 30 dni
                </p>
                <p className="mt-1 text-xs text-[#69727D]">
                  {milestones.secondParentStart && milestones.secondParentEnd
                    ? `${formatShortPolishDate(milestones.secondParentStart)} – ${formatShortPolishDate(milestones.secondParentEnd)} · `
                    : ''}
                  Łącznie rodzina: {formatPLN(selected.totalWithSecondParentNet)} (
                  {durations.totalFamilyWeeks} tyg.)
                </p>
              </div>
            )}

            {result.resignationEqualization.enabled && (
              <div className="border border-[#E1E6EF] bg-white p-3.5">
                <p className="font-display text-xs font-semibold text-[#1C244B]">
                  Wyrównanie po rezygnacji (pkt 174–178)
                </p>
                <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#0141E4]">
                  +{formatPLN(result.resignationEqualization.netDifferenceBeforeTopUpCheck)} netto
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#69727D]">
                  {result.resignationEqualization.note}
                </p>
              </div>
            )}

            {result.paternity2Weeks.enabled && (
              <div className="border border-[#E1E6EF] bg-white p-3.5">
                <p className="font-display text-xs font-semibold text-[#1C244B]">
                  Urlop ojcowski 2 tyg. (100%, pkt 161–168)
                </p>
                <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#0141E4]">
                  {formatPLN(result.paternity2Weeks.net14Days)} za 14 dni
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#69727D]">
                  Brutto {formatPLN(result.paternity2Weeks.gross14Days)} · PIT −
                  {formatPLN(result.paternity2Weeks.pit14Days)} · bez dopłaty 1.000 zł (pkt 186).
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Pasek akcji: szybkie poprawki, kopiowanie, druk */}
      <section className="no-print flex flex-wrap items-center justify-between gap-3 border border-[#E1E6EF] bg-[#F3F5F8] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenDrawer('months')}
            className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#E1E6EF] bg-white px-3.5 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
          >
            <Table2 className="h-4 w-4" aria-hidden="true" />
            Popraw 12 miesięcy
          </button>
          <button
            type="button"
            onClick={() => onOpenDrawer('specialCases')}
            className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#E1E6EF] bg-white px-3.5 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Przypadki szczególne
          </button>
          <button
            type="button"
            onClick={() => onOpenDrawer('leaveTax')}
            className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#E1E6EF] bg-white px-3.5 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
          >
            Urlopy i PIT
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyReport}
            className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#E1E6EF] bg-white px-3.5 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                Skopiowano raport
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Kopiuj raport
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#E1E6EF] bg-white px-3.5 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Drukuj ({activeShortLabel})
          </button>
        </div>
      </section>
    </div>
  );
};
