/**
 * Every check, one bundle, one pass. `npm run check`.
 *
 * Importing a check file runs it: each one states its properties as it
 * loads and writes what it found into the harness. Nothing here decides
 * what is checked, only what order the results print in.
 */
import './achievements'
import './badge'
import './challenge'
import './coldstart'
import './coverage'
import './crew'
import './exclusive'
import './filters'
import './followup'
import './learned'
import './links'
import './liked'
import './reading'
import './proof'
import './peers'
import './quests'
import './report'
import './sharing'
import './streak'
import './variety'
import './week'
import './wildcard'
import './weekly'
import './yesterday'
import { summary } from './harness'

summary()
