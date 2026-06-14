// ============================================
// STORETRACK — THEME CONTEXT
// src/context/ThemeContext.tsx
// ============================================
import { createContext, useContext, useEffect, useState } from 'react'

type Theme = 'light' | 'dark'

interface ThemeContextValue {
  theme: Theme
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  toggleTheme: () => {},
})

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('st-theme') as Theme) ?? 'light'
    }
    return 'light'
  })

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') {
      root.classList.add('dark')
      // Do NOT set color-scheme on <html> — it causes Chrome to apply
      // dark native styling to inputs, making them black with invisible text.
      // We handle all colors through CSS variables instead.
      root.style.removeProperty('color-scheme')
    } else {
      root.classList.remove('dark')
      root.style.removeProperty('color-scheme')
    }
    localStorage.setItem('st-theme', theme)
  }, [theme])

  const toggleTheme = () => setTheme(t => (t === 'light' ? 'dark' : 'light'))

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}
