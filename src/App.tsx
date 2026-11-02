import { useState } from 'react'
import { AppShell } from './components/AppShell'
import { BottomNav } from './components/BottomNav'
import { CheckIn } from './screens/CheckIn'
import { Crew } from './screens/Crew'
import { Onboarding } from './screens/Onboarding'
import { Quests } from './screens/Quests'
import { Results } from './screens/Results'
import { Today } from './screens/Today'
import { You } from './screens/You'
import { isTab, type ScreenId, type TabId } from './navigation'

/**
 * Screen state stands in for a router. A mockup has no URLs to honour, and this
 * keeps every transition visible in one place.
 */
export default function App() {
  const [screen, setScreen] = useState<ScreenId>('onboarding')

  const goToTab = (tab: TabId) => setScreen(tab)

  const body = () => {
    switch (screen) {
      case 'onboarding':
        return <Onboarding onDone={() => goToTab('today')} />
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
      showHeader={screen !== 'onboarding'}
      nav={
        isTab(screen) ? <BottomNav active={screen} onSelect={goToTab} /> : undefined
      }
    >
      {body()}
    </AppShell>
  )
}
