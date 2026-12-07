import type { QuestionStep } from './types'

/**
 * Yesterday, not "usually".
 *
 * People remember one day far better than they remember their own average,
 * and they flatter themselves less about it. These answers are also the only
 * ones specific enough to hand straight back as a prediction with a time and
 * a name in it, which is what the first day has to earn.
 */
export const YESTERDAY_STEP: QuestionStep = {
  id: 'yesterday',
  title: 'First, about yesterday',
  blurb:
    'Not what you usually do — what actually happened. Easier to remember, and harder to flatter.',
  questions: [
    {
      id: 'yBedtime',
      label: 'What time did you get to bed last night?',
      hint: 'However you say it. "01:30", "around midnight", "far too late".',
      kind: 'text',
      placeholder: '01:30',
    },
    {
      id: 'yCoffee',
      label: 'Did you have a coffee yesterday?',
      kind: 'single',
      options: [
        { value: 'yes', label: 'Yes' },
        { value: 'no', label: 'No' },
      ],
    },
    {
      id: 'yCoffeePlace',
      label: 'Where from?',
      kind: 'text',
      placeholder: 'The place by the station',
      dependsOn: { id: 'yCoffee', equals: 'yes' },
    },
    {
      id: 'yCoffeeWith',
      label: 'Who with?',
      kind: 'single',
      dependsOn: { id: 'yCoffee', equals: 'yes' },
      options: [
        { value: 'alone', label: 'On my own' },
        { value: 'friend', label: 'A friend' },
        { value: 'work', label: 'People from work or class' },
      ],
    },
    {
      id: 'yTransport',
      label: 'How did you get where you went?',
      kind: 'single',
      options: [
        { value: 'walk', label: 'Walked' },
        { value: 'bike', label: 'Bike' },
        { value: 'transit', label: 'Bus or metro' },
        { value: 'car', label: 'Car' },
        { value: 'stayed', label: 'I did not go out' },
      ],
    },
    {
      id: 'yLunch',
      label: 'What did you have for lunch?',
      hint: 'Whatever it was. "Nothing" is an answer too.',
      kind: 'text',
      placeholder: 'Souvlaki',
    },
  ],
}
