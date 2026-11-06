import { useState } from 'react'
import { AppShell } from './components/AppShell'
import { BottomNav } from './components/BottomNav'
import { CheckIn } from './screens/CheckIn'
import { Crew } from './screens/Crew'
import { Onboarding } from './screens/Onboarding'
import { Lifestyle } from './screens/Lifestyle'
import { SignUp } from './screens/SignUp'
import { Quests } from './screens/Quests'
import { Results } from './screens/Results'
import { Today } from './screens/Today'
import { You } from './screens/You'
import { isTab, type ScreenId, type TabId } from './navigation'
import { useAppState } from './store/useAppState'

/** Screens that run edge to edge, without the app header. */
const FULL_BLEED = new Set<ScreenId>(['onboarding', 'signup', 'lifestyle'])

/**
 * Screen state stands in for a router. A mockup has no URLs to honour, and this
 * keeps every transition visible in one place.
 */
export default function App() {
  const { profile, profileComplete } = useAppState()
  // Pick up wherever the sign-up flow was left, so a reload mid-way does not
  // start the intro over.
  const [screen, setScreen] = useState<ScreenId>(() => {
    if (profileComplete) return 'today'
    return profile ? 'lifestyle' : 'onboarding'
  })

  const goToTab = (tab: TabId) => setScreen(tab)

  const body = () => {
    switch (screen) {
      case 'onboarding':
        return <Onboarding onDone={() => setScreen('signup')} />
      case 'signup':
        return <SignUp onDone={() => setScreen('lifestyle')} />
      case 'lifestyle':
        return (
          <Lifestyle
            onDone={() => goToTab('today')}
            onBack={() => setScreen('signup')}
          />
        )
      case 'today':
        return <Today onCheckIn={() => setScreen('checkin')} />
      case 'checkin':
        return (
          <CheckIn
            onFinish={() => setScreen('results')}
            onCancel={() => setScreen('today')}
          />
        )
      case 'results':
        return <Results onDone={() => goToTab('today')} />
      case 'quests':
        return <Quests />
      case 'crew':
        return <Crew />
      case 'you':
        return <You />
    }
  }

  return (
    <AppShell
      scrollKey={screen}
      showHeader={!FULL_BLEED.has(screen)}
      nav={
        isTab(screen) ? <BottomNav active={screen} onSelect={goToTab} /> : undefined
      }
    >
      {body()}
    </AppShell>
  )
}
