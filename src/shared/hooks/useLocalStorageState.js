import { useCallback, useState } from "react";

export function useLocalStorageState(key, initialValue) {
  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        return JSON.parse(raw);
      }
    } catch {
      return typeof initialValue === "function" ? initialValue() : initialValue;
    }
    return typeof initialValue === "function" ? initialValue() : initialValue;
  });

  const setValue = useCallback(
    (updater) => {
      setState((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          return next;
        }
        return next;
      });
    },
    [key]
  );

  return [state, setValue];
}
