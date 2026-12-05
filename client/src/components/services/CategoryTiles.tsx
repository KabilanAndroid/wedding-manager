import { Sparkles, UtensilsCrossed } from 'lucide-react';
import { useServiceCategories } from '../../hooks/useServiceCategories';
import { Link } from '../common/Link';

interface CategoryTilesProps {
  /** Show at most this many tiles (Food counts as one). Omit to show all. */
  max?: number;
  /** Grid columns, e.g. "grid-cols-2 md:grid-cols-3 lg:grid-cols-6" */
  gridClass: string;
}

const tileClass =
  'flex h-full flex-col items-center gap-1.5 rounded-2xl border border-line bg-white px-3 pt-5 pb-4.5 text-center transition hover:-translate-y-0.5 hover:border-gold-300 hover:shadow-card';
const iconBox = 'mb-3 grid size-10.5 place-items-center overflow-hidden rounded-[10px] bg-gold-50 text-saffron';

/** Category cards: Food first, then every active category from the database (image, name, count). */
export function CategoryTiles({ max, gridClass }: CategoryTilesProps) {
  const { categories, loading } = useServiceCategories();
  const shown = max ? categories.slice(0, max - 1) : categories;

  return (
    <ul className={`grid gap-3 ${gridClass}`}>
      {/* Food has its own table, so it is always the first tile */}
      <li>
        <Link to="serviceCategory" params={{ category: 'food' }} className={tileClass}>
          <span className={iconBox} aria-hidden="true">
            <UtensilsCrossed size={20} strokeWidth={1.75} />
          </span>
          <span className="text-xs font-bold text-maroon-900">Food</span>
          <span className="text-[9px] text-muted">Caterers &amp; menus</span>
        </Link>
      </li>

      {shown.map((c) => (
        <li key={c.id}>
          <Link to="serviceCategory" params={{ category: c.slug }} className={tileClass}>
            <span className={iconBox} aria-hidden="true">
              {c.image ? (
                <img src={c.image} alt="" loading="lazy" className="size-full object-cover" />
              ) : (
                <Sparkles size={20} strokeWidth={1.75} />
              )}
            </span>
            <span className="text-xs font-bold text-maroon-900">{c.name}</span>
            <span className="text-[9px] text-muted">
              {c.count} {c.count === 1 ? 'service' : 'services'}
            </span>
          </Link>
        </li>
      ))}

      {/* grey placeholders while the categories load, so the layout does not jump */}
      {loading &&
        Array.from({ length: Math.max((max ?? 7) - 1, 0) }, (_, i) => (
          <li key={`skeleton-${i}`} aria-hidden="true">
            <div className="h-full min-h-31 animate-pulse rounded-2xl border border-line bg-white/60" />
          </li>
        ))}
    </ul>
  );
}
