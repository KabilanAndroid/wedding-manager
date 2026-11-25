import { CategoryBanner } from '../../components/services/CategoryBanner';
import { CategoryServiceGrid } from '../../components/services/CategoryServiceGrid';

/** /services/makeup-mehendi */
export function MakeupMehendiPage() {
  return (
    <main>
      <CategoryBanner
        category="makeup-mehendi"
        intro="Bridal makeup artists, hairstylists and mehendi artists who come to your home or the mandapam on the day."
        highlights={['Trial session before the wedding', 'Bridal & family packages', 'Home and venue visits']}
      />

      {/* Makeup & mehendi-only sections go here, e.g. bridal looks or mehendi designs */}

      <CategoryServiceGrid category="makeup-mehendi" />
    </main>
  );
}
