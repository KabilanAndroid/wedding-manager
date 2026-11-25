import { CategoryBanner } from '../../components/services/CategoryBanner';
import { CategoryServiceGrid } from '../../components/services/CategoryServiceGrid';

/** /services/decoration */
export function DecorationPage() {
  return (
    <main>
      <CategoryBanner
        category="decoration"
        intro="Stage, entrance and mandapam decoration with fresh flowers, plus bridal florals and reception table styling."
        highlights={['Fresh flower specialists', 'Theme & colour matching', 'Setup and clean-up included']}
      />

      {/* Decoration-only sections go here, e.g. a theme gallery */}

      <CategoryServiceGrid category="decoration" />
    </main>
  );
}
