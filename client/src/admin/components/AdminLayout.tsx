import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  Bell,
  CalendarHeart,
  ChevronRight,
  CreditCard,
  ExternalLink,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  Star,
  TicketPercent,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link } from '../../components/common/Link';
import type { RouteKey } from '../../constants/routes';
import { useNavigation } from '../../hooks/useNavigation';
import { useAdminAuth } from '../context/AdminAuthContext';

type AdminRoute = Extract<RouteKey, 'adminDashboard' | 'adminUsers' | 'adminCategories' | 'adminEventspage' | 'adminOrderHistory'
  | 'adminSubCategories' | 'adminFoodAndCatering' | 'adminPackageAndPricing'
  | 'adminPayments' | 'adminCouponsAndOffers' | 'adminReviewsAndRatings'
  | 'adminNotification' | 'adminSettings'>;

type NavItem = { to: AdminRoute; label: string; icon: LucideIcon };

/** Sidebar items, grouped. Each route also needs a page in AdminApp's AdminPages. */
const NavGroups: { title: string; items: NavItem[] }[] = [
  {
    title: 'Overview',
    items: [
      { to: 'adminDashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: 'adminEventspage', label: 'Events', icon: CalendarHeart },
      { to: 'adminOrderHistory', label: 'Orders', icon: ShoppingBag },
      { to: 'adminUsers', label: 'Users', icon: Users },
    ],
  },
  {
    title: 'Services',
    items: [
      { to: 'adminCategories', label: 'Categories', icon: LayoutGrid },
      { to: 'adminSubCategories', label: 'Sub Categories', icon: Layers },
      { to: 'adminFoodAndCatering', label: 'Food & Catering', icon: UtensilsCrossed },
      { to: 'adminPackageAndPricing', label: 'Packages & Pricing', icon: Package },
    ],
  },
  {
    title: 'Sales',
    items: [
      { to: 'adminPayments', label: 'Payments', icon: CreditCard },
      { to: 'adminCouponsAndOffers', label: 'Coupons & Offers', icon: TicketPercent },
      { to: 'adminReviewsAndRatings', label: 'Reviews & Ratings', icon: Star },
    ],
  },
  {
    title: 'System',
    items: [
      { to: 'adminNotification', label: 'Notifications', icon: Bell },
      { to: 'adminSettings', label: 'Settings', icon: Settings },
    ],
  },
];

// Active item: soft gold glow, gold text, gold bar on the left, gold icon tile
const navLink =
  'group relative flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium text-white/70 transition-all duration-200 ' +
  'hover:translate-x-0.5 hover:bg-white/6 hover:text-white ' +
  'aria-[current=page]:bg-gradient-to-r aria-[current=page]:from-gold-400/20 aria-[current=page]:to-transparent aria-[current=page]:font-semibold aria-[current=page]:text-gold-300 ' +
  'before:absolute before:top-1/2 before:-left-3 before:h-0 before:w-1 before:-translate-y-1/2 before:rounded-r-full before:bg-gold-400 before:transition-all aria-[current=page]:before:h-6';

const navIcon =
  'grid size-8 shrink-0 place-items-center rounded-lg bg-white/5 text-white/70 transition-colors ' +
  'group-hover:bg-white/10 group-hover:text-white ' +
  'group-aria-[current=page]:bg-gold-400 group-aria-[current=page]:text-maroon-900 group-aria-[current=page]:shadow-md group-aria-[current=page]:shadow-gold-500/30';

/** Shell for every signed-in admin page: sidebar navigation plus a slim top bar. */
export function AdminLayout({ children }: { children: ReactNode }) {
  const { admin, signOut } = useAdminAuth();
  const { isActive } = useNavigation();
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="min-h-svh bg-cream lg:flex">
      {/* Mobile backdrop */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={closeMenu} aria-hidden="true" />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-gradient-to-b from-maroon-700 via-maroon-900 to-[#2a0a11] text-white shadow-2xl shadow-black/30 transition-transform lg:sticky lg:top-0 lg:h-svh lg:translate-x-0 ${
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* thin gold line along the right edge */}
        <div className="pointer-events-none absolute inset-y-0 right-0 w-px bg-gradient-to-b from-gold-400/0 via-gold-400/40 to-gold-400/0" aria-hidden="true" />

        <div className="flex min-h-18 items-center justify-between gap-2 px-5 pt-2">
          <Link to="adminDashboard" onClick={closeMenu} className="flex items-center gap-3">
            <span
              className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-gold-300 to-saffron text-lg font-bold text-maroon-900 shadow-lg shadow-gold-500/25 ring-2 ring-gold-300/30"
              aria-hidden="true"
            >
              க
            </span>
            <span className="text-[15px] leading-tight font-bold tracking-tight">
              Kalyana Manager
              <span className="mt-0.5 block text-[10px] font-semibold tracking-[0.2em] text-gold-300 uppercase">Admin Panel</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={closeMenu}
            className="cursor-pointer rounded-md p-1.5 text-white/75 hover:bg-white/8 lg:hidden"
            aria-label="Close menu"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="mx-5 my-2 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" aria-hidden="true" />

        <nav
          className="admin-sidebar-scroll flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-3"
          aria-label="Admin"
        >
          {NavGroups.map((group) => (
            <div key={group.title}>
              <p className="mb-1.5 px-2.5 text-[10px] font-bold tracking-[0.18em] text-gold-300/60 uppercase">
                {group.title}
              </p>
              <div className="flex flex-col gap-0.5">
                {group.items.map(({ to, label, icon: Icon }) => (
                  <Link
                    key={to}
                    to={to}
                    onClick={closeMenu}
                    className={navLink}
                    aria-current={isActive(to) ? 'page' : undefined}
                  >
                    <span className={navIcon}>
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    <span className="flex-1 truncate">{label}</span>
                    <ChevronRight
                      size={14}
                      className="opacity-0 transition-opacity group-hover:opacity-60 group-aria-[current=page]:opacity-80"
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* signed-in admin card */}
        <div className="m-3 rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur">
          <div className="flex items-center gap-3">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-gold-300 to-saffron text-sm font-bold text-maroon-900 uppercase"
              aria-hidden="true"
            >
              {admin?.name?.charAt(0) ?? 'A'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold">{admin?.name ?? 'Admin'}</p>
              <p className="text-[11px] text-white/50">Administrator</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link
              to="home"
              className="flex items-center justify-center gap-1.5 rounded-lg bg-white/8 px-2 py-1.5 text-[11px] font-semibold text-white/80 transition hover:bg-white/15 hover:text-white"
            >
              <ExternalLink size={12} aria-hidden="true" />
              View site
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-gold-400/15 px-2 py-1.5 text-[11px] font-semibold text-gold-300 transition hover:bg-gold-400 hover:text-maroon-900"
            >
              <LogOut size={12} aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
          <div className="container-page flex min-h-15 items-center gap-4 py-2.5">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="cursor-pointer rounded-md p-1.5 text-maroon-900 hover:bg-gold-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu size={20} aria-hidden="true" />
            </button>

            <div className="ml-auto flex items-center gap-4">
              <span className="max-w-40 truncate text-xs font-semibold text-maroon-900">{admin?.name}</span>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-[11px] font-bold text-maroon-900 hover:border-gold-400 hover:bg-gold-50"
              >
                <LogOut size={13} aria-hidden="true" />
                Sign out
              </button>
            </div>
          </div>
        </header>

        {children}
      </div>
    </div>
  );
}
