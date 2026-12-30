import React, { useEffect, useState } from 'react';
import {
  CalculationResult,
  SurveyCalculatorInput,
  formatPLN,
} from '../../utils/maternityCalculator';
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
              Kalkulator Macierzyński · jednazmam.pl
            </p>
            <h1 className="mt-0.5 font-display text-[17px] font-bold leading-tight text-[#1C244B]">
              Raport symulacji zasiłku macierzyńskiego i chorobowego (JDG)
            </h1>
            <p className="mt-1 text-[10.5px] text-[#69727D]">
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
                <span className="text-[#69727D]">Symbol / sprawa: </span>
                <strong className="font-semibold">{caseReference}</strong>
              </p>
            )}
          </div>
          <div className="shrink-0 text-right text-[9.5px] text-[#69727D]">
            <p className="uppercase tracking-wide">Wygenerowano</p>
            <p className="mt-0.5 font-mono text-[10.5px] font-semibold text-[#1C244B]">
              {generatedAt}
            </p>
            <p className="mt-0.5">Tytuł: JDG (druk Z-3b)</p>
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

        {/* Skrót kluczowych liczb na pierwszej stronie */}
        <div className="mt-3 grid grid-cols-4 gap-2 border border-[#1C244B] bg-[#1C244B] p-2.5 text-white">
          <div>
            <p className="text-[9px] text-white/75">Podstawa wymiaru (−13,71%)</p>
            <p className="mt-0.5 font-mono text-[12.5px] font-bold tabular-nums">
              {formatPLN(result.basis.allowanceBasis)}
            </p>
          </div>
          <div>
            <p className="text-[9px] text-white/75">Stawka dzienna brutto 100%</p>
            <p className="mt-0.5 font-mono text-[12.5px] font-bold tabular-nums">
              {formatPLN(result.basis.dailyGross100)}
            </p>
          </div>
          <div>
            <p className="text-[9px] text-white/75">
              {result.selected.variant === 'flat815'
                ? 'Netto (30 dni · 81,5%)'
                : 'Netto (30 dni · 100% / 70%)'}
            </p>
            <p className="mt-0.5 font-mono text-[12.5px] font-bold tabular-nums">
              {result.selected.variant === 'flat815'
                ? formatPLN(result.selected.phase1MonthlyNet30)
                : `${formatPLN(result.selected.phase1MonthlyNet30, 0)} / ${formatPLN(
                    result.selected.phase2MonthlyNet30,
                    0
                  )}`}
            </p>
          </div>
          <div>
            <p className="text-[9px] text-white/75">
              Łącznie netto ({result.durations.totalPrimaryWeeks} tyg.)
            </p>
            <p className="mt-0.5 font-mono text-[12.5px] font-bold tabular-nums text-[#A8C4FF]">
              {formatPLN(result.selected.totalPrimaryNet)}
            </p>
          </div>
        </div>
      </header>

      {/* Treść raportu — 7 spójnych sekcji */}
      <div className="mt-4 space-y-4">
        <ReportInputSummary input={input} referenceYear={referenceYear} />
        <ReportSimulationsSection input={input} result={result} />
        <ReportScheduleAndDocs input={input} result={result} />
      </div>

      {/* Stopka prawna i metodologiczna */}
      <footer className="print-avoid-break mt-5 border-t-2 border-[#1C244B] pt-2.5 text-[9.5px] leading-snug text-[#69727D]">
        <p className="font-semibold text-[#1C244B]">
          Podstawa prawna i nota metodologiczna (wyłącznie JDG — działalność gospodarcza):
        </p>
        <p className="mt-1">
          Wyliczenia sporządzono wyłącznie na podstawie oficjalnego Komentarza ZUS do ustawy z dnia
          25 czerwca 1999 r. o świadczeniach pieniężnych z ubezpieczenia społecznego w razie choroby
          i macierzyństwa (sierpień 2023 r., Załącznik Nr 994800/0200/16/2023) dla osób prowadzących
          pozarolniczą działalność gospodarczą (druk Z-3b, płatnikiem i wypłacającym zawsze ZUS).
          Od każdej zadeklarowanej podstawy (w granicach limitu 250% prognozowanego przeciętnego
          wynagrodzenia) odliczane jest 13,71% z zaokrągleniem do 1 gr, stawka dzienna wynosi 1/30
          podstawy wymiaru, zaliczka PIT zaokrąglana jest do pełnych złotych bez odliczania 1/12
          kwoty zmniejszającej podatek (brak PIT-2 w JDG), a podwyższenie zasiłku macierzyńskiego do
          1 000 zł netto nie podlega opodatkowaniu PIT (za część miesiąca zaokrąglane w górę do
          10 gr, pkt 192 i 208). Od 19 marca 2025 r. rodzicom wcześniaków lub dzieci
          hospitalizowanych po porodzie przysługuje dodatkowo uzupełniający urlop macierzyński do 8
          albo 15 tygodni (100% podstawy), nieuwzględniany automatycznie w harmonogramie. Raport ma
          charakter symulacji informacyjnej — wiążącą kwotę świadczenia ustala ZUS na podstawie
          danych na koncie płatnika.
        </p>
      </footer>
    </article>
  );
};
