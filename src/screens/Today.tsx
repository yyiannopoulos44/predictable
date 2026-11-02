import { Button } from '../components/Button'
import { Placeholder } from '../components/Placeholder'

export function Today({ onCheckIn }: { onCheckIn: () => void }) {
  return (
    <Placeholder
      title="Today"
      note="Three predictions, each with a confidence and a reason."
    >
      <Button onClick={onCheckIn} className="w-full">
        Check in
      </Button>
    </Placeholder>
  )
}
