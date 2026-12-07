import type { QuestionStep } from './types'
import { YESTERDAY_STEP } from './yesterdayQuestions'

/**
 * The lifestyle questions, as data rather than markup, so the screen renders
 * itself and adding a question later means editing this file only.
 *
 * Every question here has to earn its place by changing something downstream:
 * either which predictions are eligible, or how the recommender ranks. A
 * question whose answer nothing reads is a form the user fills in for nothing.
 */
export const QUESTION_STEPS: QuestionStep[] = [
  // Yesterday comes first: it is the only step whose answers can be handed
  // back the same evening as a prediction with a time and a name in it.
  YESTERDAY_STEP,
  {
    id: 'rhythm',
    title: 'How your day runs',
    blurb: 'This is what the model leans on hardest, so start here.',
    questions: [
      {
        id: 'chronotype',
        label: 'Are you a morning person?',
        kind: 'single',
        options: [
          { value: 'morning', label: 'Up early, done early' },
          { value: 'night', label: 'Alive after midnight' },
          { value: 'neither', label: 'Depends on the day' },
        ],
      },
      {
        id: 'wake',
        label: 'When do you usually wake up?',
        kind: 'single',
        options: [
          { value: 'early', label: 'Before 7' },
          { value: 'normal', label: '7 to 9' },
          { value: 'late', label: '9 to 11' },
          { value: 'verylate', label: 'After 11' },
        ],
      },
    ],
  },
  {
    id: 'study',
    title: 'Studying',
    blurb: 'Skip it if it does not apply.',
    questions: [
      {
        id: 'studies',
        label: 'Are you studying right now?',
        kind: 'single',
        options: [
          { value: 'yes', label: 'Yes' },
          { value: 'no', label: 'No' },
        ],
      },
      {
        id: 'studyField',
        label: 'What are you studying?',
        kind: 'text',
        placeholder: 'Computer science, law, nursing…',
        dependsOn: { id: 'studies', equals: 'yes' },
        optional: true,
      },
      {
        id: 'studyPlace',
        label: 'Where?',
        kind: 'text',
        placeholder: 'Your university or school',
        dependsOn: { id: 'studies', equals: 'yes' },
        optional: true,
      },
      {
        id: 'studySpot',
        label: 'Where does the work actually happen?',
        kind: 'single',
        dependsOn: { id: 'studies', equals: 'yes' },
        options: [
          { value: 'library', label: 'Library or campus' },
          { value: 'home', label: 'At home' },
          { value: 'cafe', label: 'Cafés' },
          { value: 'nowhere', label: 'Honestly, nowhere' },
        ],
      },
    ],
  },
  {
    id: 'work',
    title: 'Work',
    blurb: 'Hours out of the day change what is realistic to suggest.',
    questions: [
      {
        id: 'works',
        label: 'Do you work?',
        kind: 'single',
        options: [
          { value: 'no', label: 'No' },
          { value: 'part', label: 'Part time' },
          { value: 'full', label: 'Full time' },
        ],
      },
      {
        id: 'workShift',
        label: 'When are the shifts?',
        kind: 'single',
        dependsOn: { id: 'works', equals: 'part' },
        optional: true,
        options: [
          { value: 'day', label: 'Daytime' },
          { value: 'evening', label: 'Evenings' },
          { value: 'mixed', label: 'All over the place' },
        ],
      },
    ],
  },
  {
    id: 'moving',
    title: 'Moving around',
    blurb: 'Pick everything that happens in a normal week.',
    questions: [
      {
        id: 'sport',
        label: 'What do you do for movement?',
        kind: 'multi',
        exclusive: 'none',
        options: [
          { value: 'gym', label: 'Gym' },
          { value: 'running', label: 'Running' },
          { value: 'team', label: 'Team sport' },
          { value: 'swimming', label: 'Swimming' },
          { value: 'dance', label: 'Dance' },
          { value: 'cycling', label: 'Cycling' },
          { value: 'walking', label: 'Long walks' },
          { value: 'none', label: 'None of it' },
        ],
      },
      {
        id: 'sportFreq',
        label: 'How often, honestly?',
        hint: 'The honest number is more useful than the intended one.',
        kind: 'single',
        skipWhen: { id: 'sport', includes: 'none' },
        options: [
          { value: 'rare', label: 'Rarely' },
          { value: 'weekly', label: 'Once a week' },
          { value: 'few', label: 'Two or three times' },
          { value: 'most', label: 'Most days' },
        ],
      },
      {
        id: 'commute',
        label: 'How do you get around?',
        kind: 'single',
        options: [
          { value: 'walk', label: 'On foot' },
          { value: 'bike', label: 'Bike' },
          { value: 'transit', label: 'Bus or metro' },
          { value: 'car', label: 'Car' },
          { value: 'home', label: 'I barely leave' },
        ],
      },
    ],
  },
  {
    id: 'people',
    title: 'People and screens',
    blurb: 'The two things that fill the gaps in a day.',
    questions: [
      {
        id: 'social',
        label: 'How social is a normal week?',
        kind: 'single',
        options: [
          { value: 'lots', label: 'Out most days' },
          { value: 'some', label: 'A couple of times' },
          { value: 'little', label: 'Mostly on my own' },
        ],
      },
      {
        id: 'screen',
        label: 'How much is the phone in your hand?',
        kind: 'single',
        options: [
          { value: 'low', label: 'Under two hours' },
          { value: 'mid', label: 'Two to five' },
          { value: 'high', label: 'More than five' },
          { value: 'unknown', label: 'I would rather not know' },
        ],
      },
      {
        id: 'coffee',
        label: 'Coffee?',
        kind: 'single',
        options: [
          { value: 'none', label: 'Never' },
          { value: 'one', label: 'One a day' },
          { value: 'several', label: 'Several' },
        ],
      },
    ],
  },
  {
    id: 'applies',
    title: 'What is actually possible',
    blurb:
      'These rule quests out rather than nudging them. Nothing here is a judgement.',
    questions: [
      {
        id: 'budget',
        label: 'How much can a quest cost you in a week?',
        kind: 'single',
        options: [
          { value: 'none', label: 'Nothing at all' },
          { value: 'small', label: 'Up to €5' },
          { value: 'medium', label: 'Up to €15' },
        ],
      },
      {
        id: 'freeWhen',
        label: 'When are you actually free?',
        kind: 'single',
        options: [
          { value: 'mornings', label: 'Mornings' },
          { value: 'afternoons', label: 'Afternoons' },
          { value: 'evenings', label: 'Evenings' },
          { value: 'varies', label: 'It moves around' },
        ],
      },
      {
        id: 'livesWith',
        label: 'Who do you live with?',
        kind: 'single',
        options: [
          { value: 'parents', label: 'Family' },
          { value: 'flatmates', label: 'Flatmates' },
          { value: 'partner', label: 'A partner' },
          { value: 'alone', label: 'On my own' },
        ],
      },
      {
        id: 'hasCar',
        label: 'Do you have a car?',
        kind: 'single',
        options: [
          { value: 'yes', label: 'Yes' },
          { value: 'no', label: 'No' },
        ],
      },
      {
        id: 'hasPet',
        label: 'Do you have a pet?',
        kind: 'single',
        options: [
          { value: 'yes', label: 'Yes' },
          { value: 'no', label: 'No' },
        ],
      },
      {
        id: 'area',
        label: 'Which part of town?',
        hint: 'Only used to word a few quests. It is never shown to anyone.',
        kind: 'text',
        placeholder: 'Nea Smyrni',
        optional: true,
      },
    ],
  },
  {
    id: 'goals',
    title: 'What would you like to break?',
    blurb:
      'This one steers your side quests from day one. Pick as many as you mean.',
    questions: [
      {
        id: 'breakHabits',
        label: 'The habits you would rather not have',
        kind: 'multi',
        options: [
          { value: 'sleep', label: 'Going to bed too late' },
          { value: 'screen', label: 'Endless scrolling' },
          { value: 'movement', label: 'Skipping workouts' },
          { value: 'study', label: 'Leaving work to the deadline' },
          { value: 'social', label: 'Ignoring messages' },
          { value: 'food', label: 'Eating out every day' },
        ],
      },
      {
        id: 'neverDo',
        label: 'And what is simply off the table?',
        hint: 'Anything you pick here is ruled out completely, not just ranked lower.',
        kind: 'multi',
        optional: true,
        options: [
          { value: 'strangers', label: 'Talking to people I do not know' },
          { value: 'spend', label: 'Spending money' },
          { value: 'cold', label: 'Cold water' },
          { value: 'early', label: 'Early mornings' },
          { value: 'public', label: 'Posting anything publicly' },
        ],
      },
      {
        id: 'appetite',
        label: 'How hard should the nudges be?',
        kind: 'single',
        options: [
          { value: 'gentle', label: 'Keep them small' },
          { value: 'balanced', label: 'A bit of both' },
          { value: 'bold', label: 'Push me' },
        ],
      },
    ],
  },
]

/** Every question, flattened — handy for validation and for the You screen. */
export const ALL_QUESTIONS = QUESTION_STEPS.flatMap((step) => step.questions)
