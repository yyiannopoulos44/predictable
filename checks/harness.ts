/**
 * The project has no unit tests and does not want any: what keeps breaking
 * here is not a function returning the wrong number, it is a rule about the
 * *data* quietly stopping being true — a tag no quest carries, a question
 * nothing downstream reads, a profile that starves the pool.
 *
 * So these are checks rather than tests. Each one states a property the app
 * is supposed to have and walks the real sample data looking for a case
 * where it does not hold. They run against the services exactly as the
 * screens use them.
 *
 * Add one whenever a change depends on something being true of the data.
 * A feature nothing in the sample data can trigger is indistinguishable
 * from a broken one.
 */

type Result = {
  name: string
  /** Filled while the check file runs; read once everything is loaded. */
  failures: string[]
  held: number
}

const results: Result[] = []

/**
 * Opens a check. The returned helpers write into a record that is already
 * in the list, so a file only has to use them — there is nothing to
 * remember to call at the end.
 */
export function checks(name: string) {
  const result: Result = { name, failures: [], held: 0 }
  results.push(result)

  const fail = (message: string) => {
    result.failures.push(message)
  }

  return {
    /** Something that held. Counted, so a silent check is visible as one. */
    ok: (_note?: string) => {
      result.held += 1
    },
    fail,
    /** The same thing as a condition: `assert(what, it, detail?)`. */
    assert: (label: string, condition: boolean, detail = '') => {
      if (condition) result.held += 1
      else fail(detail ? `${label} — ${detail}` : label)
    },
  }
}

/** Prints what every check found and sets the exit code. */
export function summary(): void {
  let broken = 0
  const width = Math.max(...results.map((r) => r.name.length))

  for (const result of [...results].sort((a, b) => a.name.localeCompare(b.name))) {
    const pad = result.name.padEnd(width)
    if (result.failures.length === 0) {
      console.log(`  ok    ${pad}  ${result.held} held`)
      continue
    }
    broken += result.failures.length
    console.log(`  FAIL  ${pad}  ${result.failures.length} broken, ${result.held} held`)
    for (const line of result.failures) console.log(`        ${line}`)
  }

  const held = results.reduce((sum, r) => sum + r.held, 0)
  console.log('')
  console.log(
    broken === 0
      ? `${results.length} checks, ${held} properties, all holding.`
      : `${broken} broken across ${results.length} checks.`,
  )
  process.exit(broken === 0 ? 0 : 1)
}
