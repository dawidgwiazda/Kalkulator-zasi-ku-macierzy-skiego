import React, { useEffect, useState } from 'react';
import {
  CalculationResult,
  SurveyCalculatorInput,
  formatPLN,
} from '../../utils/maternityCalculator';
import { LEGAL_BASIS_ENTRIES, LEGAL_STATE_DATE } from '../../utils/legalBasisData';
import { ReportInputSummary } from './ReportInputSummary';
import { ReportScheduleAndDocs } from './ReportScheduleAndDocs';
import { ReportSimulationsSection } from './ReportSimulationsSection';
import type { ReportPersonalization } from '../../utils/scenariosStorage';

interface PrintableReportProps {
  input: SurveyCalculatorInput;
  result: CalculationResult;
  personalization?: ReportPersonalization;
}

function formatGeneratedTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}, ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export const PrintableReport: React.FC<PrintableReportProps> = ({
  input,
  result,
  personalization,
}) => {
  const [generatedAt, setGeneratedAt] = useState<string>(() => formatGeneratedTimestamp(new Date()));

  useEffect(() => {
    const handleBeforePrint = () => {
      setGeneratedAt(formatGeneratedTimestamp(new Date()));
    };
    window.addEventListener('beforeprint', handleBeforePrint);
    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
    };
  }, []);

  const referenceYear =
    Number(result.milestones.eventReferenceDate.slice(0, 4)) || new Date().getFullYear();
  const caseReference = personalization?.caseReference?.trim() ?? '';
  const preparerName = personalization?.preparerName?.trim() ?? '';

  const statutesList = LEGAL_BASIS_ENTRIES.filter((e) => e.category === 'statute')
    .map((e) => `${e.title} (${e.citation})`)
    .join('; ');
  const regulationsList = LEGAL_BASIS_ENTRIES.filter((e) => e.category === 'regulation')
    .map((e) => `${e.title} (${e.citation})`)
    .join('; ');
  const announcementsList = LEGAL_BASIS_ENTRIES.filter((e) => e.category === 'announcement')
    .map((e) => `${e.title} (${e.citation})`)
    .join('; ');
  const zusDocsList = LEGAL_BASIS_ENTRIES.filter((e) => e.category === 'zus_document')
    .map((e) => `${e.title} (${e.citation})`)
    .join('; ');

  const isResigned = result.resignationEqualization.enabled;

  return (
    <article
      data-testid="printable-report"
      aria-label="Raport symulacji zasiłku macierzyńskiego i chorobowego (JDG)"
      className="print-report hidden print:block bg-white text-[#1F242E]"
    >
      {/* Nagłówek dokumentu A4 */}
      <header className="print-avoid-break border-b-2 border-[#1C244B] pb-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="font-display text-[10px] font-semibold uppercase tracking-wider text-[#0141E4]">
              Kalkulator Macierzyński · jednazmam.pl · Stan prawny {LEGAL_STATE_DATE}
            </p>
            <h1 className="mt-0.5 font-display text-[17px] font-bold leading-tight text-[#1C244B]">
              Raport symulacji zasiłku macierzyńskiego i chorobowego (JDG)
            </h1>
            <p className="mt-1 text-[10.5px] text-[#525B66]">
              Zastosowana reguła ZUS:{' '}
              <strong className="font-semibold text-[#1C244B]">{result.basis.caseTitle}</strong> ·{' '}
              <span className="inline-block whitespace-nowrap font-mono text-[#0141E4]">
                {result.basis.commentaryPoints}
              </span>
            </p>
            {caseReference && (
              <p
                data-testid="print-case-reference"
                className="mt-0.5 truncate text-[10px] text-[#1C244B]"
              >
                <span className="text-[#525B66]">Symbol / sprawa: </span>
                <strong className="font-semibold">{caseReference}</strong>
              </p>
            )}
          </div>
          <div className="shrink-0 text-right text-[9.5px] text-[#525B66]">
            <p className="uppercase tracking-wide">Wygenerowano</p>
            <p className="mt-0.5 font-mono text-[10.5px] font-semibold text-[#1C244B]">
              {generatedAt}
            </p>
            <p className="mt-0.5 font-medium text-[#1C244B]">Tytuł: JDG (eZUS: ZAM / ZAS-53)</p>
            {preparerName && (
              <p
                data-testid="print-preparer-name"
                className="mt-0.5 max-w-[220px] truncate text-[#1C244B]"
              >
                Sporządził(a): <strong className="font-semibold">{preparerName}</strong>
              </p>
            )}
          </div>
        </div>

        {/* Skrót kluczowych liczb na pierwszej stronie — czytelny także w druku B&W bez grafik w tle */}
        <div className="mt-3 grid grid-cols-4 gap-2 border-2 border-[#1C244B] bg-[#F3F5F8] p-2.5 text-[#1C244B]">
          <div className="border-r border-[#CBD5E1] pr-2">
            <p className="text-[9px] font-medium text-[#525B66]">Podstawa wymiaru (−13,71%)</p>
            <p className="mt-0.5 font-mono text-[12.5px] font-bold tabular-nums text-[#1C244B]">
              {formatPLN(result.basis.allowanceBasis)}
            </p>
          </div>
          <div className="border-r border-[#CBD5E1] pr-2">
            <p className="text-[9px] font-medium text-[#525B66]">Stawka dzienna brutto 100%</p>
            <p className="mt-0.5 font-mono text-[12.5px] font-bold tabular-nums text-[#1C244B]">
              {formatPLN(result.basis.dailyGross100)}
            </p>
          </div>
          <div className="border-r border-[#CBD5E1] pr-2">
            <p className="text-[9px] font-medium text-[#525B66]">
              {result.selected.variant === 'flat815'
                ? 'Netto (30 dni · 81,5%)'
                : 'Netto (30 dni · 100% / 70%)'}
            </p>
            <p className="mt-0.5 font-mono text-[12.5px] font-bold tabular-nums text-[#1C244B]">
              {result.selected.variant === 'flat815'
                ? formatPLN(result.selected.phase1MonthlyNet30)
                : `${formatPLN(result.selected.phase1MonthlyNet30, 0)} / ${formatPLN(
                    result.selected.phase2MonthlyNet30,
                    0
                  )}`}
            </p>
          </div>
          <div>
            <p className="text-[9px] font-medium text-[#525B66]">
              {isResigned
                ? `Łącznie po rezygnacji (${result.durations.maternityWeeks} tyg.)`
                : `Łącznie netto (${result.durations.totalPrimaryWeeks} tyg.)`}
            </p>
            <p className="mt-0.5 font-mono text-[12.5px] font-bold tabular-nums text-[#0141E4]">
              {formatPLN(
                isResigned
                  ? result.resignationEqualization.effectiveTotalNetAfterResignation
                  : result.selected.totalPrimaryNet
              )}
            </p>
          </div>
        </div>
      </header>

      {/* Treść raportu — 7 spójnych sekcji + 6 Momentów dla księgowych */}
      <div className="mt-4 space-y-4">
        <ReportInputSummary input={input} referenceYear={referenceYear} />
        <ReportSimulationsSection input={input} result={result} />
        <ReportScheduleAndDocs input={input} result={result} />
      </div>

      {/* Stopka prawna i metodologiczna — stan prawny 1 stycznia 2027 r. */}
      <footer className="print-avoid-break mt-5 border-t-2 border-[#1C244B] pt-2.5 text-[8.5px] leading-snug text-[#525B66]">
        <p className="font-display text-[9.5px] font-bold text-[#1C244B]">
          Podstawy prawne i nota metodologiczna (stan prawny: {LEGAL_STATE_DATE} · wyłącznie JDG /
          osoby współpracujące 05 11 / wspólnicy 05 43):
        </p>
        <p className="mt-1">
          <strong className="text-[#1C244B]">Ustawy (9 aktów):</strong> {statutesList}.
        </p>
        <p className="mt-1">
          <strong className="text-[#1C244B]">Rozporządzenia wykonawcze (4 akty):</strong>{' '}
          {regulationsList}.
        </p>
        <p className="mt-1">
          <strong className="text-[#1C244B]">Obwieszczenia i komunikaty (3 akty):</strong>{' '}
          {announcementsList}.
        </p>
        <p className="mt-1">
          <strong className="text-[#1C244B]">Dokumenty i wykładnia ZUS:</strong> {zusDocsList}.
        </p>
        <p className="mt-1 border-t border-[#CBD5E1] pt-1">
          Od zadeklarowanej podstawy (w granicach 250% prognozowanego przeciętnego wynagrodzenia)
          odliczane jest 13,71%, stawka dzienna wynosi 1/30 podstawy, zaliczka PIT (domyślnie 12% z
          art. 34 ust. 3 PIT; opcjonalnie kwota zmniejszająca na formularzu ZPZ-1 z art. 31b PIT)
          zaokrąglana jest do pełnych złotych (art. 63 § 1 OP), a podwyższenie zasiłku
          macierzyńskiego do 1 000 zł netto nie podlega PIT (za część miesiąca w górę do 10 gr).
          Wnioski składane są przez eZUS (ZAM / ZAS-53). Raport ma charakter symulacji pomocniczej —
          wiążącą kwotę świadczenia ustala ZUS na podstawie danych na koncie płatnika.
        </p>
      </footer>
    </article>
  );
};
