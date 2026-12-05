import type { ComponentType } from 'react';
import { FoodPage } from './FoodPage';
import { ReviewsPage } from './ReviewsPage';

export { AllServicesPage } from './AllServicesPage';
export { DbCategoryPage } from './DbCategoryPage';

/**
 * Fixed pages that are NOT rows in the categories table.
 * Every other /services/<slug> is a category from the database → DbCategoryPage.
 */
export const FixedCategoryPages: Record<string, ComponentType> = {
  food: FoodPage, // has its own food_items table
  reviews: ReviewsPage,
};
