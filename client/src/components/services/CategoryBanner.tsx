import { Check, ChevronRight } from 'lucide-react';
import { ServiceCategories } from '../../constants/services';
import type { ServiceCategoryKey } from '../../constants/services';
import { Link } from '../common/Link';
import { CategoryIcons } from './categoryIcons';

interface CategoryBannerProps {
  category: ServiceCategoryKey;
  /** One or two sentences under the title. */
  intro: string;
  /** Short selling points shown as ticks in the banner. */
  highlights: readonly string[];
}

/** Maroon banner at the top of a category page: breadcrumb, icon, title, intro and highlights. */
export function CategoryBanner({ category, intro, highlights }: CategoryBannerProps) {
  const meta = ServiceCategories.find((c) => c.key === category);
  const Icon = CategoryIcons[category];
  const title = meta?.navLabel ?? category;

  return (
    <section className="bg-maroon-800 text-white">
      <div className="container-page py-10 sm:py-12">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1 text-[11px] text-white/70">
            <li>
              <Link to="home" className="hover:text-gold-300">
                Home
              </Link>
            </li>
            <li className="inline-flex items-center gap-1">
              <ChevronRight size={12} aria-hidden="true" />
              <Link to="services" className="hover:text-gold-300">
                All Services
              </Link>
            </li>
            <li aria-current="page" className="inline-flex items-center gap-1 text-white">
              <ChevronRight size={12} aria-hidden="true" />
              {title}
            </li>
          </ol>
        </nav>

        <div className="mt-6 flex items-start gap-4">
          <span className="grid size-13 shrink-0 place-items-center rounded-2xl bg-gold-50 text-saffron" aria-hidden="true">
            <Icon size={26} strokeWidth={1.75} />
          </span>
          <div>
            <h1 className="text-[clamp(28px,4vw,40px)] leading-tight font-medium tracking-tight">{title}</h1>
            {meta && <p className="mt-1 text-xs font-bold text-gold-300">{meta.count}</p>}
          </div>
        </div>

        <p className="mt-4 max-w-150 text-sm text-white/85">{intro}</p>

        <ul className="mt-5 flex flex-wrap gap-2">
          {highlights.map((h) => (
            <li
              key={h}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold"
            >
              <Check size={12} className="text-gold-400" aria-hidden="true" />
              {h}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
