import React from 'react';
import { Calendar, CheckSquare, FileText, Info } from 'lucide-react';
import {
  CalculationResult,
  SurveyCalculatorInput,
  formatPolishDate,
  formatShortPolishDate,
} from '../utils/maternityCalculator';

interface ZusDocumentsDrawerProps {
  input: SurveyCalculatorInput;
  result: CalculationResult;
}

interface DocumentChecklistItem {
  id: string;
  title: string;
  reference: string;
  deadline?: string;
  description: string;
  appliesNow: boolean;
}

export const ZusDocumentsDrawer: React.FC<ZusDocumentsDrawerProps> = ({
  input,
  result,
}) => {
  const isAdoption =
    input.leaveBasisType === 'adoption_foster' ||
    input.leaveBasisType === 'adoption_foster_age_limited';
  const hasTopUp = result.selected.appliedMinimumTopUp;

  const items: DocumentChecklistItem[] = [
    {
      id: 'z3b',
      title: 'Zaświadczenie płatnika składek Z-3b (JDG)',
      reference: 'str. 4 (lit. b) · pkt 69',
      deadline: 'Przy pierwszym wniosku o zasiłek (przez PUE ZUS lub papierowo)',
      description:
        'Podstawowy druk składany przez osoby prowadzące działalność pozarolniczą i osoby współpracujące. W przypadku kolejnego, nieprzerwanego zwolnienia L4 wystarczy wypełnić Z-3b tylko do pkt 1 albo złożyć wniosek ZAS-53 / wydruk e-ZLA.',
      appliesNow: true,
    },
    {
      id: 'z10',
      title: 'Oświadczenie Z-10 (po ustaniu tytułu ubezpieczenia)',
      reference: 'str. 4 · pkt 31–33, 52',
      deadline: 'Jednorazowo po ustaniu tytułu ubezpieczenia chorobowego',
      description:
        'Wymagane dodatkowo, jeśli w okresie niezdolności do pracy lub przed zdarzeniem ustał tytuł ubezpieczenia (np. zamknięcie albo zawieszenie działalności). Wyłączenie na wniosek przy dalszym prowadzeniu JDG nie daje zasiłku po ustaniu (pkt 52).',
      appliesNow: input.l4TitleEndedBeforeEvent,
    },
    {
      id: 'l4-b',
      title: 'Zwolnienie lekarskie e-ZLA z kodem „B” (ciąża — 100%)',
      reference: 'pkt 43, 53, 55, 69',
      deadline: input.plannedL4Date
        ? `Planowane L4 od ${formatShortPolishDate(input.plannedL4Date)}`
        : 'Na okres niezdolności do pracy w ciąży',
      description:
        'Podstawą wypłaty 100% zasiłku chorobowego (do 270 dni okresu zasiłkowego) jest e-ZLA z kodem literowym „B” albo odrębne zaświadczenie lekarskie potwierdzające stan ciąży. Postępowanie dla JDG wszczyna Z-3b, ZAS-53 lub wydruk e-ZLA.',
      appliesNow: Boolean(input.plannedL4Date && input.selectedVariants.l4Pregnancy),
    },
    {
      id: 'pre-birth',
      title: 'Zaświadczenie lekarskie o przewidywanej dacie porodu',
      reference: 'pkt 108, 172, 210 ppkt 1',
      deadline: `Przed rozpoczęciem macierzyńskiego (${formatShortPolishDate(result.milestones.maternityStart)})`,
      description:
        'Wymagane na zwykłym druku za okres urlopu macierzyńskiego przypadający przed porodem (maksymalnie do 6 tygodni przed przewidywaną datą porodu).',
      appliesNow:
        input.leaveBasisType === 'birth' && input.maternityWeeksBeforeBirth > 0,
    },
    {
      id: 'birth-cert',
      title: 'Odpis skrócony aktu urodzenia dziecka (lub kopia potwierdzona)',
      reference: 'pkt 210 ppkt 2',
      deadline: `Od dnia porodu (${formatShortPolishDate(input.expectedBirthDate)})`,
      description:
        'Podstawowy dowód do wypłaty zasiłku macierzyńskiego za okres od dnia porodu. Kopia musi być potwierdzona za zgodność z oryginałem przez płatnika składek albo ZUS.',
      appliesNow: !isAdoption,
    },
    {
      id: 'adoption-docs',
      title: 'Dokumenty przysposobienia lub rodziny zastępczej',
      reference: 'pkt 213–214',
      deadline: 'Wraz z wnioskiem o urlop na warunkach macierzyńskiego',
      description:
        'Dla przysposobienia: zaświadczenie sądu opiekuńczego o dacie wniosku (z datą urodzenia dziecka) oraz oświadczenie o dacie przyjęcia. Dla rodziny zastępczej: prawomocne orzeczenie sądu lub umowa ze starostą oraz dokument wieku dziecka (i ew. decyzja o odroczeniu obowiązku szkolnego).',
      appliesNow: isAdoption,
    },
    {
      id: 'wniosek-21dni',
      title: 'Wniosek o pełny zasiłek macierzyński i rodzicielski (stawka 81,5%)',
      reference: 'pkt 171, 172, 181',
      deadline: `Najpóźniej do ${formatPolishDate(result.milestones.longApplicationDeadline)} (21 dni po porodzie/przyjęciu)`,
      description:
        'Złożenie wniosku w terminie 21 dni po porodzie lub przyjęciu dziecka daje stawkę 81,5% za cały okres urlopu macierzyńskiego i rodzicielskiego (poza nieprzenoszalnymi 9 tyg. drugiego rodzica na 70%). Jeśli część macierzyńskiego była przed porodem na 100%, ZUS rozliczy różnicę (pkt 172).',
      appliesNow: input.activeVariant === 'flat815' || input.selectedVariants.flat815,
    },
    {
      id: 'rodzicielski-jdg',
      title: 'Wniosek o urlop rodzicielski dla JDG + oświadczenie o drugim rodzicu',
      reference: 'pkt 140, 229',
      deadline: `Najpóźniej przed ${formatShortPolishDate(result.milestones.parentalStart)} (przed rozpoczęciem korzystania)`,
      description:
        'Przedsiębiorca (JDG) składa wniosek do ZUS przed rozpoczęciem korzystania z zasiłku za okres urlopu rodzicielskiego. Dołącza się oświadczenie o braku zamiaru albo okresie korzystania z rodzicielskiego przez drugiego rodzica. Gdy ostatni dzień terminu przypada na sobotę lub dzień ustawowo wolny od pracy, wniosek złożony następnego dnia niebędącego dniem wolnym uznaje się za złożony w terminie.',
      appliesNow: true,
    },
    {
      id: 'za-zyciem',
      title: 'Oświadczenie o posiadaniu zaświadczenia „Za życiem”',
      reference: 'pkt 130, 133, 226',
      deadline: 'Dołączyć do wniosku o zasiłek macierzyński / rodzicielski',
      description:
        'Oświadczenie ubezpieczonego o posiadaniu przez dziecko zaświadczenia z art. 4 ust. 3 ustawy „Za życiem” uprawnia do wyższego wymiaru urlopu rodzicielskiego (65 tyg. na 1 dziecko lub 67 tyg. przy porodzie mnogim).',
      appliesNow: input.zaZyciem,
    },
    {
      id: 'rezygnacja',
      title: 'Pisemny wniosek o rezygnację z rodzicielskiego i wyrównanie do 100%',
      reference: 'pkt 153, 174–176, 232',
      deadline: 'Najpóźniej przed terminem rezygnacji z pobierania zasiłku',
      description:
        'Wniosek zawiera datę rezygnacji, żądanie jednorazowego wyrównania macierzyńskiego z 81,5% do 100% oraz oświadczenie, czy ubezpieczony ojciec dziecka będzie korzystał z urlopu rodzicielskiego za ten okres (warunek: 0 dni rodzicielskiego wykorzystanych w 1. roku życia dziecka).',
      appliesNow: input.resignFullParental && input.activeVariant === 'flat815',
    },
    {
      id: 'zbieg-1000',
      title: 'Oświadczenie o zbiegu tytułów przy podwyższeniu do 1.000 zł',
      reference: 'pkt 193, 204–206, 236',
      deadline: 'W miesiącach z dopłatą do 1.000 zł netto',
      description:
        'Podwyższenie do 1.000 zł netto ZUS wypłaca z urzędu bez wniosku (pkt 204), ale przy równoległym tytule ubezpieczenia wymagane jest oświadczenie o zbiegu tytułów i zaświadczenia pozostałych płatników o miesięcznej kwocie netto zasiłku.',
      appliesNow: hasTopUp || input.otherTitleMonthlyMaternityNet > 0,
    },
    {
      id: 'ojcowski',
      title: 'Wniosek o zasiłek za urlop ojcowski (2 tygodnie — JDG)',
      reference: 'pkt 161–164, 167, 239–240',
      deadline: 'Przed rozpoczęciem korzystania (do 12 mies. życia dziecka)',
      description:
        'Wniosek wskazujący datę rozpoczęcia urlopu, skrócony akt urodzenia (lub postanowienie o przysposobieniu) oraz oświadczenie, czy zasiłek ojcowski nie został pobrany z innego tytułu.',
      appliesNow: input.includePaternity2Weeks,
    },
  ];

  const activeItems = items.filter((item) => item.appliesNow);
  const optionalItems = items.filter((item) => !item.appliesNow);

  return (
    <div className="space-y-6">
      <div className="border border-[#E1E6EF] bg-[#F3F5F8] p-4">
        <div className="flex items-start gap-3">
          <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
          <div className="text-sm leading-relaxed text-[#1F242E]">
            <p className="font-medium text-[#1C244B]">
              Najważniejsze terminy dla Twojej sytuacji (JDG)
            </p>
            <p className="mt-1 text-[#69727D]">
              {(input.activeVariant === 'flat815' || input.selectedVariants.flat815) && (
                <>
                  Wniosek o stawkę 81,5%: do{' '}
                  <strong className="font-mono text-[#1C244B] tabular-nums">
                    {formatShortPolishDate(result.milestones.longApplicationDeadline)}
                  </strong>{' '}
                  ·{' '}
                </>
              )}
              Wniosek o rodzicielski: przed{' '}
              <strong className="font-mono text-[#1C244B] tabular-nums">
                {formatShortPolishDate(result.milestones.parentalStart)}
              </strong>
              .
            </p>
          </div>
        </div>
      </div>

      <section aria-labelledby="active-docs-heading">
        <div className="mb-3 flex items-center gap-2">
          <CheckSquare className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
          <h3 id="active-docs-heading" className="font-display text-base font-semibold text-[#1C244B]">
            Wymagane w Twoim wariancie ({activeItems.length})
          </h3>
        </div>

        <div className="divide-y divide-[#E1E6EF] border border-[#E1E6EF] bg-white">
          {activeItems.map((item) => (
            <article key={item.id} className="p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="font-display text-sm font-semibold text-[#1C244B]">
                  {item.title}
                </h4>
                <span className="font-mono text-xs text-[#69727D]">{item.reference}</span>
              </div>
              {item.deadline && (
                <p className="mt-1 text-xs font-medium text-[#0141E4]">{item.deadline}</p>
              )}
              <p className="mt-1.5 text-sm leading-relaxed text-[#1F242E]">
                {item.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      {optionalItems.length > 0 && (
        <section aria-labelledby="other-docs-heading">
          <div className="mb-3 flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#69727D]" aria-hidden="true" />
            <h3 id="other-docs-heading" className="font-display text-sm font-semibold text-[#69727D]">
              Pozostałe sytuacje z Komentarza ZUS ({optionalItems.length})
            </h3>
          </div>

          <div className="divide-y divide-[#E1E6EF] border border-[#E1E6EF] bg-[#F3F5F8]/60">
            {optionalItems.map((item) => (
              <article key={item.id} className="p-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-sm font-medium text-[#1C244B]">{item.title}</h4>
                  <span className="font-mono text-xs text-[#69727D]">{item.reference}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#69727D]">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      <div className="border border-[#E1E6EF] bg-[#F3E8ED]/55 p-4 text-xs leading-relaxed text-[#1F242E]">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1C244B]" aria-hidden="true" />
          <p>
            <strong className="text-[#1C244B]">Ważne dla działalności gospodarczej (pkt 148, 374 ppkt 2b):</strong>{' '}
            Dla osób prowadzących działalność pozarolniczą (JDG) zasiłki ustala i wypłaca wyłącznie ZUS, a zgodnie z pkt 148 nie stosuje się proporcjonalnego zmniejszania zasiłku ani zmiany wymiaru rodzicielskiego. Wszystkie wnioski i oświadczenia można złożyć papierowo albo elektronicznie przez PUE ZUS (str. 4).
          </p>
        </div>
      </div>
    </div>
  );
};
