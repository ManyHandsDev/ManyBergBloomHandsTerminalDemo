'use client';

import { useState, useCallback, useEffect, useRef, useMemo, type KeyboardEvent } from 'react';
import { parseCommand } from './commandParser';
import { usePanelStore } from './panelStore';
import { FUNCTION_REGISTRY } from '@/functions/registry';

// Pre-build sorted suggestion entries from the registry
const SUGGESTIONS = Object.values(FUNCTION_REGISTRY)
  .map((e) => ({ code: e.code, name: e.name, domain: e.domain, requiresSecurity: e.requiresSecurity }))
  .sort((a, b) => a.code.localeCompare(b.code));

const MAX_SUGGESTIONS = 8;

export function CommandBar() {
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const historyRef = useRef<string[]>([]);
  const historyIndexRef = useRef(-1);
  const savedInputRef = useRef('');
  const errorTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { activePanelId, loadFunction, loadSecurity } = usePanelStore();

  const showError = useCallback((msg: string) => {
    setError(msg);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => setError(null), 3000);
  }, []);

  // Compute filtered suggestions based on last token of input
  const filtered = useMemo(() => {
    if (!input.trim()) return [];
    // Extract the last whitespace-delimited token for matching
    const tokens = input.trim().split(/\s+/);
    const lastToken = tokens[tokens.length - 1].toUpperCase();
    if (!lastToken) return [];

    return SUGGESTIONS.filter(
      (s) =>
        s.code.startsWith(lastToken) ||
        s.name.toUpperCase().includes(lastToken)
    ).slice(0, MAX_SUGGESTIONS);
  }, [input]);

  // Show suggestions when we have matches
  useEffect(() => {
    setShowSuggestions(filtered.length > 0);
    setSelectedIdx(-1);
  }, [filtered]);

  const applySuggestion = useCallback(
    (code: string) => {
      // Replace the last token with the selected function code
      const tokens = input.trim().split(/\s+/);
      tokens[tokens.length - 1] = code;
      setInput(tokens.join(' ') + ' ');
      setShowSuggestions(false);
      setSelectedIdx(-1);
      inputRef.current?.focus();
    },
    [input]
  );

  const handleSubmit = useCallback(() => {
    // If a suggestion is highlighted, apply it instead of submitting
    if (showSuggestions && selectedIdx >= 0 && selectedIdx < filtered.length) {
      applySuggestion(filtered[selectedIdx].code);
      return;
    }

    if (!input.trim()) return;
    const result = parseCommand(input);

    if (!result.ticker && !result.functionCode) {
      showError(`NOT UNDERSTOOD: ${result.raw}`);
      return;
    }

    if (result.ticker) {
      loadSecurity(activePanelId, result.ticker, result.yellowKey);
    }
    if (result.functionCode) {
      loadFunction(activePanelId, result.functionCode);
    }

    // Push to history (avoid consecutive duplicates)
    const trimmed = input.trim();
    const hist = historyRef.current;
    if (hist.length === 0 || hist[hist.length - 1] !== trimmed) {
      historyRef.current = [...hist, trimmed];
    }
    historyIndexRef.current = -1;

    setInput('');
    setError(null);
    setShowSuggestions(false);
  }, [input, activePanelId, loadFunction, loadSecurity, showError, showSuggestions, selectedIdx, filtered, applySuggestion]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      const history = historyRef.current;

      if (e.key === 'Enter') {
        handleSubmit();
      } else if (e.key === 'Tab' && showSuggestions && filtered.length > 0) {
        e.preventDefault();
        const idx = selectedIdx >= 0 ? selectedIdx : 0;
        applySuggestion(filtered[idx].code);
      } else if (e.key === 'Escape') {
        if (showSuggestions) {
          e.preventDefault();
          e.stopPropagation();
          setShowSuggestions(false);
          setSelectedIdx(-1);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (showSuggestions && filtered.length > 0) {
          setSelectedIdx((prev) => (prev <= 0 ? filtered.length - 1 : prev - 1));
        } else {
          if (history.length === 0) return;
          if (historyIndexRef.current === -1) {
            savedInputRef.current = input;
            historyIndexRef.current = history.length - 1;
          } else if (historyIndexRef.current > 0) {
            historyIndexRef.current--;
          }
          setInput(history[historyIndexRef.current]);
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (showSuggestions && filtered.length > 0) {
          setSelectedIdx((prev) => (prev >= filtered.length - 1 ? -1 : prev + 1));
        } else {
          if (historyIndexRef.current === -1) return;
          if (historyIndexRef.current < history.length - 1) {
            historyIndexRef.current++;
            setInput(history[historyIndexRef.current]);
          } else {
            historyIndexRef.current = -1;
            setInput(savedInputRef.current);
          }
        }
      }
    },
    [handleSubmit, input, showSuggestions, filtered, selectedIdx, applySuggestion]
  );

  // Auto-focus on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Global keyboard listener: focus command bar when user starts typing
  useEffect(() => {
    const handleGlobalKeyDown = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement;

      // Escape focuses the command bar, but not when user is in another input
      if (e.key === 'Escape') {
        if (
          (target.tagName === 'INPUT' ||
           target.tagName === 'TEXTAREA' ||
           target.isContentEditable) &&
          target !== inputRef.current
        ) {
          return;
        }
        e.preventDefault();
        inputRef.current?.focus();
        return;
      }

      // Don't intercept if user is already in an input, textarea, or contenteditable
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable
      ) {
        return;
      }

      // Don't intercept modifier-only keys or special keys
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.length !== 1) return; // Only single printable characters

      // Focus the command bar and let the keystroke pass through
      inputRef.current?.focus();
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative flex items-center h-8 bg-bb-bg border-b border-bb-border px-2">
      <span className="text-bb-amber text-xs mr-2 select-none">BLOOMBERG</span>
      <span className="text-bb-bg text-2xs mr-1.5 font-mono font-bold select-none px-1 py-px bg-bb-amber">
        P{activePanelId.replace('panel-', '')}
      </span>
      <div className="relative flex-1">
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => {
            setInput(e.target.value.toUpperCase());
            if (error) setError(null);
            historyIndexRef.current = -1;
          }}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (filtered.length > 0) setShowSuggestions(true);
          }}
          placeholder="Enter command..."
          className="w-full bg-transparent text-bb-green text-sm outline-none placeholder:text-bb-muted-2 font-mono"
          spellCheck={false}
          autoComplete="off"
          role="combobox"
          aria-expanded={showSuggestions}
          aria-autocomplete="list"
          aria-controls="cmd-suggestions"
          aria-activedescendant={showSuggestions && selectedIdx >= 0 && selectedIdx < filtered.length ? `cmd-option-${filtered[selectedIdx].code}` : undefined}
        />

        {/* Autocomplete dropdown */}
        {showSuggestions && filtered.length > 0 && (
          <div
            ref={dropdownRef}
            id="cmd-suggestions"
            role="listbox"
            className="absolute left-0 top-full mt-1 w-80 bg-bb-bg border border-bb-border z-50 shadow-lg max-h-64 overflow-auto"
          >
            {filtered.map((s, i) => (
              <div
                key={s.code}
                id={`cmd-option-${s.code}`}
                role="option"
                aria-selected={i === selectedIdx}
                className={`flex items-center gap-2 px-2 py-1 cursor-pointer text-xs font-mono ${
                  i === selectedIdx ? 'bg-bb-bg-hover' : ''
                } hover:bg-bb-bg-hover`}
                onMouseDown={(e) => {
                  e.preventDefault(); // Prevent input blur
                  applySuggestion(s.code);
                }}
                onMouseEnter={() => setSelectedIdx(i)}
              >
                <span className="text-bb-amber font-medium w-12 shrink-0">{s.code}</span>
                <span className="text-bb-white truncate">{s.name}</span>
                <span className="text-bb-muted-2 ml-auto shrink-0">{s.domain}</span>
              </div>
            ))}
            <div className="px-2 py-0.5 text-2xs text-bb-muted-2 border-t border-bb-border">
              ↑↓ navigate · Tab complete · Esc close
            </div>
          </div>
        )}
      </div>
      {error && (
        <span className="text-bb-red text-xs mr-2 font-mono animate-pulse">{error}</span>
      )}
      <button
        onClick={handleSubmit}
        className="text-bb-amber text-xs ml-2 hover:text-bb-white"
      >
        GO
      </button>
    </div>
  );
}
