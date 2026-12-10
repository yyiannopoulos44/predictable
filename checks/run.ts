/**
 * Every check, one bundle, one pass. `npm run check`.
 *
 * Importing a check file runs it: each one states its properties as it
 * loads and writes what it found into the harness. Nothing here decides
 * what is checked, only what order the results print in.
 *
 * The bundle is ESM rather than CJS so a check file can use top-level
 * await. `PhotoReviewer.review` is async because the real one is a model at
 * the other end of a network call, and a suite that could only check
 * synchronous services would quietly stop covering it the day one arrives.
 */
import './achievements'
import './badge'
import './bets'
import './board'
import './challenge'
import './coldstart'
import './coverage'
import './crew'
import './day'
import './exclusive'
import './filters'
import './followup'
import './forecast'
import './learned'
import './links'
import './liked'
import './reading'
import './proof'
import './peers'
import './photo'
import './points'
import './crewpoints'
import './quests'
import './report'
import './sharing'
import './streak'
import './variety'
import './week'
import './worth'
import './wildcard'
import './weekly'
import './yesterday'
import { summary } from './harness'

summary()
