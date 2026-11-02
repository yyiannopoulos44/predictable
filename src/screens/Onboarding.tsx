import { Button } from '../components/Button'
import { SampleDataBadge } from '../components/SampleDataBadge'

/**
 * Full-bleed intro. Explains the game in one breath, because a new user has to
 * understand it without being taught.
 */
export function Onboarding({ onDone }: { onDone: () => void }) {
  return (
    <div className="flex min-h-full flex-col justify-between px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-8">
      <div className="flex items-center justify-between">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-base font-bold text-accent-fg">
          P
        </span>
        <SampleDataBadge />
      </div>

      <div className="py-10">
        <h1 className="text-[34px] leading-[1.1] font-semibold tracking-tight">
          Every morning,
          <br />
          we guess your day.
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">
          Three predictions. Your job is to prove us wrong.
        </p>
      </div>

      <div className="space-y-3">
        <Button onClick={onDone} className="w-full">
          Get my first three
        </Button>
        <p className="text-center text-xs text-muted">
          A university project. All data is made up.
        </p>
      </div>
    </div>
  )
}
