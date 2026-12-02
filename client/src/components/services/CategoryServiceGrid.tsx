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

/** A section on the page (e.g. "Single items") holding one or more card lists (e.g. Veg, Non-Veg). */
interface Subgroup {
  key: string;
  heading: string | null;
  diet?: FoodItem['dietaryType'];
  items: PopularService[];
}
interface Group {
  key: string;
  heading: string | null;
  subgroups: Subgroup[];
}

/** The familiar Indian food mark: green square + dot for veg, red for non-veg. */
function DietMark({ diet }: { diet?: FoodItem['dietaryType'] }) {
  if (!diet) return null;
  const color = diet === 'Vegetarian' ? 'border-green-700 text-green-700' : 'border-red-700 text-red-700';
  return (
    <span className={`grid size-3.5 place-items-center rounded-[3px] border-[1.5px] ${color}`} aria-hidden="true">
      <span className="size-1.5 rounded-full bg-current" />
    </span>
  );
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

  // Food is split into sections: Combos, then Single items (which is split again into Veg / Non-Veg).
  // Other categories are one plain list. Every list is sorted on its own; empty ones are hidden.
  const groups = useMemo((): Group[] => {
    const compare = SortOptions[sort].compare;
    if (!isFood) {
      const items = ServiceListings.filter((s) => s.category === category).sort(compare);
      return [{ key: 'all', heading: null, subgroups: [{ key: 'all', heading: null, items }] }];
    }
    const foods = foodData?.foods ?? [];
    const pick = (type: FoodItem['itemType'], diet?: FoodItem['dietaryType']) =>
      foods
        .filter((f) => f.itemType === type && (!diet || f.dietaryType === diet))
        .map(foodToService)
        .sort(compare);

    const all: Group[] = [
      { key: 'combo', heading: 'Combos', subgroups: [{ key: 'combo', heading: null, items: pick('combo') }] },
      {
        key: 'single',
        heading: 'Single items',
        subgroups: [
          { key: 'veg', heading: 'Vegetarian', diet: 'Vegetarian', items: pick('single', 'Vegetarian') },
          { key: 'nonveg', heading: 'Non-Vegetarian', diet: 'Non-Vegetarian', items: pick('single', 'Non-Vegetarian') },
        ],
      },
    ];
    // drop empty subgroups, then groups left with nothing
    return all
      .map((g) => ({ ...g, subgroups: g.subgroups.filter((s) => s.items.length > 0) }))
      .filter((g) => g.subgroups.length > 0);
  }, [isFood, foodData, category, sort]);

  const countOf = (g: Group) => g.subgroups.reduce((sum, s) => sum + s.items.length, 0);
  const total = groups.reduce((sum, g) => sum + countOf(g), 0);

  return (
    <section className="container-page pt-8 pb-16" aria-label={`${title} services`}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          <strong className="text-ink">{total}</strong> {total === 1 ? 'service' : 'services'}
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
      ) : total === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center text-sm text-muted">
          Vendors for {title} are coming soon.
        </p>
      ) : (
        <div className="space-y-10">
          {groups.map((group) => (
            <div key={group.key}>
              {group.heading && (
                <h2 className="mb-4 text-lg font-medium text-maroon-900">
                  {group.heading} <span className="text-sm text-muted">({countOf(group)})</span>
                </h2>
              )}
              <div className="space-y-6">
                {group.subgroups.map((sub) => (
                  <div key={sub.key}>
                    {sub.heading && (
                      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
                        <DietMark diet={sub.diet} />
                        {sub.heading} <span className="font-normal text-muted">({sub.items.length})</span>
                      </h3>
                    )}
                    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      {sub.items.map((service) => (
                        <li key={service.id}>
                          <ServiceCard service={service} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
