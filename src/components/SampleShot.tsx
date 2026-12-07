import { makeRandom } from '../services'
import type { Category } from '../services'

type Props = {
  /** Anything stable: the same seed always draws the same shot. */
  seed: string
  category: Category
}

/**
 * The picture under a crew member's post. These people are invented, so
 * there is no photograph to show and none is faked: what is drawn is an
 * abstract tile in the category's colours, marked SAMPLE in the corner so
 * nobody mistakes it for one. The user's own posts carry their real photo,
 * which is the difference the screen is trying to make visible.
 */
const PALETTES: Record<Category, [string, string, string]> = {
  movement: ['#24331f', '#5d8046', '#cfe0a8'],
  social: ['#2b1a12', '#9a5f33', '#f2c489'],
  food: ['#271d0e', '#9a7129', '#f7d79a'],
  sleep: ['#141829', '#3e4a7a', '#aab6e8'],
  study: ['#211821', '#6f4a62', '#dcacc6'],
  screen: ['#111b1e', '#3a646e', '#a5d4dc'],
}

export function SampleShot({ seed, category }: Props) {
  const rand = makeRandom(`shot-${seed}`)
  const [dark, mid, light] = PALETTES[category]
  // Ids are global to the document and there is one of these per post, so
  // they are keyed by the seed rather than by a counter.
  const key = seed.replace(/[^a-z0-9]/gi, '')

  // Three soft masses and one hard edge. All fog and it reads as a blank
  // tile; one line across it and the eye takes it for a picture.
  const blobs = Array.from({ length: 3 }, () => ({
    cx: 60 + rand() * 280,
    cy: 60 + rand() * 380,
    r: 50 + rand() * 80,
    opacity: 0.14 + rand() * 0.18,
  }))
  const horizon = 180 + rand() * 180
  const tilt = -14 + rand() * 28

  return (
    <svg
      viewBox="0 0 400 500"
      className="h-full w-full"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="A stand-in picture: this person is invented for the project."
    >
      <defs>
        <linearGradient id={`g-${key}`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor={mid} />
          <stop offset="100%" stopColor={dark} />
        </linearGradient>
        <filter id={`b-${key}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="22" />
        </filter>
        <filter id={`n-${key}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <radialGradient id={`v-${key}`} cx="50%" cy="40%" r="75%">
          <stop offset="45%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.6" />
        </radialGradient>
      </defs>

      <rect width="400" height="500" fill={`url(#g-${key})`} />

      <g filter={`url(#b-${key})`}>
        {blobs.map((blob, i) => (
          <circle
            key={i}
            cx={blob.cx}
            cy={blob.cy}
            r={blob.r}
            fill={i === 1 ? dark : light}
            opacity={blob.opacity}
          />
        ))}
      </g>

      {/* The hard edge: a band across the frame, the way a horizon or a
          table edge cuts a real photograph in two. */}
      <g transform={`rotate(${tilt} 200 ${horizon})`}>
        <rect
          x="-80"
          y={horizon}
          width="560"
          height="500"
          fill={dark}
          opacity="0.62"
        />
        <rect x="-80" y={horizon} width="560" height="2" fill={light} opacity="0.38" />
      </g>

      {/* Grain, which is most of what makes a flat tile read as film. */}
      <rect
        width="400"
        height="500"
        filter={`url(#n-${key})`}
        opacity="0.16"
        style={{ mixBlendMode: 'overlay' }}
      />
      <rect width="400" height="500" fill={`url(#v-${key})`} />

      <g opacity="0.8">
        <rect x="16" y="16" width="86" height="26" rx="13" fill="#000" opacity="0.4" />
        <text
          x="59"
          y="33"
          textAnchor="middle"
          fill="#fff"
          fontSize="12"
          fontWeight="600"
          letterSpacing="1.4"
        >
          SAMPLE
        </text>
      </g>
    </svg>
  )
}
