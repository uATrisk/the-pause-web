import { useEffect, useRef } from "react";

interface Watcher { onclose: (() => void) | null; destroy: () => void }

/**
 * On Android, the Back button or gesture closes what is open instead of leaving the page. Pop-ups made with
 * <dialog> already do this by themselves. Browsers without it simply go back.
 */
export function useBackButton(open: boolean, close: () => void) {
  const latest = useRef(close);
  useEffect(() => { latest.current = close; });
  useEffect(() => {
    const Maker = (window as Window & { CloseWatcher?: new () => Watcher }).CloseWatcher;
    if (!open || !Maker) return;
    const watcher = new Maker();
    watcher.onclose = () => latest.current();
    return () => watcher.destroy();
  }, [open]);
}
