import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  CheckCircle2,
  Copy,
  Download,
  Trash2,
  Upload,
} from 'lucide-react';
import { INSURANCE_CODE_META, formatPLN } from '../utils/maternityCalculator';
import { triggerTextFileDownload } from '../utils/b2bExports';
import {
  SavedScenario,
  buildSavedScenariosBackupJson,
} from '../utils/scenariosStorage';

export interface SavedScenariosDrawerContentProps {
  saveName: string;
  currentMonthlyNet30: number;
  savedScenarios: SavedScenario[];
  onChangeSaveName: (value: string) => void;
  onSaveScenario: (e: React.FormEvent) => void;
  onLoadScenario: (scenario: SavedScenario) => void;
  onDuplicateScenario: (id: string) => void;
  onDeleteScenario: (id: string) => void;
  onImportScenarios: (rawJson: string) => { ok: boolean; message: string };
}

export const SavedScenariosDrawerContent: React.FC<SavedScenariosDrawerContentProps> = ({
  saveName,
  currentMonthlyNet30,
  savedScenarios,
  onChangeSaveName,
  onSaveScenario,
  onLoadScenario,
  onDuplicateScenario,
  onDeleteScenario,
  onImportScenarios,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const handleExportBackup = () => {
    if (savedScenarios.length === 0) return;
    const json = buildSavedScenariosBackupJson(savedScenarios);
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    triggerTextFileDownload(
      json,
      `kalkulator-km-sprawy-${todayIso}.json`,
      'application/json;charset=utf-8'
    );
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text =
        typeof file.text === 'function'
          ? await file.text()
          : await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result ?? ''));
              reader.onerror = () => reject(new Error('Błąd odczytu pliku.'));
              reader.readAsText(file, 'utf-8');
            });
      const outcome = onImportScenarios(text);
      setImportFeedback(outcome);
    } catch {
      setImportFeedback({
        ok: false,
        message: 'Nie udało się odczytać wybranego pliku kopii zapasowej.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={onSaveScenario}
        className="space-y-3 border border-[#E1E6EF] bg-[#F3F5F8] p-4"
      >
        <label
          htmlFor="scenario-name-input"
          className="block font-display text-sm font-semibold text-[#1C244B]"
        >
          Zapisz bieżący scenariusz
        </label>
        <input
          id="scenario-name-input"
          type="text"
          value={saveName}
          onChange={(e) => onChangeSaveName(e.target.value)}
          placeholder="np. Pełny ZUS 0510 — podstawa 6000 zł"
          className="min-h-[44px] w-full border border-[#E1E6EF] bg-white px-3 text-base text-[#1F242E] focus:border-[#0141E4] focus:outline-none sm:text-sm"
        />
        <button
          type="submit"
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#0141E4] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1C244B]"
        >
          <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
          Zapisz wariant ({formatPLN(currentMonthlyNet30, 0)} / mies. netto)
        </button>
      </form>

      <section
        aria-labelledby="scenarios-backup-heading"
        className="space-y-3 border border-[#E1E6EF] bg-white p-4"
      >
        <div>
          <h3
            id="scenarios-backup-heading"
            className="font-display text-sm font-semibold text-[#1C244B]"
          >
            Kopia zapasowa spraw (przenoszenie między komputerami)
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#525B66]">
            Zapisz listę spraw do pliku JSON na dysku lub zaimportuj kopię z innego stanowiska —
            import bezpiecznie scala sprawy bez usuwania bieżącej listy.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleImportFileChange}
          aria-label="Wybierz plik JSON z kopią zapasową spraw"
          className="sr-only"
          data-testid="scenarios-backup-file-input"
        />

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleExportBackup}
            disabled={savedScenarios.length === 0}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border border-[#1C244B] bg-white px-3 py-2 text-xs font-medium text-[#1C244B] transition-colors hover:border-[#0141E4] hover:text-[#0141E4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Eksportuj kopię (JSON)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border border-[#E1E6EF] bg-[#F3F5F8] px-3 py-2 text-xs font-medium text-[#1C244B] transition-colors hover:border-[#0141E4] hover:text-[#0141E4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Importuj kopię (JSON)
          </button>
        </div>

        {importFeedback && (
          <div
            role={importFeedback.ok ? 'status' : 'alert'}
            data-testid="scenarios-import-feedback"
            className={`flex items-start gap-2 border p-3 text-xs leading-relaxed ${
              importFeedback.ok
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                : 'border-red-300 bg-red-50 text-red-900'
            }`}
          >
            {importFeedback.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            )}
            <span>{importFeedback.message}</span>
          </div>
        )}
      </section>

      <div className="space-y-2.5">
        <h3 className="font-display text-sm font-semibold text-[#1C244B]">
          Twoja lista ({savedScenarios.length})
        </h3>
        {savedScenarios.length === 0 ? (
          <p className="border border-[#E1E6EF] bg-white p-4 text-xs text-[#525B66]">
            Nie masz jeszcze zapisanych wariantów. Zapisz bieżące ustawienia powyżej, aby wrócić do
            nich później.
          </p>
        ) : (
          savedScenarios.map((item) => (
            <div
              key={item.id}
              className={`flex gap-3 border border-[#E1E6EF] bg-white p-3.5 ${
                pendingDeleteId === item.id
                  ? 'flex-col sm:flex-row sm:items-center sm:justify-between'
                  : 'items-center justify-between'
              }`}
            >
              <button
                type="button"
                onClick={() => onLoadScenario(item)}
                className="min-h-[44px] min-w-0 flex-1 text-left"
              >
                <span className="block truncate font-display text-sm font-semibold text-[#1C244B] hover:text-[#0141E4]">
                  {item.label}
                </span>
                {item.caseReference && (
                  <span className="mt-0.5 block truncate text-[11px] text-[#1C244B]">
                    Sprawa: {item.caseReference}
                  </span>
                )}
                <span className="mt-0.5 block text-xs text-[#525B66]">
                  Kod {INSURANCE_CODE_META[item.input.insuranceCode].codeLabel} ·{' '}
                  <span className="font-mono tabular-nums text-[#0141E4]">
                    {formatPLN(item.summary.phase1MonthlyNet30)}/mies.
                  </span>{' '}
                  · łącznie{' '}
                  <span className="font-mono tabular-nums">
                    {formatPLN(item.summary.totalPrimaryNet, 0)}
                  </span>
                </span>
              </button>

              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                {pendingDeleteId === item.id ? (
                  <div
                    role="group"
                    aria-label={`Potwierdzenie usunięcia wariantu ${item.label}`}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    <span className="text-xs font-medium text-red-700">Usunąć?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteScenario(item.id);
                        setPendingDeleteId(null);
                      }}
                      aria-label={`Potwierdź usunięcie wariantu ${item.label}`}
                      className="inline-flex min-h-[44px] items-center justify-center border border-red-600 bg-red-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                    >
                      Tak
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(null)}
                      aria-label={`Anuluj usunięcie wariantu ${item.label}`}
                      className="inline-flex min-h-[44px] items-center justify-center border border-[#E1E6EF] bg-white px-3 text-xs font-medium text-[#1C244B] transition-colors hover:border-[#0141E4] hover:text-[#0141E4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
                    >
                      Anuluj
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingDeleteId(null);
                        onDuplicateScenario(item.id);
                      }}
                      aria-label={`Duplikuj wariant ${item.label}`}
                      title="Duplikuj wariant"
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#E1E6EF] text-[#525B66] transition-colors hover:border-[#0141E4] hover:text-[#0141E4]"
                    >
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(item.id)}
                      aria-label={`Usuń wariant ${item.label}`}
                      title="Usuń wariant"
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#E1E6EF] text-[#525B66] transition-colors hover:border-red-600 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
