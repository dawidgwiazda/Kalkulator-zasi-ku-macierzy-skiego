import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkPlus,
  Calculator,
  CalendarDays,
  Check,
  ChevronDown,
  Copy,
  FileCheck2,
  FileDown,
  FilePenLine,
  Info,
  Printer,
  SlidersHorizontal,
  Table2,
} from 'lucide-react';
import {
  BenefitVariant,
  CalculationResult,
  MonthLengthPayoutRow,
  SurveyCalculatorInput,
  buildTextReport,
  formatPLN,
  formatPolishDate,
  formatShortPolishDate,
  round2,
} from '../utils/maternityCalculator';
import {
  countActiveDrawerExceptions,
  formatDrawerExceptionLabel,
} from '../utils/drawerExceptionCounts';
import {
  MAX_PERSONALIZATION_LENGTH,
  type ReportPersonalization,
} from '../utils/scenariosStorage';

interface ResultsSummaryPanelProps {
  input: SurveyCalculatorInput;
  result: CalculationResult;
  personalization?: ReportPersonalization;
  onChangeCaseReference?: (value: string) => void;
  onChangePreparerName?: (value: string) => void;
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
  personalization,
  onChangeCaseReference,
  onChangePreparerName,
  onSelectVariant,
  onBackToSurvey,
  onOpenDrawer,
  onRequestSave,
}) => {
  const [copied, setCopied] = useState(false);
  const [personalizationOpen, setPersonalizationOpen] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);
  const restoreTitleCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      if (restoreTitleCleanupRef.current) {
        restoreTitleCleanupRef.current();
      }
    };
  }, []);

  const {
    basis,
    l4,
    durations,
    milestones,
    selected,
    comparison,
    incomeComparison,
    resignationEqualization,
  } = result;
  const activeShortLabel = selected.variant === 'flat815' ? '81,5%' : '100% + 70%';
  const isResigned = resignationEqualization.enabled;
  const noSicknessInsurance = !basis.eligibleForMaternityZus && !basis.blockedByDebt;
  const drawerCounts = countActiveDrawerExceptions(input);
  const caseReference = personalization?.caseReference ?? '';
  const preparerName = personalization?.preparerName ?? '';
  const hasPersonalization =
    caseReference.trim().length > 0 || preparerName.trim().length > 0;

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
    const report = buildTextReport(input, result, personalization);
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

  const handlePrintReport = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (restoreTitleCleanupRef.current) {
      restoreTitleCleanupRef.current();
    }

    const originalTitle = document.title;
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const dateStamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    document.title = `Raport-Macierzynski-JDG-${dateStamp}`;

    let restored = false;
    const restoreTitle = () => {
      if (restored) return;
      restored = true;
      document.title = originalTitle;
      window.removeEventListener('afterprint', restoreTitle);
      window.clearTimeout(fallbackTimer);
      restoreTitleCleanupRef.current = null;
    };

    window.addEventListener('afterprint', restoreTitle);
    const fallbackTimer = window.setTimeout(restoreTitle, 4000);
    restoreTitleCleanupRef.current = restoreTitle;

    window.print();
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
              className="inline-flex min-h-[44px] items-center gap-1.5 border border-white/30 bg-white/10 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-white hover:bg-white/20"
            >
              <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
              Zapisz wariant
            </button>
            <button
              type="button"
              data-testid="print-pdf-report-btn"
              onClick={handlePrintReport}
              className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#0141E4] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#467FF7]"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              Generuj raport PDF / Drukuj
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
              {resignationEqualization.enabled
                ? `Łącznie netto po rezygnacji (${durations.maternityWeeks} tyg. + wyrównanie)`
                : `Łącznie netto za cały urlop (${durations.totalPrimaryWeeks} tyg.)`}
            </p>
            <p
              data-testid="result-total-net"
              className="mt-2 whitespace-nowrap font-mono text-2xl font-semibold tabular-nums text-white xl:text-[26px]"
            >
              {formatPLN(
                resignationEqualization.enabled
                  ? resignationEqualization.effectiveTotalNetAfterResignation
                  : selected.totalPrimaryNet
              )}
            </p>
            <p className="mt-1 text-xs text-white/70">
              {resignationEqualization.enabled ? (
                'Macierzyński 81,5% + wyrównanie netto'
              ) : (
                <>
                  Brutto {formatPLN(selected.totalPrimaryGross)} · PIT −
                  {formatPLN(selected.totalPrimaryPit)}
                  {selected.totalPrimaryTopUp > 0 &&
                    ` · dopłata +${formatPLN(selected.totalPrimaryTopUp)}`}
                </>
              )}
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
            {input.pitRate === 0 && l4.eligible && (
              <p className="mt-1.5 text-[11px] leading-snug text-[#A8C4FF]">
                Zaliczka PIT 12% — ulga 0% obejmuje tylko macierzyński (art. 21 ust. 1 pkt
                148/152–154 PIT)
              </p>
            )}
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

      {/* Personalizacja nagłówka raportu PDF (zwijana) — bezpośrednio pod głównym wynikiem */}
      {(onChangeCaseReference || onChangePreparerName) && (
        <section
          data-testid="pdf-personalization-section"
          className="no-print border border-[#E1E6EF] bg-white"
        >
          <button
            type="button"
            data-testid="pdf-personalization-toggle"
            aria-expanded={personalizationOpen}
            onClick={() => setPersonalizationOpen((prev) => !prev)}
            className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F3F5F8]"
          >
            <div className="flex min-w-0 items-center gap-2">
              <FilePenLine className="h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
              <span className="font-display text-xs font-semibold text-[#1C244B]">
                Personalizacja nagłówka raportu PDF i tekstu
              </span>
              {hasPersonalization && (
                <span className="border border-[#0141E4]/35 bg-[#EEF3FF] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0141E4]">
                  Ustawiono
                </span>
              )}
            </div>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#525B66] transition-transform ${
                personalizationOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {personalizationOpen && (
            <div className="grid grid-cols-1 gap-4 border-t border-[#E1E6EF] bg-[#F3F5F8]/60 p-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pdf-case-reference"
                  className="block text-xs font-semibold text-[#1C244B]"
                >
                  Symbol / sprawa (bieżąca symulacja)
                </label>
                <input
                  id="pdf-case-reference"
                  type="text"
                  maxLength={MAX_PERSONALIZATION_LENGTH}
                  value={caseReference}
                  onChange={(e) => onChangeCaseReference?.(e.target.value)}
                  placeholder="np. Anna Kowalska · sprawa 04/2026"
                  className="mt-1.5 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-base text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:min-h-[40px] sm:text-xs"
                />
                <p className="mt-1 text-[11px] text-[#525B66]">
                  Zapisywane w wariancie; zerowane automatycznie przy resecie lub wczytaniu przykładu.
                </p>
              </div>

              <div>
                <label
                  htmlFor="pdf-preparer-name"
                  className="block text-xs font-semibold text-[#1C244B]"
                >
                  Sporządził(a) / Biuro (zapamiętywane lokalnie)
                </label>
                <input
                  id="pdf-preparer-name"
                  type="text"
                  maxLength={MAX_PERSONALIZATION_LENGTH}
                  value={preparerName}
                  onChange={(e) => onChangePreparerName?.(e.target.value)}
                  placeholder="np. Biuro Rachunkowe ABC"
                  className="mt-1.5 min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-base text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:min-h-[40px] sm:text-xs"
                />
                <p className="mt-1 text-[11px] text-[#525B66]">
                  Zapamiętywane w przeglądarce między sesjami — nie znika przy resecie formularza.
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Wyeksponowany termin 21 dni na wniosek o stawkę 81,5% */}
      {!noSicknessInsurance && (
        <section
          data-testid="deadline-21-highlight"
          className="flex flex-wrap items-center justify-between gap-3 border border-[#0141E4]/30 border-l-4 border-l-[#0141E4] bg-white px-4 py-3 text-xs"
        >
          <div className="flex items-start gap-2.5">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
            <p className="leading-relaxed text-[#1F242E]">
              <strong className="font-display font-semibold text-[#1C244B]">
                Kluczowy termin na wniosek o 81,5% (21 dni po porodzie/przyjęciu):
              </strong>{' '}
              <span className="font-mono font-semibold text-[#0141E4]">
                do {formatPolishDate(milestones.longApplicationDeadline)}
              </span>{' '}
              <span className="text-[#525B66]">
                — po przekroczeniu terminu ZUS stosuje wariant 100% + 70% (pkt 171).
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenDrawer('documents')}
            className="no-print inline-flex min-h-[44px] shrink-0 items-center text-xs font-medium text-[#0141E4] underline-offset-2 hover:underline sm:min-h-[36px]"
          >
            Zobacz wszystkie terminy
          </button>
        </section>
      )}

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
              <span className="mt-0.5 block text-xs text-[#525B66]">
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
              <span className="mt-0.5 block text-xs text-[#525B66]">
                {selected.schedule.length} wypłat · brutto, PIT, dopłata 1&nbsp;000&nbsp;zł i netto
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
              <span className="mt-0.5 block text-xs text-[#525B66]">
                ZAM, ZAS-53{input.l4TitleEndedBeforeEvent ? ', Z-10' : ''}, termin 21 dni (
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
            Istotne uwagi prawne ZUS dla Twojego przypadku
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
            <p className="mt-0.5 text-xs text-[#525B66]">
              Kliknij wariant, aby przełączyć aktywny harmonogram i raport.
            </p>
          </div>
          <p className="text-xs font-medium text-[#1C244B]">
            Różnica netto:{' '}
            <span className="font-mono tabular-nums text-[#0141E4]">
              {formatPLN(Math.abs(comparison.differencePrimaryNet))}
            </span>
            {comparison.betterVariant !== 'equal' && (
              <span className="text-[#525B66]">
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
                subtitle: 'Wniosek w ciągu 21 dni od porodu (pkt 171)',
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
                  <p className="mt-1 text-xs text-[#525B66]">{card.subtitle}</p>
                </div>

                <dl className="mt-4 space-y-1.5 border-t border-[#E1E6EF] pt-3 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#525B66]">
                      {card.key === 'flat815'
                        ? 'Miesięcznie netto (30 dni · 81,5%)'
                        : 'Macierzyński netto (30 dni · 100%)'}
                    </dt>
                    <dd className="font-mono font-semibold tabular-nums text-[#1C244B]">
                      {formatPLN(card.data.phase1MonthlyNet30)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#525B66]">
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

      {/* Wypłata miesięczna w zależności od długości miesiąca (28–31 dni) */}
      <section
        data-testid="month-lengths-section"
        className="border border-[#E1E6EF] bg-white p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E1E6EF] pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1C244B]">
              Wypłata w zależności od długości miesiąca (28–31 dni)
            </h2>
            <p className="mt-0.5 text-xs text-[#525B66]">
              ZUS nalicza zasiłek za każdy dzień kalendarzowy miesiąca — dlatego kwota przelewu
              zależy od tego, czy miesiąc ma 28, 29, 30 czy 31 dni.
            </p>
          </div>
          <p className="text-xs font-medium text-[#1C244B]">
            Aktywny wariant: <span className="text-[#0141E4]">{activeShortLabel}</span>
          </p>
        </div>

        {(() => {
          const renderMonthLengthTable = (
            title: string,
            dailyGross: number,
            rows: MonthLengthPayoutRow[],
            testId: string
          ) => {
            const hasTopUp = rows.some((row) => row.topUp > 0);
            return (
              <div data-testid={testId} className="border border-[#E1E6EF] bg-white">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E1E6EF] bg-[#F3F5F8] px-4 py-2.5">
                  <h3 className="font-display text-sm font-semibold text-[#1C244B]">{title}</h3>
                  <span className="text-xs text-[#525B66]">
                    Stawka dzienna brutto:{' '}
                    <span className="font-mono font-medium tabular-nums text-[#1C244B]">
                      {formatPLN(dailyGross)}
                    </span>
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E1E6EF] text-[#525B66]">
                        <th scope="col" className="px-4 py-2.5 text-left font-medium">
                          Długość miesiąca
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-medium">
                          Brutto
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-medium">
                          Zaliczka PIT
                        </th>
                        {hasTopUp && (
                          <th scope="col" className="px-3 py-2.5 text-right font-medium">
                            Dopłata do 1&nbsp;000&nbsp;zł
                          </th>
                        )}
                        <th scope="col" className="px-4 py-2.5 text-right font-medium">
                          Netto na rękę
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E1E6EF]">
                      {rows.map((row) => (
                        <tr
                          key={row.days}
                          className={row.days === 30 ? 'bg-[#F3F5F8]/70' : 'bg-white'}
                        >
                          <td className="px-4 py-2.5">
                            <span className="font-medium text-[#1C244B]">{row.label}</span>
                            <span className="ml-2 text-[#525B66]">{row.monthsNote}</span>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-[#1F242E]">
                            {formatPLN(row.gross)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-[#525B66]">
                            {row.pit > 0 ? `−${formatPLN(row.pit)}` : formatPLN(0)}
                          </td>
                          {hasTopUp && (
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-emerald-700">
                              {row.topUp > 0 ? `+${formatPLN(row.topUp)}` : '—'}
                            </td>
                          )}
                          <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-[#0141E4]">
                            {formatPLN(row.net)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          };

          if (selected.variant === 'flat815') {
            return (
              <div className="mt-4">
                {renderMonthLengthTable(
                  'Urlop macierzyński i rodzicielski — stawka 81,5%',
                  selected.phase1DailyGross,
                  selected.phase1MonthLengths,
                  'month-lengths-table-flat815'
                )}
              </div>
            );
          }

          return (
            <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              {renderMonthLengthTable(
                'Faza I: Urlop macierzyński — 100%',
                selected.phase1DailyGross,
                selected.phase1MonthLengths,
                'month-lengths-table-phase1'
              )}
              {renderMonthLengthTable(
                'Faza II: Urlop rodzicielski — 70%',
                selected.phase2DailyGross,
                selected.phase2MonthLengths,
                'month-lengths-table-phase2'
              )}
            </div>
          );
        })()}
      </section>

      {/* Baner: Bilans rezygnacji z urlopu rodzicielskiego (wariant 81,5% -> 100%) */}
      {resignationEqualization.enabled && (
        <section
          data-testid="resignation-balance-banner"
          className="border border-[#0141E4]/40 border-l-4 border-l-[#0141E4] bg-white p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E1E6EF] pb-3.5">
            <div>
              <h2 className="font-display text-base font-semibold text-[#1C244B] sm:text-lg">
                Bilans rezygnacji z urlopu rodzicielskiego (wariant 81,5% → wyrównanie do 100%)
              </h2>
              <p className="mt-0.5 text-xs text-[#525B66]">
                Rezygnacja z całej części rodzicielskiej powoduje jednorazową dopłatę ZUS za okres
                macierzyńskiego do 100% oraz utratę zasiłku za urlop rodzicielski.
              </p>
            </div>
            <p className="text-xs font-medium text-[#1C244B]">
              Skrócona data powrotu do JDG:{' '}
              <span className="font-mono font-semibold text-[#0141E4]">
                {formatPolishDate(milestones.returnToWorkDate)}
              </span>
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <dl className="space-y-2 border border-[#E1E6EF] bg-[#F3F5F8] p-4 text-xs">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-[#525B66]">
                  Wypłaty z harmonogramu za macierzyński (81,5%)
                </dt>
                <dd className="shrink-0 font-mono font-medium tabular-nums text-[#1C244B]">
                  {formatPLN(resignationEqualization.maternityPaidInScheduleNet)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-[#525B66]">+ Jednorazowe wyrównanie netto do 100%</dt>
                <dd className="shrink-0 font-mono font-semibold tabular-nums text-emerald-700">
                  +{formatPLN(resignationEqualization.netDifferenceAfterTopUp)}
                </dd>
              </div>
              {resignationEqualization.hadTopUpReconciliation && (
                <p className="border-t border-[#E1E6EF] pt-1.5 text-[11px] leading-relaxed text-[#525B66]">
                  Przed weryfikacją dopłaty 1&nbsp;000&nbsp;zł:{' '}
                  <span className="font-mono tabular-nums text-[#1C244B]">
                    {formatPLN(resignationEqualization.netDifferenceBeforeTopUpCheck)}
                  </span>{' '}
                  · potrącenie nadpłaty dopłaty 1&nbsp;000&nbsp;zł:{' '}
                  <span className="font-mono tabular-nums text-red-700">
                    −{formatPLN(resignationEqualization.topUpReconciliationDeduction)}
                  </span>
                </p>
              )}
              <div className="flex items-baseline justify-between gap-3 border-t border-[#1C244B]/20 pt-2">
                <dt className="font-display font-semibold text-[#1C244B]">
                  = Łącznie na rękę po rezygnacji
                </dt>
                <dd className="shrink-0 font-mono text-sm font-semibold tabular-nums text-[#0141E4]">
                  {formatPLN(resignationEqualization.effectiveTotalNetAfterResignation)}
                </dd>
              </div>
            </dl>

            <dl className="space-y-2 border border-[#E1E6EF] bg-[#F3E8ED]/55 p-4 text-xs">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="font-semibold text-[#1C244B]">
                  Kwota utracona przez rezygnację z urlopu rodzicielskiego
                </dt>
                <dd className="shrink-0 font-mono text-sm font-semibold tabular-nums text-red-700">
                  −{formatPLN(resignationEqualization.forfeitedParentalNet)} netto
                </dd>
              </div>
              <p className="text-[11px] text-[#525B66]">
                Brutto utraconego urlopu rodzicielskiego:{' '}
                <span className="font-mono tabular-nums text-[#1C244B]">
                  {formatPLN(resignationEqualization.forfeitedParentalGross)}
                </span>
              </p>
              <div className="flex items-baseline justify-between gap-3 border-t border-[#1C244B]/15 pt-2">
                <dt className="font-medium text-[#1C244B]">
                  Bilans netto względem pobrania pełnego urlopu ({durations.totalPrimaryWeeks} tyg.)
                </dt>
                <dd className="shrink-0 font-mono font-semibold tabular-nums text-[#1C244B]">
                  {resignationEqualization.netBalanceVsFullLeave < 0
                    ? `−${formatPLN(Math.abs(resignationEqualization.netBalanceVsFullLeave))}`
                    : formatPLN(resignationEqualization.netBalanceVsFullLeave)}
                </dd>
              </div>
              <p className="text-[11px] text-[#525B66]">
                Skrócona data powrotu do JDG:{' '}
                <strong className="font-mono text-[#1C244B]">
                  {formatPolishDate(milestones.returnToWorkDate)}
                </strong>
              </p>
            </dl>
          </div>
        </section>
      )}

      {/* Podsumowanie sumy za cały okres urlopu */}
      <section
        data-testid="phase-totals-section"
        className="border border-[#E1E6EF] bg-white p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E1E6EF] pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1C244B]">
              Podsumowanie sumy za cały okres urlopu
            </h2>
            <p className="mt-0.5 text-xs text-[#525B66]">
              {resignationEqualization.enabled
                ? 'Łączne kwoty po rezygnacji z urlopu rodzicielskiego (81,5% + jednorazowe wyrównanie do 100%).'
                : `Łączne kwoty z pełnego harmonogramu wypłat dla aktywnego wariantu (${activeShortLabel}) — rozbicie na urlop macierzyński, rodzicielski i sumę całości.`}
            </p>
          </div>
          <p className="text-xs font-medium text-[#1C244B]">
            Łączny wymiar:{' '}
            <span className="font-mono tabular-nums text-[#0141E4]">
              {selected.phaseTotals.totalPrimary.weeks} tyg. (
              {selected.phaseTotals.totalPrimary.days} dni)
            </span>
          </p>
        </div>

        {(() => {
          const { maternity, parental, totalPrimary, secondParent } = selected.phaseTotals;
          const hasAnyTopUp = totalPrimary.topUp > 0 || (secondParent?.topUp ?? 0) > 0;
          const maternityLabel =
            input.leaveBasisType === 'birth'
              ? 'Urlop macierzyński'
              : 'Urlop na warunkach macierzyńskiego';
          const phase1Pct = `${(selected.phase1Rate * 100).toFixed(1).replace('.0', '').replace('.', ',')}%`;
          const phase2Pct = `${(selected.phase2Rate * 100).toFixed(1).replace('.0', '').replace('.', ',')}%`;

          const familyGross = secondParent ? round2(totalPrimary.gross + secondParent.gross) : 0;
          const familyPit = secondParent ? round2(totalPrimary.pit + secondParent.pit) : 0;
          const familyTopUp = secondParent ? round2(totalPrimary.topUp + secondParent.topUp) : 0;

          return (
            <div className="mt-4 overflow-x-auto border border-[#E1E6EF]">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E1E6EF] bg-[#F3F5F8] text-[#525B66]">
                    <th scope="col" className="px-4 py-2.5 text-left font-medium">
                      Etap urlopu
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">
                      Wymiar
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">
                      Brutto
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">
                      Zaliczka PIT
                    </th>
                    {hasAnyTopUp && (
                      <th scope="col" className="px-3 py-2.5 text-right font-medium">
                        Dopłata do 1&nbsp;000&nbsp;zł
                      </th>
                    )}
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">
                      Netto na rękę
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1E6EF]">
                  <tr className="bg-white">
                    <td className="px-4 py-3">
                      <span className="font-medium text-[#1C244B]">{maternityLabel}</span>
                      <span className="ml-2 text-[#525B66]">stawka {phase1Pct}</span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-[#525B66]">
                      {maternity.weeks} tyg. ({maternity.days} dni)
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-[#1F242E]">
                      {formatPLN(maternity.gross)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-[#525B66]">
                      {maternity.pit > 0 ? `−${formatPLN(maternity.pit)}` : formatPLN(0)}
                    </td>
                    {hasAnyTopUp && (
                      <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-emerald-700">
                        {maternity.topUp > 0 ? `+${formatPLN(maternity.topUp)}` : '—'}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-[#1C244B]">
                      {formatPLN(maternity.net)}
                    </td>
                  </tr>

                  <tr className="bg-white">
                    <td className="px-4 py-3">
                      <span className="font-medium text-[#1C244B]">Urlop rodzicielski</span>
                      <span className="ml-2 text-[#525B66]">
                        {resignationEqualization.enabled
                          ? 'rezygnacja (0 tyg.)'
                          : `stawka ${phase2Pct}`}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-[#525B66]">
                      {parental.weeks} tyg. ({parental.days} dni)
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-[#1F242E]">
                      {formatPLN(parental.gross)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-[#525B66]">
                      {parental.pit > 0 ? `−${formatPLN(parental.pit)}` : formatPLN(0)}
                    </td>
                    {hasAnyTopUp && (
                      <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-emerald-700">
                        {parental.topUp > 0 ? `+${formatPLN(parental.topUp)}` : '—'}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-[#1C244B]">
                      {formatPLN(parental.net)}
                    </td>
                  </tr>

                  <tr className="bg-[#F3F5F8] font-semibold">
                    <td className="px-4 py-3 text-[#1C244B]">Razem cały urlop</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-[#1C244B]">
                      {totalPrimary.weeks} tyg. ({totalPrimary.days} dni)
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-[#1C244B]">
                      {formatPLN(totalPrimary.gross)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-[#1C244B]">
                      {totalPrimary.pit > 0 ? `−${formatPLN(totalPrimary.pit)}` : formatPLN(0)}
                    </td>
                    {hasAnyTopUp && (
                      <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-emerald-700">
                        {totalPrimary.topUp > 0 ? `+${formatPLN(totalPrimary.topUp)}` : '—'}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap text-[#0141E4]">
                      {formatPLN(totalPrimary.net)}
                    </td>
                  </tr>

                  {secondParent && (
                    <>
                      <tr className="bg-white">
                        <td className="px-4 py-3">
                          <span className="font-medium text-[#1C244B]">
                            9 tyg. drugiego rodzica
                          </span>
                          <span className="ml-2 text-[#525B66]">stawka 70% (pkt 170)</span>
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-[#525B66]">
                          {secondParent.weeks} tyg. ({secondParent.days} dni)
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-[#1F242E]">
                          {formatPLN(secondParent.gross)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-[#525B66]">
                          {secondParent.pit > 0 ? `−${formatPLN(secondParent.pit)}` : formatPLN(0)}
                        </td>
                        {hasAnyTopUp && (
                          <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-emerald-700">
                            {secondParent.topUp > 0 ? `+${formatPLN(secondParent.topUp)}` : '—'}
                          </td>
                        )}
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-[#1C244B]">
                          {formatPLN(secondParent.net)}
                        </td>
                      </tr>
                      <tr className="bg-[#1C244B] font-semibold text-white">
                        <td className="px-4 py-3">Łącznie rodzina (cały urlop + 9 tyg.)</td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-white/90">
                          {totalPrimary.weeks + secondParent.weeks} tyg. (
                          {totalPrimary.days + secondParent.days} dni)
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-white">
                          {formatPLN(familyGross)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-white/85">
                          {familyPit > 0 ? `−${formatPLN(familyPit)}` : formatPLN(0)}
                        </td>
                        {hasAnyTopUp && (
                          <td className="px-3 py-3 text-right font-mono tabular-nums whitespace-nowrap text-[#A8C4FF]">
                            {familyTopUp > 0 ? `+${formatPLN(familyTopUp)}` : '—'}
                          </td>
                        )}
                        <td className="px-4 py-3 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap text-[#A8C4FF]">
                          {formatPLN(selected.totalWithSecondParentNet)}
                        </td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>
          );
        })()}
      </section>

      {/* Kluczowe daty i etapy urlopu */}
      <section className="border border-[#E1E6EF] bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-[#1C244B]">
          Kluczowe daty i wymiar urlopu
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-3.5">
            <p className="text-xs text-[#525B66]">
              Urlop macierzyński ({durations.maternityWeeks} tyg. · {durations.maternityDays} dni)
            </p>
            <p className="mt-1 font-mono text-xs font-semibold text-[#1C244B]">
              {formatShortPolishDate(milestones.maternityStart)} –{' '}
              {formatShortPolishDate(milestones.maternityEnd)}
            </p>
          </div>

          <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-3.5">
            {noSicknessInsurance ? (
              <>
                <p className="text-xs text-[#525B66]">Prawo do zasiłku z JDG</p>
                <p className="mt-1 font-mono text-xs font-semibold text-[#525B66]">
                  Brak (brak dobrowolnego chorobowego)
                </p>
              </>
            ) : (
              <>
                <p className="text-xs text-[#525B66]">Termin na wniosek o 81,5% (21 dni)</p>
                <p className="mt-1 font-mono text-xs font-semibold text-[#0141E4]">
                  do {formatPolishDate(milestones.longApplicationDeadline)}
                </p>
              </>
            )}
          </div>

          <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-3.5">
            <p className="text-xs text-[#525B66]">
              {isResigned
                ? 'Urlop rodzicielski — rezygnacja (0 tyg.)'
                : `Urlop rodzicielski (${durations.primaryParentalWeeks} tyg. · ${durations.primaryParentalDays} dni)`}
            </p>
            <p className="mt-1 font-mono text-xs font-semibold text-[#1C244B]">
              {isResigned
                ? 'Brak (wyrównanie do 100%)'
                : `${formatShortPolishDate(milestones.parentalStart)} – ${formatShortPolishDate(milestones.parentalEnd)}`}
            </p>
          </div>

          <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-3.5">
            <p className="text-xs text-[#525B66]">
              {isResigned
                ? 'Skrócony powrót do działalności (po rezygnacji)'
                : 'Powrót do działalności (po urlopie)'}
            </p>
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
                <p className="mt-1 text-xs text-[#525B66]">
                  {milestones.secondParentStart && milestones.secondParentEnd
                    ? `${formatShortPolishDate(milestones.secondParentStart)} – ${formatShortPolishDate(milestones.secondParentEnd)} · `
                    : ''}
                  Łącznie rodzina: {formatPLN(selected.totalWithSecondParentNet)} (
                  {selected.phaseTotals.totalPrimary.weeks + durations.secondParentWeeks} tyg.)
                </p>
                {input.useSeparateSecondParentBasis && (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#1C244B]">
                    Odrębna podstawa 2. rodzica:{' '}
                    <span className="font-mono tabular-nums">
                      {formatPLN(input.secondParentMonthlyBase ?? 0, 0)}
                    </span>{' '}
                    (przed −13,71%) · stawka PIT{' '}
                    <span className="font-mono tabular-nums">
                      {Math.round((input.secondParentPitRate ?? 0.12) * 100)}%
                    </span>{' '}
                    · niezależny próg podwyższenia 1&nbsp;000&nbsp;zł.
                  </p>
                )}
                {resignationEqualization.enabled && (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#525B66]">
                    Niezależnie od rezygnacji matki z rodzicielskiego, 9 tygodni drugiego rodzica
                    pozostaje odrębnym prawem do wykorzystania do końca roku kalendarzowego, w
                    którym dziecko kończy 6 lat.
                  </p>
                )}
              </div>
            )}

            {result.resignationEqualization.enabled && (
              <div className="border border-[#E1E6EF] bg-white p-3.5">
                <p className="font-display text-xs font-semibold text-[#1C244B]">
                  {result.resignationEqualization.hadTopUpReconciliation
                    ? 'Wyrównanie po rezygnacji (pkt 174–178, 200–203)'
                    : 'Wyrównanie po rezygnacji (pkt 174–178)'}
                </p>
                <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#0141E4]">
                  +
                  {formatPLN(
                    result.resignationEqualization.hadTopUpReconciliation
                      ? result.resignationEqualization.netDifferenceAfterTopUp
                      : result.resignationEqualization.netDifferenceBeforeTopUpCheck
                  )}{' '}
                  netto
                </p>
                {result.resignationEqualization.hadTopUpReconciliation && (
                  <p className="mt-1 font-mono text-[11px] tabular-nums text-[#1C244B]">
                    Dopłata przed weryfikacją:{' '}
                    {formatPLN(result.resignationEqualization.netDifferenceBeforeTopUpCheck)} ·
                    potrącenie nadpłaty podwyższenia 1&nbsp;000&nbsp;zł: −
                    {formatPLN(result.resignationEqualization.topUpReconciliationDeduction)}
                  </p>
                )}
                <p className="mt-1 text-xs leading-relaxed text-[#525B66]">
                  {result.resignationEqualization.note}
                </p>
              </div>
            )}

            {result.paternity2Weeks.enabled && (
              <div className="border border-[#E1E6EF] bg-white p-3.5">
                <p className="font-display text-xs font-semibold text-[#1C244B]">
                  Urlop ojcowski 2 tyg. (100%, pkt 161–164, 167–168)
                </p>
                <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#0141E4]">
                  {formatPLN(result.paternity2Weeks.net14Days)} za 14 dni
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#525B66]">
                  Brutto {formatPLN(result.paternity2Weeks.gross14Days)} · PIT −
                  {formatPLN(result.paternity2Weeks.pit14Days)} · bez dopłaty 1&nbsp;000&nbsp;zł (pkt 186).
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Praktyczne zasady prowadzenia JDG na zasiłku i nota prawna */}
      <section
        data-testid="jdg-practical-notes-section"
        className="border border-[#E1E6EF] bg-[#F3F5F8] p-4 sm:p-5"
      >
        <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-[#1C244B]">
          <Info className="h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
          Prowadzenie JDG na zasiłku i składki ZUS — ważne zasady praktyczne
        </h2>
        <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#1F242E]">
          <li>
            • <strong>L4 w ciąży (reforma 2026/2027, t.j. Dz.U. 2026 poz. 854):</strong> obowiązuje
            zakaz pracy zarobkowej i fakturowania własnej pracy w trakcie L4, z ustawowym wyjątkiem
            dla <strong>czynności incydentalnych</strong> (art. 17 ust. 1a–1b). Od 1.01.2027 r. przy
            zbiegu wielu tytułów możliwe jest <strong>wybiórcze L4</strong> (art. 17 ust. 1d–1e),
            obowiązuje <strong>jeden okres zasiłkowy</strong> (art. 9 ust. 4), termin{' '}
            <strong>3 dni</strong> na zgłoszenie zmiany adresu pobytu w trakcie L4 (art. 59 ust. 5e)
            oraz <strong>7 dni</strong> na wniesienie zastrzeżeń do kontroli ZUS (art. 68e ust. 4).
          </li>
          <li>
            • <strong>Zasiłek macierzyński i rodzicielski:</strong> można nadal prowadzić JDG i
            wystawiać faktury bez utraty ani proporcjonalnego zmniejszania zasiłku z ZUS.
          </li>
          <li>
            • <strong>Składki społeczne, zdrowotna i kody 05 80 / 05 81:</strong> na macierzyńskim
            składki społeczne finansuje budżet państwa (art. 9 ust. 1c i art. 16 ust. 8 u.s.u.s.). W
            zakresie składki zdrowotnej obowiązują dwie reguły:
            <ul className="mt-1 space-y-1 pl-4 text-[#1F242E]">
              <li>
                – <strong>Miesiące niepełne lub zasiłek &gt; 1&nbsp;000&nbsp;zł netto:</strong>{' '}
                wyrejestrowanie <span className="font-mono">ZUS ZWUA</span> + ponowne zgłoszenie do
                zdrowotnej <span className="font-mono">ZUS ZZA</span> z{' '}
                <strong>kodem bazowym</strong> — składka zdrowotna jest należna.
              </li>
              <li>
                – <strong>Pełne miesiące z zasiłkiem ≤ 1&nbsp;000&nbsp;zł netto:</strong>{' '}
                <span className="font-mono">ZUS ZWUA</span> +{' '}
                <span className="font-mono">ZUS ZZA</span> z kodem{' '}
                <strong className="font-mono">05 80</strong> (JDG) albo{' '}
                <strong className="font-mono">05 81</strong> (osoba współpracująca — Załącznik nr 24
                rozp. Dz.U. 2026 poz. 518); na mocy <strong>art. 82 ust. 9a</strong> ustawy
                zdrowotnej w <span className="font-mono">DRA</span>/<span className="font-mono">RCA</span>{' '}
                składka zdrowotna wynosi <strong>0,00&nbsp;zł</strong>.
              </li>
              <li>
                – <strong>Alert dla kodów 05 70 i 05 90:</strong> przy ZUS preferencyjnym / Małym ZUS
                Plus wypłata netto często oscyluje wokół 1&nbsp;000&nbsp;zł (zależnie od liczby dni
                28–31 i dopłaty) — co miesiąc weryfikuj w <span className="font-mono">DRA</span>/
                <span className="font-mono">RCA</span> prawo do kodu{' '}
                <span className="font-mono">05 80</span> / <span className="font-mono">05 81</span>.
              </li>
            </ul>
          </li>
        </ul>
        <p className="mt-3 border-t border-[#E1E6EF] pt-2.5 text-xs leading-relaxed text-[#525B66]">
          <strong className="font-semibold text-[#1C244B]">
            Uzupełniający urlop macierzyński (od 19 marca 2025 r., art. 180² KP):
          </strong>{' '}
          rodzicom wcześniaków lub dzieci hospitalizowanych po porodzie przysługuje dodatkowo do 8
          albo 15 tygodni zasiłku w stawce 100% podstawy — kalkulator nie dolicza tego okresu
          automatycznie.
        </p>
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
            className="inline-flex min-h-[44px] items-center gap-2 border border-[#E1E6EF] bg-white px-3.5 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Przypadki szczególne</span>
            <span
              data-testid="results-special-cases-count"
              className={`border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                drawerCounts.specialCases > 0
                  ? 'border-[#0141E4]/35 bg-[#EEF3FF] text-[#0141E4]'
                  : 'border-[#E1E6EF] bg-[#F3F5F8] text-[#525B66]'
              }`}
            >
              {formatDrawerExceptionLabel(drawerCounts.specialCases)}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onOpenDrawer('leaveTax')}
            className="inline-flex min-h-[44px] items-center gap-2 border border-[#E1E6EF] bg-white px-3.5 py-2 text-xs font-medium text-[#1C244B] hover:border-[#0141E4] hover:text-[#0141E4]"
          >
            <span>Urlopy i PIT</span>
            <span
              data-testid="results-leave-tax-count"
              className={`border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                drawerCounts.leaveTax > 0
                  ? 'border-[#0141E4]/35 bg-[#EEF3FF] text-[#0141E4]'
                  : 'border-[#E1E6EF] bg-[#F3F5F8] text-[#525B66]'
              }`}
            >
              {formatDrawerExceptionLabel(drawerCounts.leaveTax)}
            </span>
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
          <span role="status" aria-live="polite" className="sr-only">
            {copied ? 'Skopiowano raport tekstowy do schowka.' : ''}
          </span>
          <button
            type="button"
            onClick={handlePrintReport}
            className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#1C244B] bg-[#1C244B] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-[#0141E4] hover:bg-[#0141E4]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Generuj raport PDF / Drukuj ({activeShortLabel})
          </button>
        </div>
      </section>

      {/* Nota informacyjna / zastrzeżenie prawne */}
      <p
        data-testid="step4-legal-disclaimer"
        className="border border-[#E1E6EF] bg-white px-4 py-3 text-[11px] leading-relaxed text-[#525B66]"
      >
        <strong className="font-semibold text-[#1C244B]">Zastrzeżenie informacyjne:</strong>{' '}
        Kalkulacja ma charakter symulacji pomocniczej sporządzonej według stanu prawnego na{' '}
        <strong className="text-[#1C244B]">1 stycznia 2027 r.</strong> (ustawa zasiłkowa t.j. Dz.U.
        2026 poz. 854, Kodeks pracy, ustawa o PIT i rozp. Dz.U. 2026 poz. 1316) na podstawie danych
        wprowadzonych przez użytkownika. Wiążącą wysokość świadczenia ustala Zakład Ubezpieczeń
        Społecznych na podstawie rozliczeń na koncie płatnika i dokumentów złożonych w{' '}
        <strong className="text-[#1C244B]">eZUS</strong> (<span className="font-mono">ZAM</span> /{' '}
        <span className="font-mono">ZAS-53</span>).
      </p>
    </div>
  );
};
