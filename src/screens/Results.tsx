import { Button } from '../components/Button'
import { Placeholder } from '../components/Placeholder'

export function Results({ onDone }: { onDone: () => void }) {
  return (
    <Placeholder
      title="Results"
      note="How predictable you turned out to be today."
    >
      <Button variant="secondary" onClick={onDone} className="w-full">
        Done
      </Button>
    </Placeholder>
  )
}
