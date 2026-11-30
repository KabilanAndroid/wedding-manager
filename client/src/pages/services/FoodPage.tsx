import { CategoryBanner } from '../../components/services/CategoryBanner';
import { CategoryServiceGrid } from '../../components/services/CategoryServiceGrid';

/** /services/food */
export function FoodPage() {
  return (
    <main>
      <CategoryBanner
        category="food"
        intro="Traditional elai saapadu, morning tiffin counters and reception buffets from caterers who cook for big Tamil weddings every week."
        highlights={['Veg & non-veg menus', 'Tasting session before booking', 'Serving staff included']}
      />

      {/* Food-only sections go here, e.g. sample menus or veg / non-veg filters */}

      <CategoryServiceGrid category="food" />
    </main>
  );
}
