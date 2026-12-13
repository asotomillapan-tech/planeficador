import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Loader2, Sparkles, X } from 'lucide-react';
import {
  AUTOCOMPLETE_DEBOUNCE_MS,
  advanceGhostSuggestionOnType,
  applyAutocompleteSuggestion,
  sanitizeAutocompleteSuggestion,
  shouldTriggerAutocomplete,
} from '../utils/autocompleteLogic';

export interface SmartAutocompleteTextareaProps {
  id: string;
  fieldName: string;
  fieldLabel: string;
  value: string;
  onChange: (nextValue: string) => void;
  rows?: number;
  placeholder?: string;
  surfaceVariant?: 'white' | 'soft';
  autocompleteEnabled: boolean;
  geminiAuthorized?: boolean;
  debounceMs?: number;
  modeLabel?: string;
  requestSuggestion: (params: {
    fieldName: string;
    fieldLabel: string;
    currentText: string;
    signal: AbortSignal;
  }) => Promise<string>;
}

export const SmartAutocompleteTextarea: React.FC<SmartAutocompleteTextareaProps> = ({
  id,
  fieldName,
  fieldLabel,
  value,
  onChange,
  rows = 3,
  placeholder,
  surfaceVariant = 'white',
  autocompleteEnabled,
  geminiAuthorized = true,
  debounceMs = AUTOCOMPLETE_DEBOUNCE_MS,
  modeLabel = 'Autocompletado local · 0 tokens',
  requestSuggestion,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const latestValueRef = useRef(value);
  const lastFetchedTextRef = useRef('');

  const [isFocused, setIsFocused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [ghostText, setGhostText] = useState('');

  latestValueRef.current = value;

  const cancelPending = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    return () => {
      cancelPending();
    };
  }, [cancelPending]);

  // Clear ghost text if feature is turned off or authorization is revoked
  useEffect(() => {
    if (!autocompleteEnabled || !geminiAuthorized) {
      cancelPending();
      setGhostText('');
    }
  }, [autocompleteEnabled, geminiAuthorized, cancelPending]);

  const scheduleAutocomplete = useCallback(
    (nextText: string, cursorStart: number | null, cursorEnd: number | null) => {
      cancelPending();

      const canTrigger = shouldTriggerAutocomplete({
        enabled: autocompleteEnabled,
        authorized: geminiAuthorized,
        text: nextText,
        cursorStart,
        cursorEnd,
      });

      if (!canTrigger || nextText === lastFetchedTextRef.current) {
        return;
      }

      timerRef.current = window.setTimeout(async () => {
        timerRef.current = null;
        const el = textareaRef.current;
        if (!el || document.activeElement !== el) return;
        if (latestValueRef.current !== nextText) return;

        const stillValid = shouldTriggerAutocomplete({
          enabled: autocompleteEnabled,
          authorized: geminiAuthorized,
          text: nextText,
          cursorStart: el.selectionStart,
          cursorEnd: el.selectionEnd,
        });
        if (!stillValid) return;

        const controller = new AbortController();
        abortRef.current = controller;
        setIsLoading(true);
        lastFetchedTextRef.current = nextText;

        try {
          const rawCompletion = await requestSuggestion({
            fieldName,
            fieldLabel,
            currentText: nextText,
            signal: controller.signal,
          });
          if (controller.signal.aborted) return;
          if (latestValueRef.current !== nextText) return;
          if (document.activeElement !== textareaRef.current) return;

          const cleaned = sanitizeAutocompleteSuggestion(nextText, rawCompletion);
          setGhostText(cleaned);
        } catch (err: unknown) {
          if ((err as { name?: string })?.name === 'AbortError') return;
          setGhostText('');
        } finally {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        }
      }, debounceMs);
    },
    [autocompleteEnabled, geminiAuthorized, debounceMs, cancelPending, fieldName, fieldLabel, requestSuggestion]
  );

  const acceptSuggestion = useCallback(() => {
    if (!ghostText) return;
    cancelPending();
    const merged = applyAutocompleteSuggestion(latestValueRef.current, ghostText);
    lastFetchedTextRef.current = merged;
    setGhostText('');
    onChange(merged);

    window.requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(merged.length, merged.length);
      }
    });
  }, [ghostText, cancelPending, onChange]);

  const dismissSuggestion = useCallback(() => {
    cancelPending();
    setGhostText('');
  }, [cancelPending]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextText = e.target.value;
    const prevText = value;
    const cursorStart = e.target.selectionStart;
    const cursorEnd = e.target.selectionEnd;

    const remainingGhost = advanceGhostSuggestionOnType(prevText, nextText, ghostText);
    setGhostText(remainingGhost);
    onChange(nextText);

    if (remainingGhost) {
      // User is typing along the active suggestion; no need to re-query yet
      cancelPending();
      return;
    }

    lastFetchedTextRef.current = '';
    scheduleAutocomplete(nextText, cursorStart, cursorEnd);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!ghostText) return;

    if (e.key === 'Tab') {
      e.preventDefault();
      acceptSuggestion();
      return;
    }

    if (e.key === 'ArrowRight') {
      const el = e.currentTarget;
      if (el.selectionStart === value.length && el.selectionEnd === value.length) {
        e.preventDefault();
        acceptSuggestion();
        return;
      }
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      dismissSuggestion();
    }
  };

  const handleSelectOrClick = () => {
    const el = textareaRef.current;
    if (!el) return;
    if (el.selectionStart !== value.length || el.selectionEnd !== value.length) {
      if (ghostText) setGhostText('');
      cancelPending();
    }
  };

  const handleFocus = () => {
    setIsFocused(true);
  };

  const handleBlur = () => {
    setIsFocused(false);
    cancelPending();
    setGhostText('');
  };

  const showOverlay = isFocused && Boolean(ghostText);
  const showFooterBar = isFocused && autocompleteEnabled && geminiAuthorized && (isLoading || Boolean(ghostText));

  const containerSurface =
    surfaceVariant === 'soft'
      ? 'border border-transparent bg-[#F6F7F9] focus-within:border-[#111214] focus-within:bg-white'
      : 'border border-[#ECEEF2] bg-white focus-within:border-[#111214]';

  return (
    <div
      data-testid={`smart-field-${fieldName}`}
      data-has-suggestion={showOverlay ? 'true' : 'false'}
      className={`mt-1 overflow-hidden rounded-2xl transition-colors ${containerSurface}`}
    >
      <div className="max-h-[360px] overflow-y-auto">
        <div className="grid">
          {/* Synchronized mirror layer rendering inline ghost text right after user's typed text */}
          <div
            aria-hidden="true"
            data-testid={`ghost-overlay-${fieldName}`}
            className="col-start-1 row-start-1 pointer-events-none whitespace-pre-wrap break-words p-3.5 text-sm leading-relaxed select-none"
          >
            <span className="text-transparent">{value}</span>
            {showOverlay && (
              <span
                data-testid={`ghost-text-${fieldName}`}
                className="text-[#8E929B] transition-opacity duration-150"
              >
                {ghostText}
              </span>
            )}
            {'\u200b'}
          </div>

          <textarea
            ref={textareaRef}
            id={id}
            rows={rows}
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onSelect={handleSelectOrClick}
            onClick={handleSelectOrClick}
            onFocus={handleFocus}
            onBlur={handleBlur}
            placeholder={placeholder}
            className="col-start-1 row-start-1 relative z-10 block w-full resize-none overflow-hidden bg-transparent p-3.5 text-sm leading-relaxed text-[#111214] placeholder:text-[#9CA3AF] focus:outline-none"
          />
        </div>
      </div>

      {showFooterBar && (
        <div
          data-testid={`autocomplete-bar-${fieldName}`}
          className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F2F5] bg-[#FAFBFD] px-3.5 py-1.5 text-[11px]"
        >
          {isLoading ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-[#6B7280]">
              <Loader2 className="h-3 w-3 animate-spin text-[#7C5DF9]" aria-hidden="true" />
              Preparando sugerencia...
            </span>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 text-[#525866]">
                <Sparkles className="h-3 w-3 shrink-0 text-[#7C5DF9]" aria-hidden="true" />
                <span>{modeLabel}</span>
                <span className="hidden sm:inline">·</span>
                <kbd className="hidden sm:inline-block rounded bg-[#ECEEF2] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#111214]">
                  Tab
                </kbd>
                <span className="hidden sm:inline">o</span>
                <kbd className="hidden sm:inline-block rounded bg-[#ECEEF2] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#111214]">
                  →
                </kbd>
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={acceptSuggestion}
                  className="inline-flex items-center gap-1 rounded-full bg-[#111214] px-2.5 py-0.5 text-[10px] font-bold text-[#E8EE63] hover:bg-[#24262C] transition-colors"
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  Aceptar
                </button>
                <button
                  type="button"
                  aria-label="Descartar sugerencia de autocompletado"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={dismissSuggestion}
                  className="inline-flex items-center gap-0.5 rounded-full bg-[#ECEEF2] px-2 py-0.5 text-[10px] font-semibold text-[#525866] hover:bg-[#E2E5EC] hover:text-[#111214] transition-colors"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                  Esc
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
