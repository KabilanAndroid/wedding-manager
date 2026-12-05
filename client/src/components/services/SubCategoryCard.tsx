import { useState } from 'react';
import { Heart, Sparkles } from 'lucide-react';
import { formatRupees } from '../../utils/format';

/** One active sub-category from GET /api/services/categories/:slug/subcategories. */
export interface PublicSubCategory {
  id: number;
  name: string;
  description: string | null;
  price: string | number; // MySQL DECIMAL arrives as a string, e.g. "2500.00"
  image: string | null;
}

interface SubCategoryCardProps {
  item: PublicSubCategory;
  /** Parent category name, shown small above the title */
  categoryName: string;
}

/** Card for one sub-category on a category page (image, name, description, price). */
export function SubCategoryCard({ item, categoryName }: SubCategoryCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition hover:-translate-y-0.5 hover:shadow-card">
      <div className="relative aspect-[3/2] overflow-hidden bg-gold-50">
        {imageFailed || !item.image ? (
          <div className="grid size-full place-items-center bg-linear-to-br from-gold-50 via-gold-300/40 to-marigold-600/30 text-marigold-700">
            <Sparkles size={48} strokeWidth={1.25} aria-hidden="true" />
          </div>
        ) : (
          <img
            src={item.image}
            alt=""
            loading="lazy"
            onError={() => setImageFailed(true)}
            className="size-full object-cover transition duration-500 group-hover:scale-105"
          />
        )}

        <button
          type="button"
          onClick={() => setSaved((s) => !s)}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${item.name} from wishlist` : `Save ${item.name} to wishlist`}
          className="absolute top-3 right-3 grid size-8 cursor-pointer place-items-center rounded-full bg-white/95 text-maroon-900 shadow-sm transition hover:scale-110"
        >
          <Heart size={15} className={saved ? 'fill-red-600 text-red-600' : ''} aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-1 flex-col px-3.5 pt-4 pb-3.5">
        <p className="text-[9px] font-bold tracking-wider text-muted uppercase">{categoryName}</p>
        <h3 className="mt-1 text-[15px] leading-snug text-maroon-900">{item.name}</h3>
        {item.description && <p className="mt-1.5 line-clamp-2 text-xs text-muted">{item.description}</p>}

        <div className="mt-auto flex items-end justify-between border-t border-line pt-3">
          <p className="leading-tight">
            <span className="text-[9px] text-muted">Starting from</span>
            <span className="block text-base font-bold text-ink">{formatRupees(Number(item.price))}</span>
          </p>
          <span className="rounded bg-gold-50 px-1.5 py-0.5 text-[9px] font-bold text-marigold-700">New</span>
        </div>
      </div>
    </article>
  );
}
