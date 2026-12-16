import { useCallback, useEffect, useRef, useState } from "react";
import type { ClipboardEvent, KeyboardEvent } from "react";
import type { VivaTurnTelemetry } from "@/api/blindPassport";

export type CognitiveTelemetryState = {
  pasteChars: number;
  pasteEvents: number;
  tabSwitches: number;
  fullscreenExits: number;
  firstKeyLatencyMs: number | null;
  isFullscreen: boolean;
};

export function useCognitiveTypingTelemetry(active: boolean, turnKey: string) {
  const turnStartedAtRef = useRef<number>(Date.now());
  const firstKeyLatencyRef = useRef<number | null>(null);
  const pasteCharsRef = useRef<number>(0);
  const pasteEventsRef = useRef<number>(0);
  const tabSwitchesRef = useRef<number>(0);
  const fullscreenExitsRef = useRef<number>(0);
  const totalKeystrokesRef = useRef<number>(0);
  const editBacktracksRef = useRef<number>(0);
  const wasFullscreenRef = useRef<boolean>(false);
  const lastPasteTimestampRef = useRef<number>(0);
  const lastLengthRef = useRef<number>(0);

  const [state, setState] = useState<CognitiveTelemetryState>({
    pasteChars: 0,
    pasteEvents: 0,
    tabSwitches: 0,
    fullscreenExits: 0,
    firstKeyLatencyMs: null,
    isFullscreen: typeof document !== "undefined" && Boolean(document.fullscreenElement),
  });

  const resetForTurn = useCallback(() => {
    turnStartedAtRef.current = Date.now();
    firstKeyLatencyRef.current = null;
    pasteCharsRef.current = 0;
    pasteEventsRef.current = 0;
    tabSwitchesRef.current = 0;
    fullscreenExitsRef.current = 0;
    totalKeystrokesRef.current = 0;
    editBacktracksRef.current = 0;
    lastPasteTimestampRef.current = 0;
    lastLengthRef.current = 0;
    setState((prev) => ({
      ...prev,
      pasteChars: 0,
      pasteEvents: 0,
      tabSwitches: 0,
      fullscreenExits: 0,
      firstKeyLatencyMs: null,
    }));
  }, []);

  useEffect(() => {
    resetForTurn();
  }, [turnKey, resetForTurn]);

  useEffect(() => {
    if (!active) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        tabSwitchesRef.current += 1;
        setState((prev) => ({ ...prev, tabSwitches: tabSwitchesRef.current }));
      }
    };

    const handleWindowBlur = () => {
      if (!document.hidden) {
        tabSwitchesRef.current += 1;
        setState((prev) => ({ ...prev, tabSwitches: tabSwitchesRef.current }));
      }
    };

    const handleFullscreenChange = () => {
      const nowFullscreen = Boolean(document.fullscreenElement);
      if (wasFullscreenRef.current && !nowFullscreen) {
        fullscreenExitsRef.current += 1;
      }
      wasFullscreenRef.current = nowFullscreen;
      setState((prev) => ({
        ...prev,
        isFullscreen: nowFullscreen,
        fullscreenExits: fullscreenExitsRef.current,
      }));
    };

    wasFullscreenRef.current = Boolean(document.fullscreenElement);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, [active]);

  const handleKeyDown = useCallback((event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (firstKeyLatencyRef.current === null && event.key.length === 1) {
      const latency = Math.max(0, Date.now() - turnStartedAtRef.current);
      firstKeyLatencyRef.current = latency;
      setState((prev) => ({ ...prev, firstKeyLatencyMs: latency }));
    }

    if (event.key === "Backspace" || event.key === "Delete" || event.key.startsWith("Arrow")) {
      editBacktracksRef.current += 1;
    } else if (event.key.length === 1) {
      totalKeystrokesRef.current += 1;
    }
  }, []);

  const handlePaste = useCallback((event: ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedText = event.clipboardData?.getData("text") ?? "";
    if (!pastedText) return;
    lastPasteTimestampRef.current = Date.now();
    pasteEventsRef.current += 1;
    pasteCharsRef.current += pastedText.length;
    setState((prev) => ({
      ...prev,
      pasteEvents: pasteEventsRef.current,
      pasteChars: pasteCharsRef.current,
    }));
  }, []);

  const trackTextChange = useCallback((nextText: string) => {
    const delta = nextText.length - lastLengthRef.current;
    lastLengthRef.current = nextText.length;
    // Detect non-onPaste burst insertions (drag-drop, dictation, browser extensions, clipboard managers)
    if (delta >= 18 && Date.now() - lastPasteTimestampRef.current > 80) {
      pasteEventsRef.current += 1;
      pasteCharsRef.current += delta;
      setState((prev) => ({
        ...prev,
        pasteEvents: pasteEventsRef.current,
        pasteChars: pasteCharsRef.current,
      }));
    }
  }, []);

  const buildPayload = useCallback((answerText: string): VivaTurnTelemetry => {
    const total = totalKeystrokesRef.current;
    const backtracks = editBacktracksRef.current;
    const monotonicTypingRatio =
      total > 0 ? Number(Math.max(0, Math.min(1, 1 - backtracks / (total + backtracks))).toFixed(3)) : null;

    return {
      answerText,
      firstKeyLatencyMs: firstKeyLatencyRef.current,
      pasteChars: pasteCharsRef.current,
      pasteEvents: pasteEventsRef.current,
      tabSwitches: tabSwitchesRef.current,
      fullscreenExits: fullscreenExitsRef.current,
      monotonicTypingRatio,
    };
  }, []);

  const requestFullscreenSafe = useCallback(async (element: HTMLElement | null) => {
    const target = element ?? document.documentElement;
    if (!target || typeof target.requestFullscreen !== "function") {
      return false;
    }
    try {
      await target.requestFullscreen();
      wasFullscreenRef.current = true;
      setState((prev) => ({ ...prev, isFullscreen: true }));
      return true;
    } catch {
      return false;
    }
  }, []);

  const exitFullscreenSafe = useCallback(async () => {
    if (typeof document !== "undefined" && document.fullscreenElement && typeof document.exitFullscreen === "function") {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignore browser exit errors
      }
    }
  }, []);

  return {
    telemetry: state,
    handleKeyDown,
    handlePaste,
    trackTextChange,
    buildPayload,
    resetForTurn,
    requestFullscreenSafe,
    exitFullscreenSafe,
  };
}
