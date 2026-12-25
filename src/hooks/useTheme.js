import { useState, useEffect } from 'react';

export default function useTheme() {
  const [dark, setDark] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') === 'dark';
    }
    return false;
  });

  useEffect(() => {
    // Apply 'dark' class to both <html> and <body> so portal elements
    // (which are appended to body) receive the correct CSS variables.
    document.documentElement.classList.toggle('dark', dark);
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('dark', dark);
    }
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  return { dark, toggle: () => setDark(d => !d) };
}