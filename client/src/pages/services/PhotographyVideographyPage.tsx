import { CategoryBanner } from '../../components/services/CategoryBanner';
import { CategoryServiceGrid } from '../../components/services/CategoryServiceGrid';

/** /services/photography-videography */
export function PhotographyVideographyPage() {
  return (
    <main>
      <CategoryBanner
        category="photography-videography"
        intro="Candid and traditional photographers, videographers and album designers for every function from nichayathartham to reception."
        highlights={['Candid + traditional teams', 'Drone and live streaming', 'Album delivered in 30 days']}
      />

      {/* Photography-only sections go here, e.g. a portfolio gallery */}

      <CategoryServiceGrid category="photography-videography" />
    </main>
  );
}
