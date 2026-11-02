import { MoonIcon, SunIcon, SystemIcon } from './icons'
import { useTheme } from '../theme/useTheme'

const LABELS = {
  light: 'Light mode',
  dark: 'Dark mode',
  system: 'System theme',
} as const

export function ThemeToggle() {
  const { mode, cycle } = useTheme()
  const Icon = mode === 'light' ? SunIcon : mode === 'dark' ? MoonIcon : SystemIcon

  return (
    <button
      type="button"
      onClick={cycle}
      title={`${LABELS[mode]} — tap to change`}
      aria-label={`${LABELS[mode]}. Tap to change theme.`}
      className="grid h-9 w-9 place-items-center rounded-full border border-border bg-surface-2 text-muted transition-colors hover:text-text active:scale-95"
    >
      <span className="h-[18px] w-[18px]">
        <Icon />
      </span>
    </button>
  )
}
