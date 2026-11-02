import { Button } from '../components/Button'
import { Placeholder } from '../components/Placeholder'

type Props = {
  onFinish: () => void
  onCancel: () => void
}

export function CheckIn({ onFinish, onCancel }: Props) {
  return (
    <Placeholder
      title="Check in"
      note="Mark each prediction as hit or missed."
    >
      <div className="space-y-2">
        <Button onClick={onFinish} className="w-full">
          See the verdict
        </Button>
        <Button variant="ghost" onClick={onCancel} className="w-full">
          Back to today
        </Button>
      </div>
    </Placeholder>
  )
}
