'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

type ToastKind = 'info' | 'success' | 'warn' | 'error';

interface ThemeToastContextValue {
  dark: boolean;
  toggleDark: () => void;
  showToast: (kind: ToastKind, text: string) => void;
}

const ThemeToastContext = createContext<ThemeToastContextValue | null>(null);

export const ThemeToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dark, setDark] = useState(false);
  const [toast, setToast] = useState<{ id: number; kind: ToastKind; text: string } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem('cp_dark');
        const isDark = saved === '1';
        setDark(isDark);
        document.documentElement.classList.toggle('dark', isDark);
      } catch {
        // Ignore storage access errors
      }
    });
    return () => {
      window.cancelAnimationFrame(id);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const toggleDark = useCallback(() => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        window.localStorage.setItem('cp_dark', next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const showToast = useCallback((kind: ToastKind, text: string) => {
    setToast({ id: Date.now(), kind, text });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToast(null), 4400);
  }, []);

  const value = useMemo<ThemeToastContextValue>(
    () => ({ dark, toggleDark, showToast }),
    [dark, toggleDark, showToast],
  );

  return (
    <ThemeToastContext.Provider value={value}>
      {children}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 left-1/2 z-50 max-w-[92vw] -translate-x-1/2 rounded-[10px] border px-4 py-2.5 text-sm font-medium soft-elevation ${
            toast.kind === 'error'
              ? 'border-[#e5b3b3] bg-[#fff5f5] text-[#8e1b1b] dark:border-[#6e2a2a] dark:bg-[#2a1212] dark:text-[#ffb3b3]'
              : toast.kind === 'warn'
                ? 'border-[#f0d494] bg-[#fffbeb] text-[#78350f] dark:border-[#6b5219] dark:bg-[#2b200c] dark:text-[#fde68a]'
                : toast.kind === 'success'
                  ? 'border-[#b5dfc8] bg-[#f0fdf4] text-[#14532d] dark:border-[#1e5c3b] dark:bg-[#0f291c] dark:text-[#86efac]'
                  : 'border-[#eaeae7] bg-white text-[#282c3f] dark:border-[#343644] dark:bg-[#1b1b1f] dark:text-[#ededf0]'
          }`}
        >
          {toast.text}
        </div>
      ) : null}
    </ThemeToastContext.Provider>
  );
};

export function useThemeToast(): ThemeToastContextValue {
  const ctx = useContext(ThemeToastContext);
  if (!ctx) throw new Error('useThemeToast must be used inside ThemeToastProvider');
  return ctx;
}
