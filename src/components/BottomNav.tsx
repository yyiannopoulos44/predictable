import { CrewIcon, QuestsIcon, TodayIcon, YouIcon } from './icons'
import { TABS, type TabId } from '../navigation'

const ICONS = {
  today: TodayIcon,
  quests: QuestsIcon,
  crew: CrewIcon,
  you: YouIcon,
} as const

type Props = {
  active: TabId
  onSelect: (tab: TabId) => void
}

export function BottomNav({ active, onSelect }: Props) {
  return (
    <nav
      aria-label="Main"
      className="shrink-0 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="flex">
        {TABS.map(({ id, label }) => {
          const Icon = ICONS[id]
          const isActive = id === active
          return (
            <li key={id} className="flex-1">
              <button
                type="button"
                onClick={() => onSelect(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full flex-col items-center gap-1 py-2 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-accent-ink' : 'text-muted hover:text-text'
                }`}
              >
                {/* The pill carries the active state too, so it does not rest
                    on colour alone. */}
                <span
                  className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${
                    isActive ? 'bg-accent-soft' : 'bg-transparent'
                  }`}
                >
                  <span className="h-[21px] w-[21px]">
                    <Icon />
                  </span>
                </span>
                {label}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
