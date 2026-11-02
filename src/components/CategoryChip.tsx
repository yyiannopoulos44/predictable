import { CATEGORY_LABELS, type Category } from '../services'

export function CategoryChip({ category }: { category: Category }) {
  return (
    <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[10px] font-semibold tracking-[0.08em] text-muted uppercase">
      {CATEGORY_LABELS[category]}
    </span>
  )
}
