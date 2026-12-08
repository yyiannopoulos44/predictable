import { STORY } from './story'
import type { ReportCard } from './reportService'

/** A story is 1080 by 1920 everywhere that takes one. */
const W = 1080
const H = 1920
const PAD = 84

const display = (size: number, weight = 600) =>
  `${weight} ${size}px "Playfair Display", Georgia, serif`
const sans = (size: number, weight = 400) =>
  `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`

/**
 * The shareable file. The same card as `StoryCard`, drawn rather than laid
 * out, because what gets posted has to be an image — a screenshot of the app
 * would carry the phone's own chrome and the wrong aspect ratio.
 */
export async function storyImage(
  card: ReportCard,
  name: string,
): Promise<Blob | null> {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Playfair is fetched, so it may not be ready the first time. Waiting
  // costs nothing and the headline is the whole look of the thing.
  try {
    await document.fonts.ready
  } catch {
    // Georgia will do.
  }

  ctx.fillStyle = STORY.bg
  ctx.fillRect(0, 0, W, H)

  const bloom = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, W * 0.75)
  bloom.addColorStop(0, `${STORY.accent}30`)
  bloom.addColorStop(1, `${STORY.accent}00`)
  ctx.fillStyle = bloom
  ctx.fillRect(0, 0, W, H)

  ctx.textBaseline = 'alphabetic'

  ctx.font = display(46)
  ctx.fillStyle = STORY.accent
  ctx.fillText('Predictable', PAD, 140)

  ctx.font = sans(26, 600)
  ctx.fillStyle = STORY.muted
  const notice = 'SAMPLE DATA'
  ctx.fillText(notice, W - PAD - ctx.measureText(notice).width, 140)

  // A week carries seven bars the day does not, so its top half is drawn
  // smaller. Everything below is laid out from measurements rather than
  // from these numbers, so the two cards cannot drift into each other.
  const hasBars = card.bars !== undefined && card.bars.length > 0

  let y = 330
  ctx.font = sans(28, 600)
  ctx.fillStyle = STORY.muted
  // The same eyebrow the DOM card draws, word for word: the big number is
  // a predictability, and a bare 56/100 on somebody's story says nothing.
  ctx.fillText(
    `${name.toUpperCase()} · ${card.when.toUpperCase()} · PREDICTABILITY`,
    PAD,
    y,
  )

  y += hasBars ? 180 : 230
  ctx.font = display(hasBars ? 200 : 260)
  ctx.fillStyle = STORY.text
  const big = `${card.predictability}`
  ctx.fillText(big, PAD, y)
  const bigWidth = ctx.measureText(big).width
  ctx.font = display(hasBars ? 64 : 80)
  ctx.fillStyle = STORY.muted
  ctx.fillText('/100', PAD + bigWidth + 16, y)

  y += 112
  ctx.font = display(74)
  ctx.fillStyle = STORY.text
  y = wrap(ctx, card.verdict, PAD, y, W - PAD * 2, 84)

  y += 66
  ctx.font = sans(38)
  ctx.fillStyle = STORY.muted
  y = wrap(ctx, card.line, PAD, y, W - PAD * 2, 52)

  /* ----------------------------------------------------- the week, as bars */
  if (card.bars && card.bars.length > 0) {
    y += 70
    const GAP = 18
    const barW = (W - PAD * 2 - GAP * (card.bars.length - 1)) / card.bars.length
    const tall = 150
    const base = y + tall

    card.bars.forEach((bar, i) => {
      const x = PAD + i * (barW + GAP)
      // A day nobody filed is a sliver, never a bar of height zero: an empty
      // day and a wild one must not come out looking like the same day.
      const height = bar.filed ? Math.max(14, (bar.value / 100) * tall) : 8
      roundRect(ctx, x, base - height, barW, height, Math.min(10, height / 2))
      ctx.fillStyle = bar.filed ? STORY.accent : STORY.border
      ctx.fill()

      ctx.font = sans(24, 600)
      ctx.fillStyle = bar.filed ? STORY.muted : STORY.border
      const label = bar.label.toUpperCase()
      ctx.fillText(
        label,
        x + barW / 2 - ctx.measureText(label).width / 2,
        base + 44,
      )
    })

    y = base + 44
  }

  /* ------------------------------------------------------- the four tiles */
  y += 92
  const tileW = (W - PAD * 2 - 28) / 2
  const tileH = hasBars ? 150 : 182
  const tiles = card.highlights.slice(0, 4)
  const tilesBottom = y + Math.ceil(tiles.length / 2) * (tileH + 28) - 28
  tiles.forEach((h, i) => {
    const x = PAD + (i % 2) * (tileW + 28)
    const top = y + Math.floor(i / 2) * (tileH + 28)
    roundRect(ctx, x, top, tileW, tileH, 32)
    ctx.fillStyle = STORY.panel
    ctx.fill()
    ctx.strokeStyle = STORY.border
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.font = sans(26, 600)
    ctx.fillStyle = STORY.muted
    ctx.fillText(h.label.toUpperCase(), x + 34, top + 58)
    ctx.font = display(hasBars ? 54 : 62)
    ctx.fillStyle = STORY.text
    ctx.fillText(h.value, x + 34, top + tileH - 36)
  })

  /* ------------------------------------------------------------ the lines */
  /*
   * Drawn upward from the bottom rather than onward from the tiles. A day
   * with nothing to say would otherwise leave a third of the card empty,
   * and a card with a hole in it is one nobody posts.
   */
  const BODY = 40
  const BODY_LINE = 56
  const LABEL_GAP = 56

  ctx.font = sans(30)
  const footer = 'An AI guesses three things you will do. You try to prove it wrong.'
  const footerLines = wrap(ctx, footer, PAD, 0, W - PAD * 2, 44, false)

  let bottom = H - 110 - (footerLines - 1) * 44

  const blocks: { label: string; lines: string[] }[] = []
  if (card.did.length > 0)
    blocks.push({
      label: card.did.length === 1 ? 'AND THIS' : 'AND THESE',
      lines: card.did.slice(0, hasBars ? 2 : 3),
    })
  if (card.bestBreak)
    blocks.push({ label: 'BEST BREAK', lines: [card.bestBreak] })

  // Nearest the footer first, so the list reads top to bottom once drawn.
  for (const block of blocks) {
    ctx.font = sans(BODY)
    const height = block.lines.reduce(
      (sum, line) => sum + wrap(ctx, line, PAD, 0, W - PAD * 2, BODY_LINE, false) * BODY_LINE + 14,
      0,
    )
    // A block that would land on the tiles is left out instead. Two things
    // printed over each other are worth less than one of them alone, and a
    // full week is the card most likely to run out of room.
    if (bottom - height - 70 - LABEL_GAP < tilesBottom + 40) break
    bottom -= height + 70

    ctx.font = sans(26, 600)
    ctx.fillStyle = STORY.muted
    ctx.fillText(block.label, PAD, bottom - LABEL_GAP)

    ctx.font = sans(BODY)
    ctx.fillStyle = STORY.text
    let at = bottom
    for (const line of block.lines) {
      at = wrap(ctx, line, PAD, at, W - PAD * 2, BODY_LINE) + BODY_LINE + 14
    }
  }

  ctx.font = sans(30)
  ctx.fillStyle = STORY.muted
  wrap(ctx, footer, PAD, H - 110, W - PAD * 2, 44)

  return new Promise((resolve) =>
    canvas.toBlob((blob) => resolve(blob), 'image/png'),
  )
}

/**
 * Wraps text to a width. Drawing, it returns the baseline it finished on;
 * measuring (`draw` false), it returns how many lines it would take, which
 * is what lets a block be positioned before it is drawn.
 */
function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  draw = true,
): number {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    const next = line === '' ? word : `${line} ${word}`
    if (ctx.measureText(next).width > maxWidth && line !== '') {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line !== '') lines.push(line)

  if (!draw) return lines.length

  lines.forEach((text, i) => ctx.fillText(text, x, y + i * lineHeight))
  return y + (lines.length - 1) * lineHeight
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/* ------------------------------------------------------------- the sharing */

export type ShareResult = 'shared' | 'downloaded' | 'failed'

/**
 * Hands the card to whatever the device has. `navigator.share` with a file
 * is what puts it in front of Instagram or Facebook on a phone; on a desktop
 * browser there is nothing to hand it to, so it is saved instead and the
 * user posts it themselves.
 */
export async function shareStory(
  card: ReportCard,
  name: string,
): Promise<ShareResult> {
  const blob = await storyImage(card, name)
  if (!blob) return 'failed'

  const file = new File(
    [blob],
    `predictable-${card.period === 'week' ? 'week-' : ''}${card.day}.png`,
    { type: 'image/png' },
  )

  if (
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch {
      // A cancelled share is not a failure, but there is nothing to say
      // about it either: fall through and leave the user the file.
    }
  }

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  URL.revokeObjectURL(url)
  return 'downloaded'
}
