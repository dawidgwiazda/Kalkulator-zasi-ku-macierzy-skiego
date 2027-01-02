import {
  CalculationResult,
  MonthlyPayoutRow,
  ResignationEqualizationSummary,
  SurveyCalculatorInput,
  addDaysISO,
  isValidISODate,
  round2,
} from './maternityCalculator';
import { sumScheduleRows } from './scheduleSummary';

const UTF8_BOM = '\uFEFF';
const CSV_SEPARATOR = ';';
const CRLF = '\r\n';

/**
 * Formatuje liczbę dziesiętną z polskim przecinkiem bez spacji tysięcy i bez symbolu waluty,
 * dzięki czemu polski Excel rozpoznaje ją bezpośrednio jako liczbę do sumowania.
 */
function formatCsvDecimal(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toFixed(2).replace('.', ',');
}

/**
 * Bezpiecznie escapuje pole tekstowe CSV (separator ';') i neutralizuje
 * potencjalne wstrzykiwanie formuł Excela (CSV formula injection: =, +, -, @, TAB, CR).
 */
function escapeCsvText(raw: string): string {
  let text = String(raw ?? '');
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[;"\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export interface BuildScheduleCsvOptions {
  variantLabel: string;
  includeTopUpColumn?: boolean;
  resignationEqualization?: ResignationEqualizationSummary;
}

/**
 * Generuje harmonogram wypłat zasiłku w formacie CSV gotowym dla polskiego Excela
 * (UTF-8 BOM, separator ';', CRLF, polskie przecinki dziesiętne i wiersz podsumowania Razem).
 */
export function buildScheduleCsv(
  rows: MonthlyPayoutRow[],
  options: BuildScheduleCsvOptions
): string {
  const eq = options.resignationEqualization?.enabled
    ? options.resignationEqualization
    : undefined;

  const includeTopUp =
    options.includeTopUpColumn !== undefined
      ? options.includeTopUpColumn
      : rows.some((row) => row.topUp > 0) || Boolean(eq?.hadTopUpReconciliation);

  const headerCells = [
    'Miesiąc',
    'Etap',
    'Stawka',
    'Dni zasiłku',
    'Dni w miesiącu',
    'Brutto (zł)',
    'Zaliczka PIT (zł)',
    ...(includeTopUp ? ['Dopłata do 1 000 zł (zł)'] : []),
    'Netto (zł)',
  ];

  const lines: string[] = [headerCells.map(escapeCsvText).join(CSV_SEPARATOR)];

  for (const row of rows) {
    const phaseText = row.isResigned ? 'Rodzicielski (Rezygnacja)' : row.phaseLabel;
    const rateText = row.isResigned ? 'Rezygnacja (0%)' : row.rateLabel;
    const cells = [
      escapeCsvText(row.monthLabel),
      escapeCsvText(phaseText),
      escapeCsvText(rateText),
      String(row.days),
      String(row.daysInMonth),
      formatCsvDecimal(row.gross),
      formatCsvDecimal(row.pit),
      ...(includeTopUp ? [formatCsvDecimal(row.topUp)] : []),
      formatCsvDecimal(row.net),
    ];
    lines.push(cells.join(CSV_SEPARATOR));
  }

  const totals = sumScheduleRows(rows);
  const summaryLabel = options.variantLabel
    ? `${options.variantLabel} (${rows.length} mies.)`
    : `${rows.length} mies.`;

  const totalCells = [
    escapeCsvText('Razem'),
    escapeCsvText(summaryLabel),
    '',
    String(totals.days),
    '',
    formatCsvDecimal(totals.gross),
    formatCsvDecimal(totals.pit),
    ...(includeTopUp ? [formatCsvDecimal(totals.topUp)] : []),
    formatCsvDecimal(totals.net),
  ];
  lines.push(totalCells.join(CSV_SEPARATOR));

  if (eq) {
    const hasSecondParent = rows.some((row) => row.includesSecondParent);
    const effectiveGross = round2(totals.gross + eq.grossDifference);
    const effectivePit = round2(totals.pit + eq.estimatedPitOnDifference);
    const effectiveTopUp = Math.max(
      0,
      round2(totals.topUp - eq.topUpReconciliationDeduction)
    );
    const effectiveNet = hasSecondParent
      ? round2(totals.net + eq.netDifferenceAfterTopUp)
      : eq.effectiveTotalNetAfterResignation;

    const eqCells = [
      escapeCsvText('+ Jednorazowe wyrównanie do 100%'),
      escapeCsvText(
        eq.hadTopUpReconciliation
          ? 'Po potrąceniu nadpłaty dopłaty 1 000 zł'
          : 'Wyrównanie za urlop macierzyński'
      ),
      escapeCsvText('100% - 81,5%'),
      '',
      '',
      formatCsvDecimal(eq.grossDifference),
      formatCsvDecimal(eq.estimatedPitOnDifference),
      ...(includeTopUp ? [formatCsvDecimal(-eq.topUpReconciliationDeduction)] : []),
      formatCsvDecimal(eq.netDifferenceAfterTopUp),
    ];
    lines.push(eqCells.join(CSV_SEPARATOR));

    const afterResignationCells = [
      escapeCsvText('Razem po rezygnacji'),
      escapeCsvText(
        hasSecondParent
          ? 'Łącznie po rezygnacji (w tym 9 tyg. 2. rodzica)'
          : 'Łącznie do otrzymania po rezygnacji'
      ),
      '',
      String(totals.days),
      '',
      formatCsvDecimal(effectiveGross),
      formatCsvDecimal(effectivePit),
      ...(includeTopUp ? [formatCsvDecimal(effectiveTopUp)] : []),
      formatCsvDecimal(effectiveNet),
    ];
    lines.push(afterResignationCells.join(CSV_SEPARATOR));

    const forfeitedCells = [
      escapeCsvText('Kwota utracona (rezygnacja z rodzicielskiego)'),
      escapeCsvText('Informacyjnie — nie sumować z wypłatą'),
      '',
      '',
      '',
      formatCsvDecimal(-eq.forfeitedParentalGross),
      '',
      ...(includeTopUp ? [''] : []),
      formatCsvDecimal(-eq.forfeitedParentalNet),
    ];
    lines.push(forfeitedCells.join(CSV_SEPARATOR));
  }

  return `${UTF8_BOM}${lines.join(CRLF)}${CRLF}`;
}

/**
 * Escapuje znaki specjalne pól tekstowych zgodnie z RFC 5545 (\, ;, , oraz nowe linie).
 */
function escapeIcsText(raw: string): string {
  return String(raw ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatIcsDateCompact(isoDate: string): string {
  return isoDate.trim().replace(/-/g, '');
}

function formatIcsUtcStamp(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

export interface BuildZusDeadlinesIcsOptions {
  caseReference?: string;
  nowDate?: Date;
}

interface IcsAllDayEvent {
  uidKey: string;
  dateISO: string;
  summary: string;
  description: string;
}

/**
 * Generuje plik iCalendar (.ics, RFC 5545) z kluczowymi terminami ZUS dla przedsiębiorcy (JDG)
 * oraz przypomnieniem VALARM na 3 dni przed każdym terminem.
 */
export function buildZusDeadlinesIcs(
  input: SurveyCalculatorInput,
  result: CalculationResult,
  options?: BuildZusDeadlinesIcsOptions
): string {
  const cleanCaseRef = options?.caseReference?.trim() ?? '';
  const dtStamp = formatIcsUtcStamp(options?.nowDate ?? new Date());
  const caseSuffix = cleanCaseRef ? ` [Sprawa: ${cleanCaseRef}]` : '';
  const caseDescPrefix = cleanCaseRef ? `Sprawa: ${cleanCaseRef}\n` : '';
  const isResigned = result.resignationEqualization.enabled;
  const noSicknessInsurance =
    !result.basis.eligibleForMaternityZus && !result.basis.blockedByDebt;
  const isBlockedByDebt = result.basis.blockedByDebt;
  const debtNoteSuffix = isBlockedByDebt
    ? '\nUWAGA (zadłużenie ZUS > 1%): wypłata zasiłku jest wstrzymana do czasu spłaty zaległości — ureguluj zadłużenie w ciągu 6 miesięcy od dnia powstania prawa, inaczej prawo do świadczenia ulegnie przedawnieniu (art. 2a ustawy zasiłkowej).'
    : '';

  const events: IcsAllDayEvent[] = [];

  if (!noSicknessInsurance) {
    if (
      (input.activeVariant === 'flat815' || input.selectedVariants.flat815) &&
      isValidISODate(result.milestones.longApplicationDeadline)
    ) {
      const deadlineBasisLabel =
        input.leaveBasisType === 'birth' ? '21 dni po porodzie' : '21 dni po przyjęciu dziecka';
      events.push({
        uidKey: 'deadline-815',
        dateISO: result.milestones.longApplicationDeadline,
        summary: `Termin złożenia wniosku o 81,5% (${deadlineBasisLabel})${caseSuffix}`,
        description: `${caseDescPrefix}Ostateczny termin złożenia wniosku ZAM przez eZUS (PUE ZUS) o pełny zasiłek macierzyński i rodzicielski ze stawką 81,5% (${deadlineBasisLabel}, art. 30a ust. 1 ustawy zasiłkowej). Po tym terminie ZUS stosuje wariant 100% + 70%.${debtNoteSuffix}`,
      });
    }

    if (isValidISODate(result.milestones.parentalStart) && !isResigned) {
      const parentalDeadline = addDaysISO(result.milestones.parentalStart, -1);
      events.push({
        uidKey: 'parental-application',
        dateISO: parentalDeadline,
        summary: `Złożenie wniosku o urlop rodzicielski w ZUS (przed startem)${caseSuffix}`,
        description: `${caseDescPrefix}Wniosek przedsiębiorcy (JDG) o urlop rodzicielski (ZAM przez eZUS / PUE ZUS) wraz z oświadczeniem o drugim rodzicu należy złożyć najpóźniej przed dniem rozpoczęcia urlopu rodzicielskiego (${result.milestones.parentalStart}, art. 29a i art. 61b ustawy zasiłkowej).${debtNoteSuffix}`,
      });
    }

    if (result.l4.planned && isValidISODate(input.plannedL4Date)) {
      events.push({
        uidKey: 'planned-l4-b',
        dateISO: input.plannedL4Date.trim(),
        summary: `Planowane rozpoczęcie L4 w ciąży (e-ZLA z kodem B)${caseSuffix}`,
        description: `${caseDescPrefix}Planowany początek zwolnienia lekarskiego w ciąży (e-ZLA z kodem literowym B — 100% zasiłku chorobowego, limit 270 dni). Pamiętaj o złożeniu wniosku ZAS-53 przez eZUS (PUE ZUS) — bez wycofanego druku Z-3b.${debtNoteSuffix}`,
      });
    }

    if (isValidISODate(result.milestones.returnToWorkDate)) {
      events.push({
        uidKey: 'return-to-jdg',
        dateISO: result.milestones.returnToWorkDate,
        summary: isResigned
          ? `Zakończenie urlopu macierzyńskiego (po rezygnacji z rodzicielskiego) / powrót do JDG${caseSuffix}`
          : `Zakończenie urlopu / powrót do JDG${caseSuffix}`,
        description: isResigned
          ? `${caseDescPrefix}Planowana data zakończenia urlopu macierzyńskiego (po rezygnacji z urlopu rodzicielskiego) i powrotu do rozliczania składek społecznych z JDG — złóż wyrejestrowanie ZWUA i ponowne zgłoszenie ZUA (w tym ew. powrót z kodu 05 80 / 05 81) oraz zweryfikuj deklarację DRA.${debtNoteSuffix}`
          : `${caseDescPrefix}Planowana data zakończenia urlopu rodzicielskiego i powrotu do rozliczania składek społecznych z tytułu prowadzenia JDG — złóż wyrejestrowanie ZWUA i ponowne zgłoszenie ZUA (w tym ew. powrót z kodu 05 80 / 05 81) oraz zweryfikuj deklarację DRA.${debtNoteSuffix}`,
      });
    }
  }

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Jedna z Mam//Kalkulator Macierzynski JDG//PL',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const ev of events) {
    const startCompact = formatIcsDateCompact(ev.dateISO);
    const endCompact = formatIcsDateCompact(addDaysISO(ev.dateISO, 1));
    const uid = `${ev.uidKey}-${startCompact}@jednazmam.pl`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${startCompact}`,
      `DTEND;VALUE=DATE:${endCompact}`,
      `SUMMARY:${escapeIcsText(ev.summary)}`,
      `DESCRIPTION:${escapeIcsText(ev.description)}`,
      'BEGIN:VALARM',
      'TRIGGER:-P3D',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`Przypomnienie (za 3 dni): ${ev.summary}`)}`,
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');

  return `${lines.join(CRLF)}${CRLF}`;
}

const POLISH_DIACRITICS_MAP: Record<string, string> = {
  ą: 'a',
  ć: 'c',
  ę: 'e',
  ł: 'l',
  ń: 'n',
  ó: 'o',
  ś: 's',
  ź: 'z',
  ż: 'z',
};

/**
 * Zamienia dowolny opis sprawy (np. "Sprawa: Anna Kowalska 04/2026") na bezpieczny fragment nazwy pliku.
 */
export function slugifyFilenamePart(raw: string, maxLength = 40): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (ch) => POLISH_DIACRITICS_MAP[ch] ?? ch)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}

/**
 * Pobiera wygenerowany plik tekstowy (CSV, JSON, ICS) po stronie przeglądarki w 100% offline.
 */
export function triggerTextFileDownload(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
