// useMetronome.ts — steady pacing tick at 2 beats per 5-character word while typing is active.
import { useEffect, useRef } from 'react';

export function useMetronome(active: boolean, targetWpm: number, onBeat: () => void): void {
  const onBeatRef = useRef(onBeat);
  onBeatRef.current = onBeat;

  useEffect(() => {
    if (!active || !(targetWpm > 0)) return;
    const intervalMs = Math.max(180, Math.round(60_000 / (targetWpm * 2)));
    const id = window.setInterval(() => onBeatRef.current(), intervalMs);
    return () => window.clearInterval(id);
  }, [active, targetWpm]);
}
