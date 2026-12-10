import { useState } from 'react'
import { AppShell } from './components/AppShell'
import { BottomNav } from './components/BottomNav'
import { CheckIn } from './screens/CheckIn'
import { ColdStart } from './screens/ColdStart'
import { Crew } from './screens/Crew'
import { Reading } from './screens/Reading'
import { Report } from './screens/Report'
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
const FULL_BLEED = new Set<ScreenId>([
  'onboarding',
  'signup',
  'lifestyle',
  'coldstart',
  'reading',
])

/**
 * Screen state stands in for a router. A mockup has no URLs to honour, and this
 * keeps every transition visible in one place.
 */
export default function App() {
  const { profile, profileComplete } = useAppState()
  // The swipe deck is part of the first run, so a reload after the questions
  // picks it up rather than skipping it. `undefined` means never asked; an
  // empty object means asked and skipped, and must not ask again.
  const swipedAlready = profile?.coldStart !== undefined
  // The guess has to be taken before the model shows a number, so the first
  // run stops here too.
  const guessedAlready = profile?.guess !== undefined
  // Pick up wherever the sign-up flow was left, so a reload mid-way does not
  // start the intro over.
  const [requested, setScreen] = useState<ScreenId>(() => {
    if (profileComplete) {
      if (!swipedAlready) return 'coldstart'
      return guessedAlready ? 'today' : 'reading'
    }
    return profile ? 'lifestyle' : 'onboarding'
  })
  // Deleting the profile has to take the user back to the start. Without it
  // they stay on You, looking at the sample person the services fall back
  // to, which reads as the delete having failed.
  //
  // Derived rather than pushed back into the state by an effect: with the
  // effect, the frame between the delete and the effect running still drew
  // You with no profile behind it, and every screen here is written for a
  // user who has one. The two screens the rule exempts are the two that
  // exist to get a profile.
  const screen: ScreenId =
    !profile && requested !== 'onboarding' && requested !== 'signup'
      ? 'onboarding'
      : requested
  /**
   * Where the sign-up flow should land when it finishes. During first run
   * that is Today; when the flow was opened from You to edit something, it
   * is You — otherwise editing an answer would dump the user somewhere else.
   */
  const [returnTo, setReturnTo] = useState<TabId>('today')
  /**
   * Which card the report screen opens on. Filing a day lands on that day;
   * You asks for the week, which is reachable without filing today.
   */
  const [reportView, setReportView] = useState<'day' | 'week'>('day')

  const editFrom = (tab: TabId, target: ScreenId) => {
    setReturnTo(tab)
    setScreen(target)
  }

  const goToTab = (tab: TabId) => {
    setReturnTo('today')
    setScreen(tab)
  }

  const body = () => {
    switch (screen) {
      case 'onboarding':
        return <Onboarding onDone={() => setScreen('signup')} />
      case 'signup':
        return (
          <SignUp
            onDone={() =>
              // Editing details returns where it came from; a first run
              // carries on into the questions.
              returnTo === 'today' && !profileComplete
                ? setScreen('lifestyle')
                : setScreen(returnTo)
            }
          />
        )
      case 'reading':
        return (
          <Reading
            onDone={() => setScreen(returnTo)}
            onBack={() => setScreen(guessedAlready ? returnTo : 'coldstart')}
          />
        )
      case 'coldstart':
        return (
          <ColdStart
            onDone={() =>
              // A first run carries on to the model's reading of you; coming
              // back later goes back where it came from.
              returnTo === 'today' && !guessedAlready
                ? setScreen('reading')
                : setScreen(returnTo)
            }
            // A first run came from the questions; reopening it from You
            // goes back to You.
            onBack={() => setScreen(swipedAlready ? returnTo : 'lifestyle')}
          />
        )
      case 'lifestyle':
        return (
          <Lifestyle
            onDone={() =>
              // A first run carries on into the swipe deck; editing an answer
              // later goes back where it came from.
              returnTo === 'today' && !swipedAlready
                ? setScreen('coldstart')
                : setScreen(returnTo)
            }
            onBack={() =>
              profileComplete ? setScreen(returnTo) : setScreen('signup')
            }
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
        return (
          <Results
            onDone={() => goToTab('today')}
            onFiled={() => {
              setReportView('day')
              setScreen('report')
            }}
          />
        )
      case 'report':
        return <Report onDone={() => goToTab('today')} start={reportView} />
      case 'quests':
        return <Quests />
      case 'crew':
        return <Crew />
      case 'you':
        return (
          <You
            onEditDetails={() => editFrom('you', 'signup')}
            onEditAnswers={() => editFrom('you', 'lifestyle')}
            onSwipeAgain={() => editFrom('you', 'coldstart')}
            onReview={() => editFrom('you', 'reading')}
            onWeek={() => {
              setReportView('week')
              setScreen('report')
            }}
          />
        )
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
