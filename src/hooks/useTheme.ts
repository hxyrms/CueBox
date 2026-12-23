import { useEffect, useState } from 'react';
import type { AssistantTone, ThemePreference } from '../types';

const THEME_KEY = 'cuebox_theme_v1';
const TONE_KEY = 'cuebox_assistant_tone_v1';

function loadTheme(): ThemePreference {
  try {
    const val = localStorage.getItem(THEME_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // ignore
  }
  return 'dark';
}

function loadTone(): AssistantTone {
  try {
    const val = localStorage.getItem(TONE_KEY);
    if (val === 'concise' || val === 'warm' || val === 'structured') return val;
  } catch {
    // ignore
  }
  return 'warm';
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemePreference>(loadTheme);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const isDark = theme === 'dark' || (theme === 'system' && media.matches);
      root.classList.toggle('dark', isDark);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', isDark ? '#0A0910' : '#F5F5FA');
    };

    apply();
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }

    if (theme === 'system') {
      media.addEventListener('change', apply);
      return () => media.removeEventListener('change', apply);
    }
    return undefined;
  }, [theme]);

  return { theme, setTheme };
}

export function useAssistantTone() {
  const [tone, setTone] = useState<AssistantTone>(loadTone);

  useEffect(() => {
    try {
      localStorage.setItem(TONE_KEY, tone);
    } catch {
      // ignore
    }
  }, [tone]);

  return { tone, setTone };
}
