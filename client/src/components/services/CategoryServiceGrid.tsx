import { useMemo, useState } from 'react';
import { ServiceListings } from '../../constants/serviceListings';
import type { PopularService } from '../../constants/popularServices';
import { ServiceCategories } from '../../constants/services';
import type { ServiceCategoryKey } from '../../constants/services';
import { ServiceCard } from './ServiceCard';
import { useGet } from '../../api/API';
import type { FoodItem } from '../../api/ResponseDataType';

type SortKey = 'popular' | 'rating' | 'priceLow' | 'priceHigh';

const SortOptions: Record<SortKey, { label: string; compare: (a: PopularService, b: PopularService) => number }> = {
  popular: { label: 'Most popular', compare: (a, b) => b.reviews - a.reviews },
  rating: { label: 'Top rated', compare: (a, b) => b.rating - a.rating },
  priceLow: { label: 'Price: low to high', compare: (a, b) => a.price - b.price },
  priceHigh: { label: 'Price: high to low', compare: (a, b) => b.price - a.price },
};

/**
 * Turn a food row from the API into the shape ServiceCard expects.
 * The food table has no vendor, rating or reviews yet, so those get neutral values
 * (reviews: 0 makes the card show "New" instead of a star rating).
 */
function foodToService(food: FoodItem): PopularService {
  return {
    id: `food-${food.id}`,
    category: 'food',
    vendor: food.categoryName ?? food.dietaryType,
    title: food.name,
    rating: 0,
    reviews: 0,
    price: Number(food.price), // MySQL DECIMAL arrives as a string like "100.00"
    priceUnit: 'per plate',
    image: food.image ?? '',
  };
}

interface CategoryServiceGridProps {
  category: ServiceCategoryKey;
}

/** Sort control and vendor cards for one category. */
export function CategoryServiceGrid({ category }: CategoryServiceGridProps) {
  const [sort, setSort] = useState<SortKey>('popular');
  const title = ServiceCategories.find((c) => c.key === category)?.navLabel ?? category;

  // Food comes from the API (GET /api/services/food); other categories still use the sample list
  const isFood = category === 'food';
  const { data: foodData, error: foodError, loading: foodLoading } = useGet('getFoods', {
    params: { limit: 50 },
    enabled: isFood, // don't call the food API on the decoration / photography pages
  });

  const services = useMemo(() => {
    const list = isFood
      ? (foodData?.foods ?? []).map(foodToService)
      : ServiceListings.filter((s) => s.category === category);
    return [...list].sort(SortOptions[sort].compare);
  }, [isFood, foodData, category, sort]);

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

      {isFood && foodError ? (
        <p role="alert" className="rounded-2xl bg-red-50 px-6 py-12 text-center text-sm text-red-700">
          Could not load food items. {foodError.message}
        </p>
      ) : isFood && foodLoading && !foodData ? (
        <p className="px-6 py-12 text-center text-sm text-muted">Loading food items…</p>
      ) : services.length === 0 ? (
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
