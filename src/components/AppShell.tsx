import { useEffect, useRef, type ReactNode } from 'react'
import { SampleDataBadge } from './SampleDataBadge'
import { ThemeToggle } from './ThemeToggle'

type Props = {
  children: ReactNode
  /** The bottom bar, when the current screen is a tab. */
  nav?: ReactNode
  /** Hidden on full-bleed screens such as onboarding. */
  showHeader?: boolean
  /** Changes when the screen does, so the new screen opens at the top. */
  scrollKey?: string
}

/**
 * Phone-shaped frame: full-bleed on a real phone, a centered device on desktop
 * so the mockup reads as a mobile app when presented on a laptop.
 */
export function AppShell({
  children,
  nav,
  showHeader = true,
  scrollKey,
}: Props) {
  const mainRef = useRef<HTMLElement>(null)

  // Without this a screen inherits the last one's scroll offset, and a user
  // arriving at the results lands halfway down them.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [scrollKey])

  return (
    <div className="min-h-dvh bg-surface-2 sm:grid sm:min-h-dvh sm:place-items-center sm:p-6">
      <div className="relative flex h-dvh w-full flex-col app-canvas overflow-hidden sm:h-[844px] sm:max-h-[92vh] sm:w-[400px] sm:rounded-[2.25rem] sm:border sm:border-border sm:shadow-2xl">
        {showHeader && (
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent text-[13px] font-bold text-accent-fg">
                P
              </span>
              <span className="font-display text-[17px] font-semibold tracking-tight">
                Predictable
              </span>
            </div>
            <div className="flex items-center gap-2">
              <SampleDataBadge />
              <ThemeToggle />
            </div>
          </header>
        )}

        <main
          ref={mainRef}
          className="no-scrollbar flex-1 overflow-y-auto overscroll-contain"
        >
          {/* The screen inside must still be able to fill the frame: a plain
              wrapper gives it no definite height, and every `mt-auto` footer
              collapses upward. */}
          <div
            key={scrollKey}
            className="screen-enter flex min-h-full flex-col [&>*]:flex-1"
          >
            {children}
          </div>
        </main>

        {nav}
      </div>
    </div>
  )
}
