import React, { useId, useRef, useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useDialogFocusTrap } from '../hooks/useDialogFocusTrap';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useDialogFocusTrap({
    open: showGuide,
    containerRef: dialogRef,
    initialFocusRef: closeBtnRef,
    onClose: () => setShowGuide(false),
  });

  if (isInstalled) {
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleAction}
        className="inline-flex min-h-[44px] items-center gap-2 border border-[#1C244B]/20 bg-white px-4 py-2 text-sm font-medium text-[#1C244B] transition-colors hover:border-[#0141E4] hover:text-[#0141E4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4] whitespace-nowrap shrink-0"
      >
        {isInstallable ? (
          <Download className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
        ) : (
          <Smartphone className="h-4 w-4 text-[#0141E4]" aria-hidden="true" />
        )}
        <span>{isInstallable ? 'Zainstaluj aplikację' : 'Dodaj na ekran (PWA)'}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-[#1C244B]/50 backdrop-blur-[2px]"
            onClick={() => setShowGuide(false)}
            aria-hidden="true"
          />
          <div
            ref={dialogRef}
            className="relative z-10 max-h-[88vh] w-full max-w-md overflow-y-auto overscroll-contain border border-[#E1E6EF] bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <h3
                id={titleId}
                className="font-display text-lg font-semibold text-[#1C244B]"
              >
                Instalacja aplikacji na telefonie i komputerze
              </h3>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Zamknij okno instalacji"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center text-[#69727D] hover:text-[#1C244B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#1F242E]">
                <li>
                  1. Stuknij ikonę <strong>Udostępnij</strong> na dolnym pasku Safari.
                </li>
                <li>
                  2. Przewiń listę i wybierz <strong>Do ekranu początkowego</strong>.
                </li>
                <li>
                  3. Zatwierdź nazwę <strong>Kalkulator KM</strong> — aplikacja będzie działać również bez internetu.
                </li>
              </ol>
            ) : (
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#1F242E]">
                <p>
                  Kalkulator działa jako samodzielna aplikacja przeglądarkowa <strong>PWA</strong> (także w trybie offline).
                </p>
                <ol className="space-y-2">
                  <li>
                    <strong>Android / Chrome:</strong> otwórz menu przeglądarki (⋮) i wybierz <em>„Dodaj do ekranu głównego”</em> lub <em>„Zainstaluj aplikację”</em>.
                  </li>
                  <li>
                    <strong>iPhone / iPad (Safari):</strong> kliknij <em>Udostępnij</em> → <em>„Do ekranu początkowego”</em>.
                  </li>
                  <li>
                    <strong>Komputer (Chrome / Edge):</strong> kliknij ikonę instalacji po prawej stronie paska adresu.
                  </li>
                </ol>
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] bg-[#628AEF] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#467FF7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4]"
              >
                Rozumiem
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="no-print fixed bottom-16 left-4 z-50 flex items-center gap-2 border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 shadow-sm md:bottom-4"
    >
      <WifiOff className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
      <span>Tryb offline — kalkulator działa lokalnie z zapisanych danych.</span>
    </div>
  );
};
