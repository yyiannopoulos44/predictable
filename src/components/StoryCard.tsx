import { STORY, type ReportCard } from '../services'

/**
 * The day as something worth posting: one big number, the verdict, and the
 * three or four things that made it. Nine by sixteen, because that is the
 * shape of the hole it is going into.
 *
 * This is the DOM version, for the screen. `storyImage.ts` draws the same
 * thing onto a canvas for the file that actually gets shared. Both read one
 * `ReportCard`, so they cannot disagree about what the day was; what they do
 * not share is the layout, and the preview is here so a change to one is
 * obvious against the other.
 */
export function StoryCard({ card, name }: { card: ReportCard; name: string }) {
  return (
    <div
      className="relative mx-auto flex aspect-[9/16] w-full max-w-[280px] flex-col overflow-hidden rounded-2xl p-5"
      style={{ background: STORY.bg, color: STORY.text }}
    >
      {/* The same centre bloom the app's canvas has. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(60% 40% at 50% 42%, ${STORY.accent}22, transparent 70%)`,
        }}
      />

      <div className="relative flex items-center justify-between">
        <span
          className="font-display text-[13px] font-semibold"
          style={{ color: STORY.accent }}
        >
          Predictable
        </span>
        <span className="text-[9px] tracking-[0.1em] uppercase" style={{ color: STORY.muted }}>
          Sample data
        </span>
      </div>

      <div className="relative mt-5">
        <p className="text-[9px] tracking-[0.12em] uppercase" style={{ color: STORY.muted }}>
          {name} · {card.when} · predictability
        </p>
        <p className="font-display mt-2 text-[56px] leading-none font-semibold tabular-nums">
          {card.predictability}
          <span className="text-[20px]" style={{ color: STORY.muted }}>
            /100
          </span>
        </p>
        <p className="font-display mt-1 text-[19px] leading-tight font-semibold">
          {card.verdict}
        </p>
        <p className="mt-1.5 text-[11px] leading-relaxed" style={{ color: STORY.muted }}>
          {card.line}
        </p>
      </div>

      {card.bars && (
        <div className="relative mt-4">
          <div className="flex h-12 items-end gap-1.5">
            {card.bars.map((bar, i) => (
              <div
                key={`${bar.label}-${i}`}
                className="flex-1 rounded-[2px]"
                style={{
                  // A day nobody filed is a sliver of the border colour, not
                  // a bar of height zero: an empty day and a wild one must
                  // not look like the same thing.
                  height: bar.filed ? `${Math.max(6, bar.value)}%` : '4px',
                  background: bar.filed ? STORY.accent : STORY.border,
                }}
                title={bar.filed ? `${bar.label}: ${bar.value}` : `${bar.label}: nothing filed`}
              />
            ))}
          </div>
          <div className="mt-1 flex gap-1.5">
            {card.bars.map((bar, i) => (
              <span
                key={`${bar.label}-${i}`}
                className="flex-1 text-center text-[7px] tracking-[0.06em] uppercase"
                style={{ color: bar.filed ? STORY.muted : STORY.border }}
              >
                {bar.label[0]}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="relative mt-4 grid grid-cols-2 gap-2">
        {card.highlights.map((h) => (
          <div
            key={h.label}
            className="rounded-xl px-2.5 py-2"
            style={{ background: STORY.panel, border: `1px solid ${STORY.border}` }}
          >
            <p className="text-[8px] tracking-[0.1em] uppercase" style={{ color: STORY.muted }}>
              {h.label}
            </p>
            <p className="mt-0.5 text-[15px] leading-none font-semibold tabular-nums">
              {h.value}
            </p>
          </div>
        ))}
      </div>

      <div className="relative mt-auto">
        {card.bestBreak && (
          <div className="pt-4">
            <p className="text-[8px] tracking-[0.1em] uppercase" style={{ color: STORY.muted }}>
              Best break
            </p>
            <p className="mt-1 text-[11px] leading-snug">{card.bestBreak}</p>
          </div>
        )}

        {card.did.length > 0 && (
          <div className="pt-3">
            <p className="text-[8px] tracking-[0.1em] uppercase" style={{ color: STORY.muted }}>
              {card.did.length === 1 ? 'And this' : 'And these'}
            </p>
            <ul className="mt-1 space-y-0.5">
              {card.did.slice(0, 3).map((line) => (
                <li key={line} className="text-[11px] leading-snug">
                  {line}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <p
        className="relative pt-4 text-[9px] leading-relaxed"
        style={{ color: STORY.muted }}
      >
        An AI guesses three things you will do. You try to prove it wrong.
      </p>
    </div>
  )
}
