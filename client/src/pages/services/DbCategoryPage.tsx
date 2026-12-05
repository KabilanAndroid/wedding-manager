import { useEffect, useState } from 'react';
import { ChevronRight, Sparkles } from 'lucide-react';
import { api, toApiError } from '../../api/API';
import { Link } from '../../components/common/Link';
import { SubCategoryCard, type PublicSubCategory } from '../../components/services/SubCategoryCard';
import type { PublicCategory } from '../../hooks/useServiceCategories';

type SortKey = 'priceLow' | 'priceHigh' | 'newest';

const SortLabels: Record<SortKey, string> = {
  priceLow: 'Price: low to high',
  priceHigh: 'Price: high to low',
  newest: 'Newest first',
};

interface Result {
  category: PublicCategory;
  subCategories: PublicSubCategory[];
  total: number;
}

/**
 * /services/<slug> for every category in the database (DJ And Events, Decoration, Snacks, …):
 * banner with the category's name, description and image, then all its active sub-categories.
 */
export function DbCategoryPage({ slug }: { slug: string }) {
  const [sort, setSort] = useState<SortKey>('priceLow');
  // last finished request: which (slug + sort) it was for, and its data or error
  const [result, setResult] = useState<{
    key: string;
    data: Result | null;
    error: { status?: number; message: string } | null;
  } | null>(null);
  const requestKey = `${slug}|${sort}`;

  // load again when the category (URL) or the sort changes
  useEffect(() => {
    let active = true;
    api
      .get<Result>(`/services/categories/${encodeURIComponent(slug)}/subcategories`, {
        params: { sort, limit: 50 },
      })
      .then(({ data: res }) => {
        if (active) setResult({ key: `${slug}|${sort}`, data: res, error: null });
      })
      .catch((err) => {
        if (!active) return;
        const apiError = toApiError(err);
        setResult({
          key: `${slug}|${sort}`,
          data: null,
          error: { status: apiError.status ?? undefined, message: apiError.message },
        });
      });
    return () => {
      active = false;
    };
  }, [slug, sort]);

  // still waiting for the newest request (old rows stay on screen, faded, while a new sort loads)
  const loading = result?.key !== requestKey;
  const data = result?.data ?? null;
  const error = loading ? null : (result?.error ?? null);

  const category = data?.category;
  const items = data?.subCategories ?? [];
  const total = data?.total ?? 0;
  const title = category?.name ?? (error?.status === 404 ? 'Page not found' : '');

  return (
    <main>
      {/* ===================== Banner ===================== */}
      <section className="relative overflow-hidden bg-maroon-800 text-white">
        {/* category image as a faded background, when it has one */}
        {category?.image && (
          <img src={category.image} alt="" className="absolute inset-0 size-full object-cover opacity-15" />
        )}
        <div className="relative container-page py-10 sm:py-12">
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-1 text-[11px] text-white/70">
              <li>
                <Link to="home" className="hover:text-gold-300">Home</Link>
              </li>
              <li className="inline-flex items-center gap-1">
                <ChevronRight size={12} aria-hidden="true" />
                <Link to="services" className="hover:text-gold-300">All Services</Link>
              </li>
              {title && (
                <li aria-current="page" className="inline-flex items-center gap-1 text-white">
                  <ChevronRight size={12} aria-hidden="true" />
                  {title}
                </li>
              )}
            </ol>
          </nav>

          <div className="mt-6 flex items-start gap-4">
            <span className="grid size-13 shrink-0 place-items-center overflow-hidden rounded-2xl bg-gold-50 text-saffron" aria-hidden="true">
              {category?.image ? (
                <img src={category.image} alt="" className="size-full object-cover" />
              ) : (
                <Sparkles size={26} strokeWidth={1.75} />
              )}
            </span>
            <div>
              <h1 className="text-[clamp(28px,4vw,40px)] leading-tight font-medium tracking-tight">
                {title || 'Loading…'}
              </h1>
              {category && (
                <p className="mt-1 text-xs font-bold text-gold-300">
                  {category.count} {category.count === 1 ? 'service' : 'services'}
                </p>
              )}
            </div>
          </div>

          {category?.description && <p className="mt-4 max-w-150 text-sm text-white/85">{category.description}</p>}
        </div>
      </section>

      {/* ===================== Sub-categories ===================== */}
      <section className="container-page pt-8 pb-16" aria-label={`${title} services`}>
        {error ? (
          <p role="alert" className="rounded-2xl bg-red-50 px-6 py-12 text-center text-sm text-red-700">
            {error.status === 404 ? 'This category does not exist.' : `Could not load services. ${error.message}`}
          </p>
        ) : (
          <>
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
                  {(Object.keys(SortLabels) as SortKey[]).map((key) => (
                    <option key={key} value={key}>{SortLabels[key]}</option>
                  ))}
                </select>
              </label>
            </div>

            {loading && !data ? (
              <p className="px-6 py-12 text-center text-sm text-muted">Loading services…</p>
            ) : items.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center text-sm text-muted">
                Services for {title} are coming soon.
              </p>
            ) : (
              <ul className={`grid gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-4 ${loading ? 'opacity-60' : ''}`}>
                {items.map((item) => (
                  <li key={item.id}>
                    <SubCategoryCard item={item} categoryName={title} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </main>
  );
}
