import {
  ArrowLeftRight, Sparkles, ChartColumn, LayoutDashboard, Lightbulb, LogOut, Menu, Receipt, Settings,
  Upload, Wallet, type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { loadUser, logout, saveUser } from "../api/client";
import type { Participant } from "../api/types";
import { Logo } from "./Brand";
import { Dialog } from "./Bits";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  bOnly?: boolean;
  tabB?: boolean; // в нижней панели для группы B
  tabA?: boolean; // в нижней панели для группы A
  service?: boolean; // нижний блок меню
}

const NAV: NavItem[] = [
  { to: "/", label: "Обзор", icon: LayoutDashboard, tabB: true, tabA: true },
  { to: "/money", label: "Деньги", icon: Wallet, bOnly: true, tabB: true },
  { to: "/operations", label: "Операции", icon: ArrowLeftRight, tabB: true, tabA: true },
  { to: "/analytics", label: "Выручка", icon: ChartColumn, tabA: true },
  { to: "/expenses", label: "Расходы", icon: Receipt, bOnly: true },
  { to: "/advice", label: "Советы", icon: Lightbulb, bOnly: true, tabB: true },
  { to: "/advisor", label: "Советник", icon: Sparkles, bOnly: true },
  { to: "/import", label: "Импорт данных", icon: Upload, service: true },
  { to: "/settings", label: "Настройки", icon: Settings, service: true },
];

function SideLink({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.to === "/"}
      className="side-link"
    >
      <Icon className="size-[19px] shrink-0" strokeWidth={1.85} aria-hidden />
      {item.label}
    </NavLink>
  );
}

export default function AppShell() {
  const [user, setUser] = useState(loadUser);
  const syncProfile = useCallback((profile: Participant) => {
    if (!user || profile.phone !== user.phone || profile.name === user.name) return;
    const updated = { ...user, name: profile.name };
    saveUser(updated);
    setUser(updated);
  }, [user]);
  const navigate = useNavigate();
  const location = useLocation();
  const [more, setMore] = useState(false);
  const isB = user?.group_type === "B";
  const items = NAV.filter((n) => !n.bOnly || isB);
  const main = items.filter((n) => !n.service);
  const service = items.filter((n) => n.service);
  const tabs = items.filter((n) => (isB ? n.tabB : n.tabA));
  const rest = items.filter((n) => !tabs.includes(n));

  const name = user?.name || "Мой бизнес";
  const initials = name.match(/[\p{L}\p{N}]+/gu)?.slice(0, 2).map((w) => w[0]).join("").toUpperCase();

  useEffect(() => {
    setMore(false);
    if (!location.hash) window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  const signOut = () => void logout().then(() => navigate("/login", { replace: true }));

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only z-50 rounded-lg bg-card px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        К содержимому
      </a>

      {/* боковое меню на широком экране */}
      <aside className="sidebar fixed inset-y-0 left-0 z-30 hidden flex-col overflow-y-auto border-r border-line bg-card px-4 py-6 lg:flex">
        <Link to="/" className="mx-2 inline-flex self-start"><Logo /></Link>
        <nav aria-label="Разделы" className="mt-10 flex flex-1 flex-col gap-1">
          {main.map((n) => <SideLink key={n.to} item={n} />)}
          <div className="mx-3 my-4 border-t border-line" />
          {service.map((n) => <SideLink key={n.to} item={n} />)}
        </nav>
        <div className="mt-8 flex items-center gap-1 border-t border-line pt-5">
          <Link to="/settings" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1 hover:bg-bg" title={name}>
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand" aria-hidden>{initials}</span>
            <span className="min-w-0">
              <span className="line-clamp-2 text-sm leading-tight font-semibold wrap-anywhere">{name}</span>
              <span className="block text-xs text-ink-2">{user?.phone}</span>
            </span>
          </Link>
          <button type="button" onClick={signOut} className="icon-btn shrink-0" aria-label="Выйти" title="Выйти">
            <LogOut className="size-4.5" />
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-card/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link to="/" className="inline-flex"><Logo /></Link>
        <Link to="/settings" aria-label="Профиль и настройки" className="grid size-10 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand">{initials}</Link>
      </header>

      <main id="main" className="pb-28 lg:pb-12 lg:pl-[var(--sidebar)]">
        <div className="mx-auto max-w-[1392px] px-4 pt-5 sm:px-6 lg:pt-8 xl:px-9">
          <Outlet context={syncProfile} />
        </div>
      </main>

      {/* нижняя панель на телефоне */}
      <nav
        aria-label="Разделы"
        className="mobile-tabs fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {tabs.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-1 py-2.5 text-caption font-semibold ${isActive ? "text-brand" : "text-ink-2"}`
            }
          >
            <Icon className="size-5.5" strokeWidth={1.9} />
            {label}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMore(true)}
          className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-caption font-semibold ${rest.some((n) => n.to === location.pathname) ? "text-brand" : "text-ink-2"}`}
          aria-haspopup="dialog"
        >
          <Menu className="size-5.5" strokeWidth={1.9} />
          Ещё
        </button>
      </nav>

      <Dialog open={more} onClose={() => setMore(false)} title="Ещё разделы" sheet>
        <div className="flex flex-col gap-1 pb-2">
          {rest.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-[10px] px-3 py-3 text-base font-medium ${isActive ? "bg-brand-soft text-brand" : "text-ink hover:bg-bg"}`
              }
            >
              <Icon className="size-5" strokeWidth={1.9} />
              {label}
            </NavLink>
          ))}
          <button type="button" onClick={signOut} className="flex items-center gap-3 rounded-[10px] px-3 py-3 text-base font-medium text-crit hover:bg-crit-soft">
            <LogOut className="size-5" /> Выйти
          </button>
        </div>
      </Dialog>
    </div>
  );
}
