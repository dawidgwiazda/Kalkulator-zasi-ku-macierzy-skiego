import React from 'react';
import {
  CalculationResult,
  SurveyCalculatorInput,
  formatPLN,
  formatPolishDate,
  formatShortPolishDate,
  round2,
} from '../../utils/maternityCalculator';
import { sumScheduleRows } from '../../utils/scheduleSummary';
import { buildZusDocumentsChecklist } from '../../utils/zusDocuments';

interface ReportScheduleAndDocsProps {
  input: SurveyCalculatorInput;
  result: CalculationResult;
}

export const ReportScheduleAndDocs: React.FC<ReportScheduleAndDocsProps> = ({
  input,
  result,
}) => {
  const { selected, durations, milestones, resignationEqualization, l4 } = result;
  const rows = selected.schedule;
  const activeVariantLabel =
    selected.variant === 'flat815'
      ? 'Wariant 81,5% przez cały okres'
      : 'Wariant 100% macierzyński + 70% rodzicielski';

  const showTopUpCol = selected.appliedMinimumTopUp || rows.some((row) => row.topUp > 0);
  const totals = sumScheduleRows(rows);
  const hasSecondParent = rows.some((r) => r.includesSecondParent || r.phase === 'secondParent');
  const isResigned = resignationEqualization.enabled;
  const noSicknessInsurance =
    !result.basis.eligibleForMaternityZus && !result.basis.blockedByDebt;
  const effectiveScheduleTotalNet = isResigned
    ? hasSecondParent
      ? round2(totals.net + resignationEqualization.netDifferenceAfterTopUp)
      : resignationEqualization.effectiveTotalNetAfterResignation
    : totals.net;

  const requiredDocs = buildZusDocumentsChecklist(input, result).filter((item) => item.appliesNow);

  const deadline21Label =
    input.leaveBasisType === 'birth'
      ? 'Termin złożenia wniosku o 81,5% (21 dni po porodzie)'
      : 'Termin złożenia wniosku o 81,5% (21 dni po przyjęciu dziecka)';

  const hasFullMonthUnder1000 = rows.some(
    (row) => !row.isResigned && row.days === row.daysInMonth && row.net > 0 && row.net <= 1000
  );
  const highlightMoment1 =
    input.insuranceCode === '0570' ||
    input.insuranceCode === '0590' ||
    hasFullMonthUnder1000;
  const showMoment5 = l4.planned || input.l4TitleEndedBeforeEvent;
  const showMoment6 =
    input.otherTitleMonthlyMaternityNet > 0 ||
    input.selectedVariants.secondParent9Weeks ||
    isResigned;

  return (
    <div className="space-y-4">
      {/* Sekcja 6: Harmonogram wypłat miesiąc po miesiącu */}
      <section>
        <div className="print-section-heading flex items-baseline justify-between gap-2 border-b-2 border-[#1C244B] pb-1">
          <h2 className="font-display text-[13px] font-bold uppercase tracking-wide text-[#1C244B]">
            6. Harmonogram wypłat miesiąc po miesiącu
          </h2>
          <span className="text-[10px] font-medium text-[#525B66]">
            {activeVariantLabel} · {rows.length} mies.
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="mt-2 border border-[#CBD5E1] bg-[#F3F5F8] px-3 py-2 text-[10.5px] text-[#525B66]">
            Brak wypłat zasiłku z ZUS dla bieżących ustawień (sprawdź aktywność dobrowolnego
            ubezpieczenia chorobowego oraz warunek braku zadłużenia ZUS &gt; 1% płacy minimalnej).
          </div>
        ) : (
          <>
            <table className="mt-2 w-full border-collapse border border-[#CBD5E1] text-[10px]">
              <thead>
                <tr className="border-b border-[#1C244B] bg-[#F3F5F8] text-[#1C244B]">
                  <th scope="col" className="px-2 py-1.5 text-left font-semibold">
                    Miesiąc
                  </th>
                  <th scope="col" className="px-2 py-1.5 text-left font-semibold">
                    Etap i stawka
                  </th>
                  <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                    Dni
                  </th>
                  <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                    Brutto
                  </th>
                  <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                    PIT
                  </th>
                  {showTopUpCol && (
                    <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                      Dopłata 1 000 zł
                    </th>
                  )}
                  <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                    Netto
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CBD5E1]">
                {rows.map((row) => {
                  const resigned = Boolean(row.isResigned);
                  return (
                    <tr
                      key={row.monthKey}
                      className={resigned ? 'bg-[#F3F5F8] text-[#525B66]' : 'bg-white'}
                    >
                      <td
                        className={`px-2 py-1 font-medium ${
                          resigned ? 'text-[#525B66]' : 'text-[#1C244B]'
                        }`}
                      >
                        {row.monthLabel}
                      </td>
                      <td className="px-2 py-1 text-[#1F242E]">
                        {resigned ? (
                          <span className="text-[#525B66]">Rodzicielski · Rezygnacja</span>
                        ) : (
                          <>
                            {row.phaseLabel} ·{' '}
                            <span className="font-mono text-[#0141E4]">{row.rateLabel}</span>
                          </>
                        )}
                      </td>
                      <td className="px-2 py-1 text-right font-mono tabular-nums text-[#525B66]">
                        {resigned ? `0/${row.daysInMonth}` : `${row.days}/${row.daysInMonth}`}
                      </td>
                      <td className="px-2 py-1 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatPLN(resigned ? 0 : row.gross)}
                      </td>
                      <td className="px-2 py-1 text-right font-mono tabular-nums whitespace-nowrap text-[#525B66]">
                        {resigned ? formatPLN(0) : `−${formatPLN(row.pit)}`}
                      </td>
                      {showTopUpCol && (
                        <td className="px-2 py-1 text-right font-mono tabular-nums whitespace-nowrap text-[#0141E4]">
                          {!resigned && row.topUp > 0 ? `+${formatPLN(row.topUp)}` : '0,00\u00A0zł'}
                        </td>
                      )}
                      <td
                        className={`px-2 py-1 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          resigned ? 'text-[#525B66]' : 'text-[#1C244B]'
                        }`}
                      >
                        {formatPLN(resigned ? 0 : row.net)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                {isResigned ? (
                  <>
                    <tr className="border-t-2 border-[#1C244B] bg-[#F3F5F8] font-semibold text-[#1C244B]">
                      <td colSpan={2} className="px-2 py-1.5 font-display">
                        Suma wypłat z harmonogramu (
                        {hasSecondParent ? 'macierzyński 81,5% + 9 tyg.' : 'macierzyński 81,5%'})
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums">
                        {totals.days}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatPLN(totals.gross)}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#525B66]">
                        −{formatPLN(totals.pit)}
                      </td>
                      {showTopUpCol && (
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#0141E4]">
                          +{formatPLN(totals.topUp)}
                        </td>
                      )}
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#1C244B]">
                        {formatPLN(totals.net)}
                      </td>
                    </tr>
                    <tr className="border-t border-[#CBD5E1] bg-white text-[#1C244B]">
                      <td colSpan={showTopUpCol ? 6 : 5} className="px-2 py-1.5 text-[#525B66]">
                        + Jednorazowe wyrównanie netto do 100%
                        {resignationEqualization.hadTopUpReconciliation
                          ? ` (po potrąceniu nadpłaty dopłaty 1 000 zł: −${formatPLN(resignationEqualization.topUpReconciliationDeduction)})`
                          : ''}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-emerald-800">
                        +{formatPLN(resignationEqualization.netDifferenceAfterTopUp)}
                      </td>
                    </tr>
                    <tr className="border-t-2 border-[#1C244B] bg-[#F3F5F8] font-bold text-[#1C244B]">
                      <td colSpan={showTopUpCol ? 6 : 5} className="px-2 py-1.5 font-display">
                        Łącznie do otrzymania po rezygnacji
                        {hasSecondParent
                          ? ` (w tym matka: ${formatPLN(resignationEqualization.effectiveTotalNetAfterResignation)})`
                          : ''}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#0141E4]">
                        {formatPLN(effectiveScheduleTotalNet)}
                      </td>
                    </tr>
                  </>
                ) : (
                  <tr className="border-t-2 border-[#1C244B] bg-[#F3F5F8] font-bold text-[#1C244B]">
                    <td className="px-2 py-1.5 font-display">Razem</td>
                    <td className="px-2 py-1.5 font-normal text-[#525B66]">{rows.length} wypłat</td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums">{totals.days}</td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatPLN(totals.gross)}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#525B66]">
                      −{formatPLN(totals.pit)}
                    </td>
                    {showTopUpCol && (
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#0141E4]">
                        +{formatPLN(totals.topUp)}
                      </td>
                    )}
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#0141E4]">
                      {formatPLN(totals.net)}
                    </td>
                  </tr>
                )}
              </tfoot>
            </table>
            {isResigned && (
              <p className="mt-1.5 border border-[#CBD5E1] bg-[#F3E8ED]/60 px-2.5 py-1.5 text-[9.5px] text-[#1C244B] print-avoid-break">
                <strong>Kwota utracona przez rezygnację z urlopu rodzicielskiego:</strong>{' '}
                <strong className="font-mono text-red-700">
                  −{formatPLN(resignationEqualization.forfeitedParentalNet)} netto
                </strong>{' '}
                (brutto {formatPLN(resignationEqualization.forfeitedParentalGross)}).
              </p>
            )}
          </>
        )}
      </section>

      {/* Sekcja 7: Kluczowe daty i wymagane dokumenty ZUS dla JDG */}
      <section className="space-y-2.5">
        <h2 className="print-section-heading border-b-2 border-[#1C244B] pb-1 font-display text-[13px] font-bold uppercase tracking-wide text-[#1C244B]">
          7. Kluczowe daty i wymagane dokumenty ZUS (JDG · eZUS)
        </h2>

        <div className="print-avoid-break grid grid-cols-2 gap-2 text-[10px]">
          <div className="border border-[#CBD5E1] bg-[#F3F5F8] px-2.5 py-1.5">
            <p className="text-[#525B66]">
              Urlop macierzyński ({durations.maternityWeeks} tyg. · {durations.maternityDays} dni)
            </p>
            <p className="mt-0.5 font-mono font-bold text-[#1C244B]">
              {formatShortPolishDate(milestones.maternityStart)} –{' '}
              {formatShortPolishDate(milestones.maternityEnd)}
            </p>
          </div>
          {!noSicknessInsurance ? (
            <div className="border border-[#CBD5E1] bg-[#F3F5F8] px-2.5 py-1.5">
              <p className="text-[#525B66]">{deadline21Label}</p>
              <p className="mt-0.5 font-mono font-bold text-[#0141E4]">
                do {formatPolishDate(milestones.longApplicationDeadline)}
              </p>
            </div>
          ) : (
            <div className="border border-[#CBD5E1] bg-[#F3F5F8] px-2.5 py-1.5">
              <p className="text-[#525B66]">Prawo do zasiłku z JDG</p>
              <p className="mt-0.5 font-mono font-bold text-[#525B66]">
                Brak (brak dobrowolnego chorobowego)
              </p>
            </div>
          )}
          <div className="border border-[#CBD5E1] bg-[#F3F5F8] px-2.5 py-1.5">
            <p className="text-[#525B66]">
              {isResigned
                ? 'Urlop rodzicielski — rezygnacja (0 tyg.)'
                : `Urlop rodzicielski (${durations.primaryParentalWeeks} tyg. · ${durations.primaryParentalDays} dni)`}
            </p>
            <p className="mt-0.5 font-mono font-bold text-[#1C244B]">
              {isResigned
                ? 'Rezygnacja z całej części rodzicielskiej'
                : `${formatShortPolishDate(milestones.parentalStart)} – ${formatShortPolishDate(milestones.parentalEnd)}`}
            </p>
          </div>
          <div className="border border-[#CBD5E1] bg-[#F3F5F8] px-2.5 py-1.5">
            <p className="text-[#525B66]">
              {isResigned
                ? 'Skrócony powrót do działalności (po rezygnacji)'
                : 'Powrót do działalności (dzień po zakończeniu urlopu)'}
            </p>
            <p className="mt-0.5 font-mono font-bold text-[#1C244B]">
              {formatPolishDate(milestones.returnToWorkDate)}
            </p>
          </div>
          {input.selectedVariants.secondParent9Weeks &&
            milestones.secondParentStart &&
            milestones.secondParentEnd && (
              <div className="col-span-2 border border-[#CBD5E1] bg-[#F3F5F8] px-2.5 py-1.5">
                <p className="text-[#525B66]">
                  9 tygodni dla drugiego rodzica (70%, art. 182¹a § 4 KP — orientacyjnie po
                  zakończeniu części głównej)
                </p>
                <p className="mt-0.5 font-mono font-bold text-[#1C244B]">
                  {formatShortPolishDate(milestones.secondParentStart)} –{' '}
                  {formatShortPolishDate(milestones.secondParentEnd)}
                </p>
                {isResigned && (
                  <p className="mt-0.5 text-[9.5px] text-[#525B66]">
                    Niezależnie od rezygnacji matki z rodzicielskiego, 9 tygodni drugiego rodzica
                    pozostaje odrębnym prawem do wykorzystania do końca roku kalendarzowego, w
                    którym dziecko kończy 6 lat.
                  </p>
                )}
              </div>
            )}
        </div>

        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#525B66]">
            Wymagane dokumenty ZUS dla bieżącej sytuacji ({requiredDocs.length})
          </p>
          {requiredDocs.length === 0 ? (
            <p className="border border-[#CBD5E1] bg-[#F3F5F8] px-2.5 py-2 text-[10px] text-[#525B66]">
              Brak wymaganych wniosków zasiłkowych w ZUS (brak aktywnego dobrowolnego ubezpieczenia
              chorobowego w JDG).
            </p>
          ) : (
            <div className="divide-y divide-[#CBD5E1] border border-[#CBD5E1]">
              {requiredDocs.map((doc) => (
                <article key={doc.id} className="print-avoid-break px-2.5 py-1.5 text-[10px]">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-[10.5px] font-bold text-[#1C244B]">
                      {doc.title}
                    </h3>
                    <span className="shrink-0 font-mono text-[9.5px] text-[#525B66]">
                      {doc.reference}
                    </span>
                  </div>
                  {doc.deadline && (
                    <p className="mt-0.5 font-medium text-[#0141E4]">{doc.deadline}</p>
                  )}
                  <p className="mt-0.5 leading-snug text-[#1F242E]">{doc.description}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Sekcja 8 (A4): 6 Momentów dla księgowych — każdy Moment w osobnym print-avoid-break */}
      <section className="space-y-2">
        <h2 className="print-section-heading border-b-2 border-[#1C244B] pb-1 font-display text-[13px] font-bold uppercase tracking-wide text-[#1C244B]">
          8. Wytyczne księgowe dla JDG — Kluczowe Momenty (stan prawny 1.01.2027 r.)
        </h2>

        {/* Moment 1 */}
        <article
          className={`print-avoid-break border px-2.5 py-2 text-[9.5px] leading-snug ${
            highlightMoment1
              ? 'border-2 border-[#1C244B] bg-[#F3F5F8]'
              : 'border-[#CBD5E1] bg-white'
          }`}
        >
          <p className="font-display text-[10px] font-bold text-[#1C244B]">
            Moment 1 — Zgłoszenia ZWUA / ZZA / DRA / RCA oraz składka zdrowotna i kody 05 80 / 05 81
            {highlightMoment1 ? ' [PRIORYTET DLA TEJ SPRAWY]' : ''}
          </p>
          <p className="mt-1 text-[#1F242E]">
            W okresie pobierania zasiłku macierzyńskiego z JDG składki społeczne finansuje budżet
            państwa (<strong>art. 9 ust. 1c</strong> i <strong>art. 16 ust. 8 u.s.u.s.</strong>) —
            płatnik składa wyrejestrowanie <span className="font-mono">ZUS ZWUA</span> i ponowne
            zgłoszenie wyłącznie do ubezpieczenia zdrowotnego <span className="font-mono">ZUS ZZA</span>.
            Dla <strong>miesięcy niepełnych lub wypłaty &gt; 1 000 zł netto</strong> obowiązuje{' '}
            <strong>kod bazowy</strong> (składka zdrowotna należna). Dla{' '}
            <strong>pełnych miesięcy kalendarzowych z zasiłkiem ≤ 1 000 zł netto</strong> stosuje
            się kod <strong className="font-mono">05 80</strong> (JDG) lub{' '}
            <strong className="font-mono">05 81</strong> (osoba współpracująca — Załącznik nr 24
            rozp. <strong>Dz.U. 2026 poz. 518</strong>); na mocy <strong>art. 82 ust. 9a</strong>{' '}
            ustawy zdrowotnej w <span className="font-mono">DRA</span>/<span className="font-mono">RCA</span>{' '}
            składka zdrowotna wynosi <strong>0,00 zł</strong>. Przy kodach{' '}
            <span className="font-mono">05 70</span> i <span className="font-mono">05 90</span>{' '}
            konieczna jest comiesięczna weryfikacja progu 1 000 zł.
          </p>
        </article>

        {/* Moment 2 */}
        <article className="print-avoid-break border border-[#CBD5E1] bg-white px-2.5 py-2 text-[9.5px] leading-snug">
          <p className="font-display text-[10px] font-bold text-[#1C244B]">
            Moment 2 — Wnioski elektroniczne w eZUS (ZAM, ZAS-53, Z-15), brak Z-3b i terminy
          </p>
          <p className="mt-1 text-[#1F242E]">
            Przedsiębiorca składa wnioski w <strong>eZUS (PUE ZUS)</strong> na formularzach{' '}
            <span className="font-mono">ZAM</span>, <span className="font-mono">ZAS-53</span> lub{' '}
            <span className="font-mono">Z-15</span> — bez odrębnego zaświadczenia Z-3b (
            <strong>§ 3 ust. 1 pkt 2</strong> rozp. <strong>Dz.U. 2026 poz. 1316</strong> + komunikat
            eZUS z <strong>13.11.2026 r.</strong>). Nie trzeba składać polskiego odpisu aktu
            urodzenia (<strong>§ 13 ust. 2–4</strong> — ZUS pobiera dane z rejestru), a dokumenty z
            UE/EFTA/CH/UK nie wymagają tłumaczenia (<strong>§ 8, § 14</strong>). Przy pieczy
            zastępczej wystarcza postanowienie sądu o zabezpieczeniu (<strong>§ 16 ust. 2 pkt 1</strong>).
            Terminy: <strong>21 dni</strong> po porodzie/przyjęciu na wniosek o 81,5%, pozostałe
            części najpóźniej przed dniem rozpoczęcia; przedawnienie roszczenia: <strong>6 mies.</strong>{' '}
            (<strong>art. 67 ust. 1</strong> u.z.).
          </p>
        </article>

        {/* Moment 3 */}
        <article className="print-avoid-break border border-[#CBD5E1] bg-white px-2.5 py-2 text-[9.5px] leading-snug">
          <p className="font-display text-[10px] font-bold text-[#1C244B]">
            Moment 3 — Podstawa składek, wakacje składkowe, zadłużenie &gt; 1% i przerwy
          </p>
          <p className="mt-1 text-[#1F242E]">
            Obowiązuje zakaz wstecznego obniżania wyższej zadeklarowanej podstawy składek (
            <strong>art. 18 ust. 8a u.s.u.s.</strong>). W miesiącu <strong>wakacji składkowych</strong>{' '}
            (<strong>art. 17a, 18d u.s.u.s.</strong>, kody <span className="font-mono">05 14</span> /{' '}
            <span className="font-mono">05 74</span> / <span className="font-mono">05 94</span>)
            podstawa nie ulega proporcjonalnemu pomniejszeniu. Saldo zadłużenia{' '}
            <strong>&gt; 1% płacy minimalnej</strong> (<strong>48,06 zł</strong> w 2026 r. /{' '}
            <strong>49,50 zł</strong> w 2027 r., <strong>art. 2a</strong> u.z.) wstrzymuje prawo do
            zasiłku do spłaty w ciągu 6 mies. (wypłata do 60 dni od spłaty —{' '}
            <strong>art. 64 ust. 3</strong>). Miesiące z prowadzeniem JDG &lt; 1/2 miesiąca z powodu
            zasiłku są wyłączane (<strong>art. 50</strong>), przerwa między zasiłkami krótsza niż
            pełny miesiąc kalendarzowy nie przelicza podstawy (<strong>art. 43</strong>). Przy
            zawieszeniu JDG ≤ 30 dni zaliczenie miesięcy do mnożnika 1/12 (art. 48a) warto
            potwierdzić w ZUS.
          </p>
        </article>

        {/* Moment 4 */}
        <article className="print-avoid-break border border-[#CBD5E1] bg-white px-2.5 py-2 text-[9.5px] leading-snug">
          <p className="font-display text-[10px] font-bold text-[#1C244B]">
            Moment 4 — Opodatkowanie PIT zasiłków, formularz ZPZ-1 i zakres ulgi 0% PIT
          </p>
          <p className="mt-1 text-[#1F242E]">
            Zasiłki z ZUS stanowią przychód z innych źródeł (<strong>art. 20</strong> PIT)
            rozliczany według skali <strong>12% / 32%</strong> niezależnie od ryczałtu czy podatku
            liniowego na JDG. Domyślnie ZUS pobiera <strong>12%</strong> bez kwoty zmniejszającej (
            <strong>art. 34 ust. 3</strong> PIT). Na formularzu{' '}
            <strong className="font-mono">ZPZ-1</strong> (<strong>art. 31b</strong> PIT) można
            wnioskować o 1/12 (300 zł), 1/24 (150 zł) lub 1/36 (100 zł) przy łącznym limicie{' '}
            <strong>300 zł/mies.</strong> ze wszystkich źródeł (art. 31b ust. 5). Ulga{' '}
            <strong>0% PIT</strong> (limit <strong>85 528 zł</strong>) dotyczy{' '}
            <strong>wyłącznie zasiłku macierzyńskiego</strong> (NIE zasiłku chorobowego L4; w ZUS
            wprost pkt 148 na podstawie <strong>art. 34 ust. 4b</strong> PIT). Podwyższenie do 1 000
            zł netto jest wolne od PIT.
          </p>
        </article>

        {/* Moment 5 — warunkowy */}
        {showMoment5 && (
          <article className="print-avoid-break border border-[#CBD5E1] bg-white px-2.5 py-2 text-[9.5px] leading-snug">
            <p className="font-display text-[10px] font-bold text-[#1C244B]">
              Moment 5 — Zasiłek chorobowy L4 w ciąży (reforma 2026/2027 i okres po ustaniu tytułu)
            </p>
            <p className="mt-1 text-[#1F242E]">
              Podczas L4 zakazana jest praca zarobkowa z ustawowym wyjątkiem{' '}
              <strong>czynności incydentalnych</strong> (<strong>art. 17 ust. 1a–1b</strong> u.z.).
              Od <strong>1.01.2027 r.</strong> przy wielu tytułach dopuszczalne jest{' '}
              <strong>wybiórcze L4</strong> (<strong>art. 17 ust. 1d–1e</strong>). Obowiązuje{' '}
              <strong>jeden okres zasiłkowy</strong> (<strong>art. 9 ust. 4</strong>), termin{' '}
              <strong>3 dni</strong> na zmianę adresu pobytu (<strong>art. 59 ust. 5e</strong>) oraz{' '}
              <strong>7 dni</strong> na zastrzeżenia do protokołu kontroli ZUS (
              <strong>art. 68e ust. 4</strong>). Dla L4 po ustaniu tytułu obowiązuje limit 100%
              przeciętnego wynagrodzenia (<strong>9 317,01 zł</strong> do 28.02.2027 r., art. 46),
              natomiast w ciąży nie stosuje się skróconego limitu 91 dni po ustaniu tytułu (
              <strong>art. 8 ust. 2</strong> u.z.).
            </p>
          </article>
        )}

        {/* Moment 6 — warunkowy */}
        {showMoment6 && (
          <article className="print-avoid-break border border-[#CBD5E1] bg-white px-2.5 py-2 text-[9.5px] leading-snug">
            <p className="font-display text-[10px] font-bold text-[#1C244B]">
              Moment 6 — Zbieg tytułów, 9 tygodni drugiego rodzica i wyrównanie po rezygnacji
            </p>
            <p className="mt-1 text-[#1F242E]">
              Przy zbiegu tytułów ubezpieczony informuje płatników o równoległych zasiłkach, a
              podwyższenie do 1 000 zł ustala i wypłaca ZUS (<strong>art. 62 ust. 4 i 6</strong> u.z.,{' '}
              <strong>§ 28</strong> rozp. Dz.U. 2026 poz. 1316). Dla nieprzenoszalnych 9 tygodni
              drugiego rodzica próg <strong>1 000 zł</strong> netto ustalany jest odrębnie (pomocniczo{' '}
              <strong>pkt 190</strong> Komentarza ZUS). Przy rezygnacji z całego urlopu
              rodzicielskiego w wariancie 81,5% jednorazowe wyrównanie do 100% (
              <strong>art. 31 ust. 4</strong> u.z.) podlega pomniejszeniu o ewentualną nadpłatę
              podwyższenia do 1 000 zł za miesiące macierzyńskiego.
            </p>
          </article>
        )}
      </section>
    </div>
  );
};
