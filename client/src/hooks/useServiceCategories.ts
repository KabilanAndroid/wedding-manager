import { useEffect, useState } from 'react';
import { api } from '../api/API';

/** One active category from GET /api/services/categories. */
export interface PublicCategory {
  id: number;
  name: string;
  /** URL part: /services/<slug>, e.g. "dj-and-events" */
  slug: string;
  description: string | null;
  image: string | null;
  /** Number of active sub-categories */
  count: number;
}

// One request shared by the header, the All menu and the pages (loaded once per visit)
let cache: Promise<PublicCategory[]> | null = null;

function loadCategories(): Promise<PublicCategory[]> {
  if (!cache) {
    cache = api
      .get<{ categories: PublicCategory[] }>('/services/categories')
      .then(({ data }) => data.categories ?? [])
      .catch((err) => {
        cache = null; // let the next component try again
        throw err;
      });
  }
  return cache;
}

/** Categories from the database (empty array while loading or if the request fails). */
export function useServiceCategories() {
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    loadCategories()
      .then((list) => active && setCategories(list))
      .catch(() => active && setCategories([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return { categories, loading };
}

/** One link in the header bar / All menu: /services/<key> */
export interface NavCategory {
  key: string;
  label: string;
}

/** Food (own table) + every database category + Reviews, in that order. */
export function useNavCategories(): NavCategory[] {
  const { categories } = useServiceCategories();
  return [
    { key: 'food', label: 'Food' },
    ...categories.map((c) => ({ key: c.slug, label: c.name })),
    { key: 'reviews', label: 'Reviews' },
  ];
}
