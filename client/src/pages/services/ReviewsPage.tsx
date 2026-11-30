import { CategoryBanner } from '../../components/services/CategoryBanner';
import { CategoryServiceGrid } from '../../components/services/CategoryServiceGrid';

/** /services/reviews */
export function ReviewsPage() {
  return (
    <main>
      <CategoryBanner
        category="reviews"
        intro="Honest reviews and ratings from families who booked vendors through Kalyana Manager."
        highlights={['Verified bookings only', 'Ratings for every vendor', 'Photos from real weddings']}
      />

      {/* Reviews-only sections go here, e.g. latest reviews or rating filters */}

      <CategoryServiceGrid category="reviews" />
    </main>
  );
}
