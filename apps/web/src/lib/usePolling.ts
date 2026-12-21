import { useEffect, useRef } from "react";

export function usePolling(callback: () => void | Promise<void>, intervalMs = 2500): void {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    let active = true;

    const tick = () => {
      if (!active) return;
      void savedCallback.current();
    };

    tick();
    const timer = window.setInterval(tick, intervalMs);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [intervalMs]);
}
