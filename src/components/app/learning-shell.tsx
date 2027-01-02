"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BookOpen,
  Code2,
  Crown,
  Globe2,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { signOutAction } from "@/lib/actions/auth";
import { cn, initials } from "@/lib/utils";
import { AiTutorShellActionsContext } from "@/components/app/ai-tutor-shell-context";

const ImmersiveShellContext = React.createContext<(immersive: boolean) => void>(() => undefined);

export function useImmersiveShell() {
  return React.useContext(ImmersiveShellContext);
}

const navigationGroups: { label: string; items: { href: string; label: string; icon: LucideIcon }[] }[] = [
  {
    label: "Belajar",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/courses", label: "Kursus", icon: BookOpen },
      { href: "/dashboard/certificates", label: "Sertifikat", icon: Award },
    ],
  },
  {
    label: "Tools",
    items: [
      { href: "/ai-tutor", label: "AI Tutor", icon: Sparkles },
      { href: "/playground", label: "Playground", icon: Code2 },
      { href: "/webku", label: "WebKu", icon: Globe2 },
    ],
  },
];

function isNavActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === href;
  if (href === "/dashboard/certificates") {
    return pathname === href || pathname.startsWith(`${href}/`) || pathname.startsWith("/certificates/");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function pageTitle(pathname: string): string {
  const item = navigationGroups.flatMap((group) => group.items).find(({ href }) =>
    isNavActive(pathname, href),
  );
  if (item) return item.label;
  if (pathname.startsWith("/settings")) return "Pengaturan";
  if (pathname.startsWith("/learn/")) return "Ruang belajar";
  return "Area belajar";
}

function SidebarContent({
  brandName,
  logoUrl,
  name,
  email,
  pathname,
  collapsed,
  onNavigate,
}: {
  brandName: string;
  logoUrl: string | null;
  name: string;
  email: string;
  pathname: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={cn("flex h-[4.875rem] shrink-0 items-center border-b border-line px-5", collapsed && "md:justify-center md:px-2")}>
        <Logo
          href="/dashboard"
          src={logoUrl}
          showWordmark={false}
          className="shrink-0"
        />
        <span className={cn("ml-2 truncate font-display text-lg font-semibold tracking-[-0.02em] text-ink", collapsed && "md:hidden")}>
          {brandName}
        </span>
      </div>

      <nav aria-label="Navigasi area belajar" className="flex-1 overflow-y-auto px-3 py-5">
        {navigationGroups.map((group) => (
          <div key={group.label} className="mb-6 last:mb-0">
            <p className={cn("mb-2 px-2 text-[0.68rem] font-medium uppercase tracking-[0.12em] text-muted", collapsed && "md:sr-only")}>
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map(({ href, label, icon: Icon }) => {
                const active = isNavActive(pathname, href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? label : undefined}
                      className={cn(
                        "relative flex min-h-10 items-center gap-3 rounded-[6px] px-2.5 text-sm transition-colors",
                        collapsed && "md:justify-center md:px-0",
                        active
                          ? "bg-accent-soft font-medium text-accent-text"
                          : "text-ink-soft hover:bg-surface-2 hover:text-ink",
                      )}
                    >
                      <Icon className="size-[17px] shrink-0" aria-hidden="true" />
                      <span className={cn("truncate", collapsed && "md:hidden")}>{label}</span>
                      {href === "/webku" ? (
                        <>
                          <span className={cn("ml-auto rounded-[3px] bg-accent-soft px-1 py-0.5 font-mono text-[8px] uppercase tracking-[0.08em] text-accent-text", collapsed && "md:hidden")}>New</span>
                          <span className={cn("absolute right-1 top-1.5 hidden size-1.5 rounded-full bg-accent", collapsed && "md:block")} aria-label="Fitur baru" />
                        </>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        <div className="space-y-1 border-t border-line pt-4">
          <Link
            href="/upgrade"
            onClick={onNavigate}
            aria-current={pathname.startsWith("/upgrade") ? "page" : undefined}
            title={collapsed ? "Upgrade" : undefined}
            className={cn(
              "flex min-h-10 items-center gap-3 rounded-[6px] px-2.5 text-sm transition-colors",
              collapsed && "md:justify-center md:px-0",
              pathname.startsWith("/upgrade") ? "bg-accent-soft font-medium text-accent-text" : "text-ink-soft hover:bg-surface-2 hover:text-ink",
            )}
          >
            <Crown className="size-[17px] shrink-0" aria-hidden="true" />
            <span className={cn("truncate", collapsed && "md:hidden")}>Upgrade</span>
          </Link>
          <Link
            href="/settings"
            onClick={onNavigate}
            aria-current={pathname.startsWith("/settings") ? "page" : undefined}
            title={collapsed ? "Pengaturan" : undefined}
            className={cn(
              "flex min-h-10 items-center gap-3 rounded-[6px] px-2.5 text-sm transition-colors",
              collapsed && "md:justify-center md:px-0",
              pathname.startsWith("/settings")
                ? "bg-accent-soft font-medium text-accent-text"
                : "text-ink-soft hover:bg-surface-2 hover:text-ink",
            )}
          >
            <Settings className="size-[17px] shrink-0" aria-hidden="true" />
            <span className={cn("truncate", collapsed && "md:hidden")}>Pengaturan</span>
          </Link>
        </div>
      </nav>

      <div className="shrink-0 border-t border-line p-3">
        <div className={cn("flex items-center gap-3 rounded-[6px] p-2", collapsed && "md:justify-center md:p-1")}>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface-2 font-mono text-xs font-medium text-ink-soft" aria-hidden="true">
            {initials(name)}
          </span>
          <div className={cn("min-w-0 flex-1", collapsed && "md:hidden")}>
            <p className="truncate text-sm font-medium text-ink">{name}</p>
            <p className="truncate text-xs text-muted">{email}</p>
          </div>
        </div>
        <form action={signOutAction} className="mt-1">
          <button
            type="submit"
            title={collapsed ? "Keluar" : undefined}
            className={cn(
              "flex min-h-9 w-full items-center gap-3 rounded-[6px] px-2.5 text-sm text-muted transition-colors hover:bg-danger-soft hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text",
              collapsed && "md:justify-center md:px-0",
            )}
          >
            <LogOut className="size-4 shrink-0" aria-hidden="true" />
            <span className={cn(collapsed && "md:hidden")}>Keluar</span>
          </button>
        </form>
      </div>
    </div>
  );
}

export function LearningShell({
  children,
  brandName,
  logoUrl,
  name,
  email,
}: {
  children: React.ReactNode;
  brandName: string;
  logoUrl: string | null;
  name: string;
  email: string;
}) {
  const pathname = usePathname();
  const isAiTutorPage = pathname === "/ai-tutor";
  const [collapseState, setCollapseState] = React.useState({
    pathname,
    collapsed: isAiTutorPage,
  });
  const collapsed = collapseState.pathname === pathname ? collapseState.collapsed : isAiTutorPage;
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [immersive, setImmersive] = React.useState(false);
  const currentTitle = pageTitle(pathname);

  const shellActions = {
    navigationToggle: (
      <button
        type="button"
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-[5px] text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text motion-reduce:transition-none"
        aria-label="Buka atau ciutkan navigasi utama"
        aria-expanded={mobileOpen || !collapsed}
        title="Navigasi utama"
        onClick={() => {
          if (window.matchMedia("(min-width: 768px)").matches) {
            setCollapseState({ pathname, collapsed: !collapsed });
          } else {
            setMobileOpen(true);
          }
        }}
      >
        <Menu className="size-[18px]" aria-hidden="true" />
      </button>
    ),
    themeToggle: <ThemeToggle className="size-8" />,
    accountAvatar: (
      <Link
        href="/settings"
        aria-label={`Pengaturan akun ${name}`}
        title={name}
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-ink transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
      >
        {initials(name)}
      </Link>
    ),
  };

  return (
    <ImmersiveShellContext.Provider value={setImmersive}>
    <div className={cn(
      "min-h-dvh bg-canvas md:grid",
      isAiTutorPage && "h-dvh overflow-hidden",
      immersive && "h-dvh overflow-hidden md:grid-cols-1",
      !immersive && (collapsed ? "md:grid-cols-[4.5rem_minmax(0,1fr)]" : "md:grid-cols-[16rem_minmax(0,1fr)]"),
    )}>
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Tutup navigasi"
          className="fixed inset-0 z-40 bg-black/45 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 flex w-72 -translate-x-full flex-col border-r border-line bg-surface transition-transform md:sticky md:top-0 md:z-20 md:h-dvh md:w-auto md:translate-x-0",
        mobileOpen && "translate-x-0",
        immersive && "hidden",
      )}>
        <SidebarContent
          brandName={brandName}
          logoUrl={logoUrl}
          name={name}
          email={email}
          pathname={pathname}
          collapsed={collapsed}
          onNavigate={() => setMobileOpen(false)}
        />
      </aside>

      <div className={cn("flex min-h-dvh min-w-0 flex-col", isAiTutorPage && "h-dvh min-h-0 overflow-hidden", immersive && "h-dvh min-h-0 overflow-hidden")}>
        {!isAiTutorPage && !immersive ? (
          <header className="sticky top-0 z-30 flex h-[4.875rem] shrink-0 items-center gap-3 border-b border-line bg-canvas/95 px-4 backdrop-blur sm:px-6 lg:px-8">
            <button
              type="button"
              className="inline-flex size-9 items-center justify-center rounded-[5px] text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text md:hidden"
              aria-label="Buka navigasi"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-[18px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="hidden size-9 items-center justify-center rounded-[5px] text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text md:inline-flex"
              aria-label={collapsed ? "Perluas navigasi" : "Ciutkan navigasi"}
              aria-expanded={!collapsed}
              onClick={() => setCollapseState({ pathname, collapsed: !collapsed })}
            >
              <Menu className="size-[18px]" aria-hidden="true" />
            </button>
            <span aria-hidden="true" className="hidden h-7 w-px bg-line sm:block" />
            <span className="truncate text-sm text-ink-soft">{currentTitle}</span>
            <div className="ml-auto flex items-center gap-2">
              <ThemeToggle />
              <Link
                href="/settings"
                aria-label={`Pengaturan akun ${name}`}
                title={name}
                className="flex size-9 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-ink transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                {initials(name)}
              </Link>
            </div>
          </header>
        ) : null}
        <main
          id="main-content"
          className={cn("min-w-0 flex-1", isAiTutorPage && "min-h-0 overflow-hidden", immersive && "h-dvh min-h-0 overflow-hidden")}
        >
          <AiTutorShellActionsContext.Provider value={shellActions}>
            {children}
          </AiTutorShellActionsContext.Provider>
        </main>
      </div>
    </div>
    </ImmersiveShellContext.Provider>
  );
}
