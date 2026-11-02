import { createContext } from 'react'

export type ThemeMode = 'light' | 'dark' | 'system'

export type ThemeContextValue = {
  /** What the user picked. */
  mode: ThemeMode
  /** What is actually on screen once `system` is resolved. */
  resolved: 'light' | 'dark'
  setMode: (mode: ThemeMode) => void
  /** Cycles light -> dark -> system. */
  cycle: () => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)
