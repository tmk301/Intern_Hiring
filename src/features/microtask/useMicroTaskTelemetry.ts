import { useCallback, useEffect, useRef } from "react";
import type React from "react";

export type TelemetryDelta = {
  pasteEventsDelta: number;
  maxPasteCharsDelta: number;
  tabSwitchesDelta: number;
};

export function useMicroTaskTelemetry(enabled: boolean) {
  const pasteEventsRef = useRef(0);
  const maxPasteCharsRef = useRef(0);
  const tabSwitchesRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        tabSwitchesRef.current += 1;
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [enabled]);

  const handlePaste = useCallback(
    (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
      if (!enabled) return;
      const pastedText = event.clipboardData?.getData("text") ?? "";
      pasteEventsRef.current += 1;
      if (pastedText.length > maxPasteCharsRef.current) {
        maxPasteCharsRef.current = pastedText.length;
      }
    },
    [enabled],
  );

  const consumeDeltas = useCallback((): TelemetryDelta => {
    const snapshot: TelemetryDelta = {
      pasteEventsDelta: pasteEventsRef.current,
      maxPasteCharsDelta: maxPasteCharsRef.current,
      tabSwitchesDelta: tabSwitchesRef.current,
    };
    pasteEventsRef.current = 0;
    maxPasteCharsRef.current = 0;
    tabSwitchesRef.current = 0;
    return snapshot;
  }, []);

  const restoreDeltas = useCallback((delta: TelemetryDelta) => {
    pasteEventsRef.current += delta.pasteEventsDelta;
    maxPasteCharsRef.current = Math.max(maxPasteCharsRef.current, delta.maxPasteCharsDelta);
    tabSwitchesRef.current += delta.tabSwitchesDelta;
  }, []);

  const resetAll = useCallback(() => {
    pasteEventsRef.current = 0;
    maxPasteCharsRef.current = 0;
    tabSwitchesRef.current = 0;
  }, []);

  return {
    handlePaste,
    consumeDeltas,
    restoreDeltas,
    resetAll,
  };
}
