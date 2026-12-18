"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface UsePlayerSearchOptions {
  value: string;
  setValue: (name: string) => void;
  onSubmit: (name: string) => void;
  /** The list is drawn bottom to top (it opens above the field), so the arrow keys swap. */
  reversed?: boolean;
}

interface UsePlayerSearchResult {
  suggestions: string[];
  showSuggestions: boolean;
  activeIndex: number;
  setShowSuggestions: (show: boolean) => void;
  handleChange: (newValue: string) => void;
  handleKeyDown: (e: React.KeyboardEvent) => void;
  handleSuggestionPick: (name: string) => void;
  handleFocus: () => void;
  handleBlur: () => void;
}

export function usePlayerSearch({
  value,
  setValue,
  onSubmit,
  reversed = false,
}: UsePlayerSearchOptions): UsePlayerSearchResult {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);

  const fetchSuggestions = useCallback(async (query: string) => {
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }
    try {
      const res = await fetch(
        `/api/players/search?q=${encodeURIComponent(query)}`,
      );
      if (res.ok) {
        const data = (await res.json()) as { names: string[] };
        // Two players can share a name; the list shows names only, so show each once.
        setSuggestions([...new Set(data.names)].slice(0, 8));
        setActiveIndex(-1);
      }
    } catch {
      setSuggestions([]);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(value), 200);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [value, fetchSuggestions]);

  function handleChange(newValue: string) {
    setValue(newValue);
    setShowSuggestions(true);
    setActiveIndex(-1);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    const towardsNext = reversed ? "ArrowUp" : "ArrowDown";
    const towardsPrevious = reversed ? "ArrowDown" : "ArrowUp";
    if (e.key === towardsNext) {
      e.preventDefault();
      // Not inside the state updater: that runs while rendering, and setValue belongs to the parent.
      const next = Math.min(activeIndex + 1, suggestions.length - 1);
      setActiveIndex(next);
      if (suggestions[next]) setValue(suggestions[next]);
      setShowSuggestions(true);
      return;
    }

    if (e.key === towardsPrevious) {
      e.preventDefault();
      const next = Math.max(activeIndex - 1, -1);
      setActiveIndex(next);
      if (next >= 0 && suggestions[next]) setValue(suggestions[next]);
      return;
    }

    if (e.key === "Tab" && showSuggestions && suggestions.length > 0) {
      e.preventDefault();
      const pick = activeIndex >= 0 ? suggestions[activeIndex] : suggestions[0];
      setValue(pick);
      setShowSuggestions(false);
      setActiveIndex(-1);
      return;
    }

    if (e.key === "Enter") {
      if (showSuggestions && activeIndex >= 0 && suggestions[activeIndex]) {
        e.preventDefault();
        const pick = suggestions[activeIndex];
        setShowSuggestions(false);
        setActiveIndex(-1);
        onSubmit(pick);
      } else {
        setShowSuggestions(false);
        onSubmit(value.trim());
      }
      return;
    }

    if (e.key === "Escape") {
      setShowSuggestions(false);
      setActiveIndex(-1);
    }
  }

  function handleSuggestionPick(name: string) {
    setShowSuggestions(false);
    setActiveIndex(-1);
    onSubmit(name);
  }

  function handleFocus() {
    if (suggestions.length > 0) setShowSuggestions(true);
  }

  function handleBlur() {
    setTimeout(() => {
      setShowSuggestions(false);
      setActiveIndex(-1);
    }, 150);
  }

  return {
    suggestions,
    showSuggestions,
    activeIndex,
    setShowSuggestions,
    handleChange,
    handleKeyDown,
    handleSuggestionPick,
    handleFocus,
    handleBlur,
  };
}
