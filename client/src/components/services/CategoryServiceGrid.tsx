import { useMemo, useState } from 'react';
import { ServiceListings } from '../../constants/serviceListings';
import type { PopularService } from '../../constants/popularServices';
import { ServiceCategories } from '../../constants/services';
import type { ServiceCategoryKey } from '../../constants/services';
import { ServiceCard } from './ServiceCard';
import { useGet } from '../../api/API';

type SortKey = 'popular' | 'rating' | 'priceLow' | 'priceHigh';

const SortOptions: Record<SortKey, { label: string; compare: (a: PopularService, b: PopularService) => number }> = {
  popular: { label: 'Most popular', compare: (a, b) => b.reviews - a.reviews },
  rating: { label: 'Top rated', compare: (a, b) => b.rating - a.rating },
  priceLow: { label: 'Price: low to high', compare: (a, b) => a.price - b.price },
  priceHigh: { label: 'Price: high to low', compare: (a, b) => b.price - a.price },
};

interface CategoryServiceGridProps {
  category: ServiceCategoryKey;
}

/** Sort control and vendor cards for one category. */
export function CategoryServiceGrid({ category }: CategoryServiceGridProps) {
  const [sort, setSort] = useState<SortKey>('popular');
  const title = ServiceCategories.find((c) => c.key === category)?.navLabel ?? category;

  const services = useMemo(
    () => ServiceListings.filter((s) => s.category === category).sort(SortOptions[sort].compare),
    [category, sort],
  );

  const Foods = useGet('getFoods', { params: { category } });

  return (
    <section className="container-page pt-8 pb-16" aria-label={`${title} services`}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          <strong className="text-ink">{services.length}</strong> {services.length === 1 ? 'service' : 'services'}
        </p>
        <label className="flex items-center gap-2 text-xs text-muted">
          Sort by
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="h-9 cursor-pointer rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-ink focus:border-gold-400 focus:outline-none"
          >
            {(Object.keys(SortOptions) as SortKey[]).map((key) => (
              <option key={key} value={key}>
                {SortOptions[key].label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {services.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center text-sm text-muted">
          Vendors for {title} are coming soon.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((service) => (
            <li key={service.id}>
              <ServiceCard service={service} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
