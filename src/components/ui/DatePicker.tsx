import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { usePopoverLayer } from '../../hooks/useDialogFocusTrap';
import {
  PICKER_MAX_YEAR,
  PICKER_MIN_YEAR,
  PICKER_YEARS,
  POLISH_MONTHS_FULL,
  POLISH_WEEKDAYS_SHORT,
  PopoverCoords,
  buildCalendarMonthGrid,
  computePopoverPosition,
  formatISOToPolishDate,
  getLocalTodayISO,
  isISODateDisabled,
  parsePolishDateInput,
  resolveInitialDateView,
} from './datePickerUtils';

export interface DatePickerProps {
  id?: string;
  value: string; // YYYY-MM-DD lub ''
  onChange: (isoDate: string) => void;
  onBlur?: (isoDate: string) => void;
  min?: string; // YYYY-MM-DD
  max?: string; // YYYY-MM-DD
  disabled?: boolean;
  allowClear?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  ariaInvalid?: boolean;
  className?: string;
}

const DEFAULT_POPOVER_WIDTH = 336;
const DEFAULT_POPOVER_HEIGHT = 396;

export const DatePicker: React.FC<DatePickerProps> = ({
  id,
  value,
  onChange,
  onBlur,
  min,
  max,
  disabled = false,
  allowClear = false,
  placeholder = 'DD.MM.RRRR',
  ariaLabel,
  ariaInvalid = false,
  className = '',
}) => {
  const generatedId = useId();
  const errorId = `${id ?? generatedId}-format-error`;
  const popoverId = `${id ?? generatedId}-popover`;

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const isInputFocusedRef = useRef(false);

  const [draft, setDraft] = useState<string>(() => formatISOToPolishDate(value));
  const [formatError, setFormatError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const [viewYear, setViewYear] = useState<number>(
    () => resolveInitialDateView({ value, min, max }).year
  );
  const [viewMonth, setViewMonth] = useState<number>(
    () => resolveInitialDateView({ value, min, max }).month
  );
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const todayISO = useMemo(() => getLocalTodayISO(), []);
  const todayDisabled = useMemo(
    () => isISODateDisabled(todayISO, min, max),
    [todayISO, min, max]
  );

  // Synchronizuj wyświetlany tekst z wartością zewnętrzną (np. Storno / wczytanie scenariusza / wybór z kalendarza)
  useEffect(() => {
    const formatted = formatISOToPolishDate(value);
    if (isInputFocusedRef.current) {
      const parsedDraft = parsePolishDateInput(draft);
      if (parsedDraft.ok && parsedDraft.iso === value) {
        return;
      }
      if (draft.trim() === '' && value === '') {
        return;
      }
    }
    setDraft(formatted);
    setFormatError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const closePopover = useCallback(() => {
    setOpen(false);
  }, []);

  usePopoverLayer(open, closePopover);

  const openPopover = useCallback(() => {
    if (disabled) return;
    const initial = resolveInitialDateView({ value, min, max, todayISO });
    setViewYear(initial.year);
    setViewMonth(initial.month);
    setOpen(true);
  }, [disabled, value, min, max, todayISO]);

  const updatePosition = useCallback(() => {
    if (!wrapperRef.current || typeof window === 'undefined') return;
    const rect = wrapperRef.current.getBoundingClientRect();
    const popEl = popoverRef.current;
    const maxAllowedWidth = Math.max(260, window.innerWidth - 16);
    const popoverWidth = Math.min(popEl?.offsetWidth || DEFAULT_POPOVER_WIDTH, maxAllowedWidth);
    const popoverHeight = popEl?.offsetHeight || DEFAULT_POPOVER_HEIGHT;

    setCoords(
      computePopoverPosition({
        anchorRect: rect,
        popoverWidth,
        popoverHeight,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      })
    );
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const rafId = window.requestAnimationFrame(updatePosition);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, updatePosition, viewYear, viewMonth]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (wrapperRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleReposition = () => {
      updatePosition();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  const calendarCells = useMemo(
    () => buildCalendarMonthGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const commitDraftOnBlur = useCallback(
    (rawDraft: string) => {
      const trimmed = rawDraft.trim();
      if (!trimmed) {
        setFormatError(null);
        setDraft('');
        if (value !== '') {
          onChange('');
        }
        onBlur?.('');
        return;
      }

      const parsed = parsePolishDateInput(trimmed);
      if (parsed.ok) {
        setFormatError(null);
        setDraft(formatISOToPolishDate(parsed.iso));
        if (parsed.iso !== value) {
          onChange(parsed.iso);
        }
        onBlur?.(parsed.iso);
      } else if (parsed.reason === 'range') {
        setFormatError(`Rok musi mieścić się w zakresie ${PICKER_MIN_YEAR}–${PICKER_MAX_YEAR}.`);
      } else {
        setFormatError('Wpisz poprawną datę w formacie DD.MM.RRRR (np. 15.10.2026).');
      }
    },
    [value, onChange, onBlur]
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextRaw = e.target.value;
    setDraft(nextRaw);

    const trimmed = nextRaw.trim();
    if (!trimmed) {
      setFormatError(null);
      if (value !== '') {
        onChange('');
      }
      return;
    }

    const parsed = parsePolishDateInput(trimmed);
    if (parsed.ok) {
      setFormatError(null);
      if (parsed.iso !== value) {
        onChange(parsed.iso);
      }
      setViewYear(Number(parsed.iso.slice(0, 4)));
      setViewMonth(Number(parsed.iso.slice(5, 7)));
    }
  };

  const handleInputBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    isInputFocusedRef.current = false;
    const related = e.relatedTarget as Node | null;
    if (related && (popoverRef.current?.contains(related) || wrapperRef.current?.contains(related))) {
      return;
    }
    commitDraftOnBlur(draft);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && !open && !disabled) {
      e.preventDefault();
      openPopover();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      commitDraftOnBlur(draft);
      setOpen(false);
    }
  };

  const handleSelectDay = (iso: string) => {
    if (isISODateDisabled(iso, min, max)) return;
    setFormatError(null);
    setDraft(formatISOToPolishDate(iso));
    onChange(iso);
    onBlur?.(iso);
    setOpen(false);
    inputRef.current?.focus();
  };

  const handleClear = () => {
    setFormatError(null);
    setDraft('');
    onChange('');
    onBlur?.('');
    setOpen(false);
    inputRef.current?.focus();
  };

  const canGoPrevMonth = !(viewYear === PICKER_MIN_YEAR && viewMonth === 1);
  const canGoNextMonth = !(viewYear === PICKER_MAX_YEAR && viewMonth === 12);

  const handlePrevMonth = () => {
    if (!canGoPrevMonth) return;
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => Math.max(PICKER_MIN_YEAR, y - 1));
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (!canGoNextMonth) return;
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => Math.min(PICKER_MAX_YEAR, y + 1));
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const isInvalid = Boolean(ariaInvalid || formatError);

  return (
    <div className={className}>
      <div
        ref={wrapperRef}
        className={`relative flex min-h-[44px] w-full items-center border bg-white transition-colors focus-within:border-[#0141E4] ${
          isInvalid ? 'border-red-500' : 'border-[#E1E6EF]'
        } ${disabled ? 'bg-[#F3F5F8] opacity-65' : ''}`}
      >
        <input
          ref={inputRef}
          id={id}
          type="text"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          value={draft}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-invalid={isInvalid ? 'true' : undefined}
          aria-describedby={formatError ? errorId : undefined}
          aria-expanded={open}
          aria-controls={open ? popoverId : undefined}
          onFocus={() => {
            isInputFocusedRef.current = true;
          }}
          onChange={handleInputChange}
          onBlur={handleInputBlur}
          onKeyDown={handleInputKeyDown}
          className="min-h-[42px] w-full min-w-0 bg-transparent px-3.5 font-mono text-base tabular-nums text-[#1F242E] placeholder:text-[#9AA3B0] focus:outline-none sm:text-sm"
        />

        {allowClear && draft && !disabled && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Wyczyść datę"
            className="inline-flex min-h-[42px] min-w-[38px] shrink-0 items-center justify-center text-[#69727D] transition-colors hover:text-[#1C244B] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0141E4]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          disabled={disabled}
          onClick={() => (open ? closePopover() : openPopover())}
          aria-label={open ? 'Zamknij kalendarz' : 'Otwórz kalendarz'}
          aria-expanded={open}
          aria-controls={open ? popoverId : undefined}
          className={`inline-flex min-h-[42px] min-w-[44px] shrink-0 items-center justify-center border-l border-[#E1E6EF] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0141E4] ${
            open
              ? 'bg-[#1C244B] text-white'
              : 'bg-[#F8FAFC] text-[#1C244B] hover:bg-[#EEF2FF] hover:text-[#0141E4]'
          }`}
        >
          <Calendar className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {formatError && (
        <p id={errorId} role="alert" className="mt-1.5 text-xs font-medium text-red-700">
          {formatError}
        </p>
      )}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            id={popoverId}
            tabIndex={-1}
            role="dialog"
            aria-label="Wybór daty z kalendarza"
            data-picker-popover="true"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={
              coords
                ? { top: `${coords.top}px`, left: `${coords.left}px` }
                : { top: '-9999px', left: '-9999px' }
            }
            className="no-print fixed z-[70] w-[min(344px,calc(100vw-16px))] rounded-xl border border-[#D4DCE8] bg-white p-4 shadow-2xl focus:outline-none"
          >
            {/* Nagłówek: strzałki + szybkie listy Miesiąc i Rok */}
            <div className="flex items-center justify-between gap-1.5 border-b border-[#E1E6EF] pb-3">
              <button
                type="button"
                disabled={!canGoPrevMonth}
                onClick={handlePrevMonth}
                aria-label="Poprzedni miesiąc"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E1E6EF] bg-white text-[#1C244B] transition-colors hover:border-[#0141E4] hover:bg-[#F3F5F8] hover:text-[#0141E4] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <select
                  aria-label="Wybierz miesiąc"
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  className="h-10 min-w-0 flex-1 rounded-lg border border-[#E1E6EF] bg-[#F8FAFC] px-2 text-base font-semibold text-[#1C244B] focus:border-[#0141E4] focus:bg-white focus:outline-none sm:text-sm"
                >
                  {POLISH_MONTHS_FULL.map((name, idx) => (
                    <option key={name} value={idx + 1}>
                      {name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Wybierz rok"
                  value={viewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  className="h-10 w-[88px] shrink-0 rounded-lg border border-[#E1E6EF] bg-[#F8FAFC] px-2 font-mono text-base font-semibold tabular-nums text-[#1C244B] focus:border-[#0141E4] focus:bg-white focus:outline-none sm:w-[84px] sm:text-sm"
                >
                  {PICKER_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                disabled={!canGoNextMonth}
                onClick={handleNextMonth}
                aria-label="Następny miesiąc"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E1E6EF] bg-white text-[#1C244B] transition-colors hover:border-[#0141E4] hover:bg-[#F3F5F8] hover:text-[#0141E4] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Nagłówek dni tygodnia (Pn–Nd) */}
            <div className="mt-3 grid grid-cols-7 gap-1 text-center">
              {POLISH_WEEKDAYS_SHORT.map((dayName) => (
                <div
                  key={dayName}
                  className="py-1 text-xs font-semibold text-[#69727D]"
                >
                  {dayName}
                </div>
              ))}
            </div>

            {/* Siatka dni miesiąca */}
            <div className="mt-1 grid grid-cols-7 gap-1">
              {calendarCells.map((cell) => {
                const isSelected = Boolean(value) && cell.iso === value;
                const isToday = cell.iso === todayISO;
                const isCellDisabled = isISODateDisabled(cell.iso, min, max);

                let cellStyle =
                  'text-[#1C244B] hover:bg-[#EEF2FF] hover:text-[#0141E4]';
                if (isSelected) {
                  cellStyle = 'bg-[#1C244B] text-white font-semibold shadow-sm hover:bg-[#0141E4]';
                } else if (isCellDisabled) {
                  cellStyle = 'text-[#CBD5E1] cursor-not-allowed';
                } else if (isToday) {
                  cellStyle =
                    'border-2 border-[#0141E4] bg-[#F3F5F8] font-semibold text-[#0141E4] hover:bg-[#0141E4] hover:text-white';
                } else if (!cell.inCurrentMonth) {
                  cellStyle = 'text-[#9AA3B0] hover:bg-[#F3F5F8] hover:text-[#1C244B]';
                }

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    disabled={isCellDisabled}
                    onClick={() => handleSelectDay(cell.iso)}
                    aria-label={formatISOToPolishDate(cell.iso)}
                    aria-pressed={isSelected}
                    className={`flex h-10 w-full items-center justify-center rounded-lg font-mono text-sm tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0141E4] ${cellStyle}`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            {/* Stopka z szybkimi akcjami */}
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E1E6EF] pt-3">
              <button
                type="button"
                disabled={todayDisabled}
                onClick={() => handleSelectDay(todayISO)}
                className="inline-flex min-h-[38px] items-center rounded-lg border border-[#E1E6EF] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#1C244B] transition-colors hover:border-[#0141E4] hover:bg-[#EEF2FF] hover:text-[#0141E4] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Dziś ({formatISOToPolishDate(todayISO)})
              </button>

              {allowClear && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex min-h-[38px] items-center rounded-lg px-3 py-1.5 text-xs font-medium text-[#69727D] transition-colors hover:bg-red-50 hover:text-red-700"
                >
                  Wyczyść
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
