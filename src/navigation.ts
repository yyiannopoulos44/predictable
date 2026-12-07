/** Every screen the mockup can show. */
export type ScreenId =
  | 'onboarding'
  | 'signup'
  | 'lifestyle'
  | 'coldstart'
  | 'reading'
  | 'today'
  | 'checkin'
  | 'results'
  | 'report'
  | 'quests'
  | 'crew'
  | 'you'

/** The four screens reachable from the bottom bar. */
export type TabId = Extract<ScreenId, 'today' | 'quests' | 'crew' | 'you'>

export const TABS: { id: TabId; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'quests', label: 'Quests' },
  { id: 'crew', label: 'Crew' },
  { id: 'you', label: 'You' },
]

const TAB_IDS = new Set<string>(TABS.map((t) => t.id))

export function isTab(screen: ScreenId): screen is TabId {
  return TAB_IDS.has(screen)
}
