import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Delete, Lock, ShieldCheck } from 'lucide-react';
import {
  MAX_FAILED_ATTEMPTS,
  PIN_LENGTH,
  computeFailedAttemptState,
  getRemainingLockoutSeconds,
  sanitizePinInput,
  verifyPin,
} from '../utils/pinAuth';
import { OfflineIndicator } from './PWAInstallButton';

interface PinLockScreenProps {
  onUnlock: () => void;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function PinLockScreen({ onUnlock }: PinLockScreenProps) {
  const [pin, setPin] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntilMs, setLockedUntilMs] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const inputRef = useRef<HTMLInputElement>(null);

  const remainingCooldownSec = getRemainingLockoutSeconds(lockedUntilMs, nowMs);
  const isCoolingDown = remainingCooldownSec > 0;

  const isFinePointerDevice = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: fine)').matches;

  useEffect(() => {
    if (isFinePointerDevice()) {
      inputRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!isCoolingDown) return undefined;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (lockedUntilMs !== null && current >= lockedUntilMs) {
        setLockedUntilMs(null);
        setErrorMessage(null);
        if (isFinePointerDevice()) {
          inputRef.current?.focus();
        }
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [isCoolingDown, lockedUntilMs]);

  const attemptUnlock = (candidatePin: string) => {
    const currentNow = Date.now();
    setNowMs(currentNow);
    if (getRemainingLockoutSeconds(lockedUntilMs, currentNow) > 0) {
      return;
    }

    if (candidatePin.length < PIN_LENGTH) {
      setErrorMessage(`Wpisz pełny ${PIN_LENGTH}-cyfrowy kod PIN.`);
      return;
    }

    if (verifyPin(candidatePin)) {
      setPin('');
      setErrorMessage(null);
      setFailedAttempts(0);
      setLockedUntilMs(null);
      onUnlock();
      return;
    }

    const nextState = computeFailedAttemptState(failedAttempts, currentNow);
    setFailedAttempts(nextState.failedAttempts);
    setLockedUntilMs(nextState.lockedUntilMs);
    setPin('');

    if (nextState.lockedUntilMs !== null) {
      setErrorMessage(
        `Zbyt wiele błędnych prób (${MAX_FAILED_ATTEMPTS}). Odczekaj chwilę przed kolejną próbą.`
      );
    } else {
      const remainingTries = MAX_FAILED_ATTEMPTS - nextState.failedAttempts;
      setErrorMessage(
        `Nieprawidłowy kod PIN. Spróbuj ponownie (pozostało prób: ${remainingTries}).`
      );
    }
    if (isFinePointerDevice()) {
      inputRef.current?.focus();
    }
  };

  const handlePinChange = (nextRawValue: string) => {
    if (isCoolingDown) return;
    const cleaned = sanitizePinInput(nextRawValue);
    setPin(cleaned);
    if (errorMessage) {
      setErrorMessage(null);
    }
    if (cleaned.length === PIN_LENGTH) {
      attemptUnlock(cleaned);
    }
  };

  const handleDigitPress = (digit: string) => {
    if (isCoolingDown || pin.length >= PIN_LENGTH) return;
    handlePinChange(`${pin}${digit}`);
  };

  const handleBackspace = () => {
    if (isCoolingDown || pin.length === 0) return;
    setPin((prev) => prev.slice(0, -1));
    if (errorMessage) setErrorMessage(null);
  };

  const handleClear = () => {
    if (isCoolingDown) return;
    setPin('');
    setErrorMessage(null);
    if (isFinePointerDevice()) {
      inputRef.current?.focus();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    attemptUnlock(pin);
  };

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-[#1F242E] flex flex-col justify-between px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <section
          aria-labelledby="pin-lock-heading"
          className="border border-[#E1E6EF] bg-white shadow-sm"
        >
          {/* Nagłówek karty */}
          <div className="border-b border-[#E1E6EF] bg-[#1C244B] px-6 py-5 text-white">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-[#0141E4] font-display text-sm font-semibold text-white">
                  KM
                </span>
                <div>
                  <h1 id="pin-lock-heading" className="font-display text-base font-semibold leading-tight text-white sm:text-lg">
                    Kalkulator Macierzyński
                  </h1>
                  <p className="text-xs text-[#A8C4FF]">jednazmam.pl · Kod PIN</p>
                </div>
              </div>
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center border border-white/20 bg-white/10 text-white"
              >
                <Lock className="h-4 w-4" />
              </span>
            </div>
          </div>

          {/* Treść formularza PIN */}
          <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
            <div className="space-y-1 text-center">
              <p className="font-display text-sm font-semibold text-[#1C244B]">
                Wprowadź 4-cyfrowy kod PIN
              </p>
              <p className="text-xs text-[#525B66]">
                Aplikacja otworzy się automatycznie po wpisaniu poprawnego kodu.
              </p>
            </div>

            {/* 4 pola kropek PIN z ukrytym, w pełni dostępnym polem input */}
            <div className="relative">
              <label htmlFor="pin-code-input" className="sr-only">
                Kod PIN (4 cyfry)
              </label>
              <input
                ref={inputRef}
                id="pin-code-input"
                data-testid="pin-input"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                maxLength={PIN_LENGTH}
                disabled={isCoolingDown}
                value={pin}
                onChange={(e) => handlePinChange(e.target.value)}
                aria-invalid={errorMessage ? 'true' : 'false'}
                aria-describedby={errorMessage ? 'pin-error-message' : undefined}
                className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 outline-none disabled:cursor-not-allowed"
              />
              <div
                aria-hidden="true"
                className="grid grid-cols-4 gap-3 peer-focus-visible:ring-2 peer-focus-visible:ring-[#0141E4] peer-focus-visible:ring-offset-2"
              >
                {Array.from({ length: PIN_LENGTH }).map((_, index) => {
                  const isFilled = index < pin.length;
                  const isActive = index === pin.length && !isCoolingDown;
                  return (
                    <div
                      key={index}
                      className={`flex h-14 items-center justify-center border bg-[#F3F5F8] transition-colors ${
                        errorMessage
                          ? 'border-[#DC2626] bg-red-50'
                          : isActive
                            ? 'border-2 border-[#0141E4] bg-white shadow-[0_0_0_3px_rgba(1,65,228,0.12)]'
                            : isFilled
                              ? 'border-[#1C244B] bg-white'
                              : 'border-[#E1E6EF]'
                      }`}
                    >
                      {isFilled ? (
                        <span className="h-3.5 w-3.5 rounded-full bg-[#1C244B]" />
                      ) : (
                        <span className="h-1 w-3 bg-[#CBD5E1]" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Komunikat błędu lub odliczania blokady */}
            {(errorMessage || isCoolingDown) && (
              <div
                id="pin-error-message"
                role="alert"
                className="flex items-start gap-2.5 border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <div>
                  {isCoolingDown ? (
                    <p>
                      Zbyt wiele błędnych prób. Odblokowanie klawiatury za{' '}
                      <span className="font-mono font-semibold tabular-nums">
                        {remainingCooldownSec} s
                      </span>
                      .
                    </p>
                  ) : (
                    <p>{errorMessage}</p>
                  )}
                </div>
              </div>
            )}

            {/* Dotykowa klawiatura numeryczna (wygodna w PWA na telefonie) */}
            <div className="grid grid-cols-3 gap-2.5" role="group" aria-label="Klawiatura PIN">
              {KEYPAD_DIGITS.map((digit) => (
                <button
                  key={digit}
                  type="button"
                  disabled={isCoolingDown}
                  onClick={() => handleDigitPress(digit)}
                  className="min-h-[52px] border border-[#E1E6EF] bg-[#F3F5F8] font-mono text-lg font-semibold text-[#1C244B] transition-colors hover:border-[#0141E4] hover:bg-white hover:text-[#0141E4] active:bg-[#E1E6EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4] disabled:opacity-50"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                disabled={isCoolingDown || pin.length === 0}
                onClick={handleClear}
                className="min-h-[52px] border border-[#E1E6EF] bg-white text-xs font-medium text-[#525B66] transition-colors hover:border-[#1C244B] hover:text-[#1C244B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4] disabled:opacity-45"
              >
                Wyczyść
              </button>
              <button
                type="button"
                disabled={isCoolingDown}
                onClick={() => handleDigitPress('0')}
                className="min-h-[52px] border border-[#E1E6EF] bg-[#F3F5F8] font-mono text-lg font-semibold text-[#1C244B] transition-colors hover:border-[#0141E4] hover:bg-white hover:text-[#0141E4] active:bg-[#E1E6EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4] disabled:opacity-50"
              >
                0
              </button>
              <button
                type="button"
                disabled={isCoolingDown || pin.length === 0}
                onClick={handleBackspace}
                aria-label="Usuń ostatnią cyfrę"
                className="inline-flex min-h-[52px] items-center justify-center border border-[#E1E6EF] bg-white text-[#1C244B] transition-colors hover:border-[#1C244B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4] disabled:opacity-45"
              >
                <Delete className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="submit"
              disabled={isCoolingDown || pin.length < PIN_LENGTH}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 bg-[#0141E4] px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-[#1C244B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0141E4] disabled:cursor-not-allowed disabled:bg-[#94A3B8]"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Odblokuj kalkulator</span>
            </button>
          </form>
        </section>

        <p
          data-testid="pin-screen-footer-note"
          className="mt-4 text-center text-[11px] leading-relaxed text-[#525B66]"
        >
          Narzędzie dla biur rachunkowych i księgowych — PIN zabezpiecza dostęp do kalkulatora oraz
          zapisanych spraw na tym urządzeniu. W razie problemu z dostępem skontaktuj się przez{' '}
          <span className="font-medium text-[#1C244B]">jednazmam.pl</span>.
        </p>
      </div>

      <OfflineIndicator />
    </div>
  );
}
