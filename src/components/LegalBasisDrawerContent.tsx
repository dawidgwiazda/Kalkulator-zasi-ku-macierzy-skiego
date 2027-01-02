import React from 'react';
import { ExternalLink, Scale, ShieldCheck } from 'lucide-react';
import {
  LEGAL_BASIS_ENTRIES,
  LEGAL_BASIS_GROUPS,
  LEGAL_STATE_DATE,
} from '../utils/legalBasisData';

export const LegalBasisDrawerContent: React.FC = () => {
  return (
    <div className="space-y-6 text-sm">
      <section className="border border-[#E1E6EF] border-l-4 border-l-[#0141E4] bg-[#F3F5F8] p-4">
        <div className="flex items-start gap-3">
          <Scale className="mt-0.5 h-4 w-4 shrink-0 text-[#0141E4]" aria-hidden="true" />
          <div className="space-y-1.5 text-xs leading-relaxed text-[#1F242E]">
            <p className="font-display text-sm font-semibold text-[#1C244B]">
              Stan prawny na {LEGAL_STATE_DATE} (wyłącznie JDG, kody 05 10 / 05 70 / 05 90 / 05 11 / 05 43)
            </p>
            <p className="text-[#525B66]">
              Hierarchia źródeł: obowiązujące ustawy i rozporządzenia wykonawcze z lat 2024–2026,
              oficjalne wskaźniki ZUS/GUS oraz komunikat eZUS z 13.11.2026 r. mają bezwzględne
              pierwszeństwo przed pomocniczym Komentarzem ZUS z 21.08.2023 r.
            </p>
          </div>
        </div>
      </section>

      {LEGAL_BASIS_GROUPS.map((group) => {
        const entries = LEGAL_BASIS_ENTRIES.filter((entry) => entry.category === group.category);
        return (
          <section key={group.category} aria-labelledby={`legal-group-${group.category}`}>
            <div className="mb-3">
              <h3
                id={`legal-group-${group.category}`}
                className="font-display text-base font-semibold text-[#1C244B]"
              >
                {group.heading}
              </h3>
              <p className="mt-0.5 text-xs text-[#525B66]">{group.description}</p>
            </div>

            {/* Karty mobilne */}
            <div className="space-y-2.5 sm:hidden">
              {entries.map((entry) => (
                <article
                  key={entry.id}
                  className="border border-[#E1E6EF] bg-white p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="border border-[#0141E4]/25 bg-[#F3F5F8] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0141E4]">
                      {entry.citation}
                    </span>
                  </div>
                  <h4 className="mt-2 font-display text-sm font-semibold text-[#1C244B]">
                    {entry.title}
                  </h4>
                  <p className="mt-1.5 leading-relaxed text-[#525B66]">{entry.scope}</p>
                  <a
                    href={entry.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2.5 inline-flex min-h-[44px] items-center gap-1.5 font-mono text-[11px] font-medium text-[#0141E4] underline-offset-2 hover:underline"
                  >
                    <span>{entry.urlLabel}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </article>
              ))}
            </div>

            {/* Tabela desktopowa */}
            <div className="hidden overflow-x-auto border border-[#E1E6EF] bg-white sm:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E1E6EF] bg-[#F3F5F8] text-[11px] font-semibold text-[#1C244B]">
                    <th className="px-3.5 py-2.5">Akt prawny / dokument</th>
                    <th className="w-40 px-3.5 py-2.5">Publikator</th>
                    <th className="px-3.5 py-2.5">Zakres zastosowania w kalkulatorze</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1E6EF]">
                  {entries.map((entry) => (
                    <tr key={entry.id} className="align-top">
                      <td className="px-3.5 py-3 font-medium text-[#1C244B]">
                        <p>{entry.title}</p>
                        <a
                          href={entry.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#0141E4] underline-offset-2 hover:underline"
                        >
                          <span>{entry.urlLabel}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                      </td>
                      <td className="px-3.5 py-3 font-mono text-[11px] font-semibold text-[#1C244B] whitespace-nowrap">
                        {entry.citation}
                      </td>
                      <td className="px-3.5 py-3 leading-relaxed text-[#525B66]">{entry.scope}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      <section className="border border-[#E1E6EF] bg-[#F3E8ED]/55 p-4 text-xs leading-relaxed text-[#1F242E]">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1C244B]" aria-hidden="true" />
          <p>
            <strong className="font-semibold text-[#1C244B]">Uwaga o charakterze kalkulacji:</strong>{' '}
            kalkulator ma charakter informacyjno-symulacyjny dla biur rachunkowych i przedsiębiorców
            (JDG). Ostateczną wysokość zasiłku ustala Zakład Ubezpieczeń Społecznych na podstawie
            danych z konta płatnika w systemie eZUS (PUE ZUS) i złożonych wniosków.
          </p>
        </div>
      </section>
    </div>
  );
};
