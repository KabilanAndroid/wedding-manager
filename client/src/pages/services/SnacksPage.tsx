import { CategoryBanner } from '../../components/services/CategoryBanner';
import { CategoryServiceGrid } from '../../components/services/CategoryServiceGrid';

/** /services/snacks */
export function SnacksPage() {
  return (
    <main>
      <CategoryBanner
        category="snacks"
        intro="Evening snack counters, sweets and return-gift boxes for the reception and every function before it."
        highlights={['Live snack counters', 'Sweet boxes for return gifts', 'Bulk orders for 500+ guests']}
      />

      {/* Snacks-only sections go here, e.g. counter types or sweet box options */}

      <CategoryServiceGrid category="snacks" />
    </main>
  );
}
