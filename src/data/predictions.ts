import type { PredictionSeed } from './types'

const WEEKDAYS = [1, 2, 3, 4, 5]
const WEEKEND = [0, 6]

/**
 * The candidate pool. A day needs three, so there is room for the prediction
 * service to choose — and for tomorrow to look different from today.
 */
export const PREDICTION_SEEDS: PredictionSeed[] = [
  {
    id: 'snooze',
    category: 'sleep',
    statement: 'You will snooze your first alarm.',
    baseConfidence: 88,
    reason: 'You have snoozed on almost every weekday morning this month.',
    defyHint: 'Get up on the first alarm.',
    weekdays: WEEKDAYS,
    signals: [
      {
        label: 'Last 21 weekdays',
        detail: 'First alarm dismissed late on 19 of them',
        weight: 0.62,
      },
      {
        label: 'Last night',
        detail: 'Phone went quiet at 01:12, later than your average',
        weight: 0.24,
      },
      {
        label: 'This month',
        detail: 'Your wake-up has drifted 24 minutes later',
        weight: 0.14,
      },
    ],
  },
  {
    id: 'coffee-first',
    category: 'food',
    statement: 'Coffee before your first lecture.',
    baseConfidence: 91,
    reason: 'It is the single most repeated thing in your mornings.',
    defyHint: 'Get through the first lecture without one.',
    weekdays: WEEKDAYS,
    signals: [
      {
        label: 'Last 30 mornings',
        detail: 'Coffee before 10:00 on 27 of them',
        weight: 0.71,
      },
      {
        label: 'Same campus route',
        detail: 'You pass two places you have rated before',
        weight: 0.29,
      },
    ],
  },
  {
    id: 'phone-first',
    category: 'screen',
    statement: 'Your phone is in your hand within two minutes of waking.',
    baseConfidence: 94,
    reason: 'This one has not broken in six weeks.',
    defyHint: 'Leave it face down for ten minutes.',
    weekdays: [],
    signals: [
      {
        label: 'Last 42 mornings',
        detail: 'Screen on within two minutes on 41 of them',
        weight: 0.84,
      },
      {
        label: 'Charger position',
        detail: 'Phone charges within arm’s reach of the bed',
        weight: 0.16,
      },
    ],
  },
  {
    id: 'notes-not-assignment',
    category: 'study',
    statement: 'You will open your notes but not the assignment.',
    baseConfidence: 72,
    reason: 'You tidy before you start, and the deadline is still far enough away.',
    defyHint: 'Open the assignment first, even for five minutes.',
    weekdays: WEEKDAYS,
    signals: [
      {
        label: 'Last 3 deadlines',
        detail: 'Real work started within 48 hours of the due date',
        weight: 0.47,
      },
      {
        label: 'This week',
        detail: 'Notes opened 11 times, assignment twice',
        weight: 0.38,
      },
      { label: 'Today', detail: 'Nothing is due for nine days', weight: 0.15 },
    ],
  },
  {
    id: 'library-not-home',
    category: 'study',
    statement: 'You will study at the library, not at home.',
    baseConfidence: 76,
    reason: 'You have given up on studying at home and the pattern shows it.',
    defyHint: 'Do a real study block at your desk.',
    weekdays: WEEKDAYS,
    signals: [
      {
        label: 'Last 4 weeks',
        detail: '14 study sessions on campus, 3 at home',
        weight: 0.58,
      },
      {
        label: 'Home sessions',
        detail: 'Average 22 minutes before they stop',
        weight: 0.42,
      },
    ],
  },
  {
    id: 'read-group-chat',
    category: 'social',
    statement: 'You will leave the group chat on read for over an hour.',
    baseConfidence: 69,
    reason: 'You read fast and answer slowly, especially midweek.',
    defyHint: 'Reply within ten minutes, once.',
    weekdays: [2, 3, 4],
    signals: [
      {
        label: 'Last 50 messages',
        detail: 'Median reply gap of 74 minutes',
        weight: 0.55,
      },
      {
        label: 'Midweek',
        detail: 'Your slowest replies land on Wednesdays',
        weight: 0.45,
      },
    ],
  },
  {
    id: 'skip-gym',
    category: 'movement',
    statement: 'You will skip the gym and move it to tomorrow.',
    baseConfidence: 66,
    reason: 'The plan is there, it is the follow-through that moves.',
    defyHint: 'Go, even for twenty minutes.',
    weekdays: [1, 2, 3, 4, 5],
    signals: [
      {
        label: 'Last 6 planned sessions',
        detail: '2 happened, 4 moved to the next day',
        weight: 0.61,
      },
      {
        label: 'Evening lectures',
        detail: 'You skip most often on days that end after 17:00',
        weight: 0.39,
      },
    ],
  },
  {
    id: 'late-lunch',
    category: 'food',
    statement: 'Lunch will happen after 14:00.',
    baseConfidence: 74,
    reason: 'Your lunch follows your lectures, and they run late today.',
    defyHint: 'Eat something before 13:00.',
    weekdays: WEEKDAYS,
    signals: [
      {
        label: 'Last 3 weeks',
        detail: 'Median first proper meal at 14:20',
        weight: 0.64,
      },
      {
        label: 'Today',
        detail: 'Nothing free in your calendar until 13:45',
        weight: 0.36,
      },
    ],
  },
  {
    id: 'morning-scroll',
    category: 'screen',
    statement: 'Over forty minutes of scrolling before noon.',
    baseConfidence: 82,
    reason: 'Your mornings have more screen time than your evenings.',
    defyHint: 'Stay under twenty minutes until noon.',
    weekdays: [],
    signals: [
      {
        label: 'Last 14 days',
        detail: 'Average 47 minutes before noon',
        weight: 0.68,
      },
      {
        label: 'Gaps between lectures',
        detail: 'Nearly all of it lands in the breaks',
        weight: 0.32,
      },
    ],
  },
  {
    id: 'yes-to-plans',
    category: 'social',
    statement: 'You will say yes to plans you regret by 23:00.',
    baseConfidence: 59,
    reason: 'You accept in the afternoon and reconsider at night.',
    defyHint: 'Say no, or do not answer until tomorrow.',
    weekdays: [4, 5, 6],
    signals: [
      {
        label: 'Last 8 weekends',
        detail: '6 accepted plans, 4 cancelled or cut short',
        weight: 0.52,
      },
      {
        label: 'Time of day',
        detail: 'Every yes was sent between 15:00 and 18:00',
        weight: 0.48,
      },
    ],
  },
  {
    id: 'late-bed',
    category: 'sleep',
    statement: 'You will be in bed after 01:00.',
    baseConfidence: 78,
    reason: 'Your bedtime has moved later every week this month.',
    defyHint: 'Lights out before midnight.',
    weekdays: [],
    signals: [
      {
        label: 'Last 4 weeks',
        detail: 'Bedtime drifted from 00:10 to 01:15',
        weight: 0.66,
      },
      {
        label: 'Last night',
        detail: 'You were still up at 01:12',
        weight: 0.34,
      },
    ],
  },
  {
    id: 'lift-not-stairs',
    category: 'movement',
    statement: 'You will take the lift instead of the stairs.',
    baseConfidence: 64,
    reason: 'Two flights or more and you stop choosing the stairs.',
    defyHint: 'Take the stairs every time today.',
    weekdays: WEEKDAYS,
    signals: [
      {
        label: 'Campus buildings',
        detail: 'Stairs on 3 of your last 19 trips above floor two',
        weight: 0.59,
      },
      {
        label: 'Carrying a bag',
        detail: 'You almost never take the stairs with your laptop',
        weight: 0.41,
      },
    ],
  },
  {
    id: 'weekend-lie-in',
    category: 'sleep',
    statement: 'You will be awake later than 11:00.',
    baseConfidence: 81,
    reason: 'Your weekends run two hours behind your weekdays.',
    defyHint: 'Be up and out before 10:00.',
    weekdays: WEEKEND,
    signals: [
      {
        label: 'Last 8 weekends',
        detail: 'Up after 11:00 on 7 of them',
        weight: 0.73,
      },
      {
        label: 'No alarm',
        detail: 'You have not set a weekend alarm in a month',
        weight: 0.27,
      },
    ],
  },
  {
    id: 'order-in',
    category: 'food',
    statement: 'You will order food instead of cooking.',
    baseConfidence: 70,
    reason: 'You cook when you have planned it, and nothing is planned.',
    defyHint: 'Cook anything, even badly.',
    weekdays: WEEKEND,
    signals: [
      {
        label: 'Last 10 weekends',
        detail: '7 ended with a delivery',
        weight: 0.6,
      },
      {
        label: 'Your kitchen',
        detail: 'No shop in your calendar since Wednesday',
        weight: 0.4,
      },
    ],
  },
]
