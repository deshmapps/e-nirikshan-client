import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  User as UserIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { APP_NAME_MR, DEPT_OWNER_MR, APP_VERSION, DATA_DISCLAIMER_MR } from "@/lib/en/masters";
import { NAV_GROUPS } from "./nav";
import { fmtNum, relTime } from "@/lib/en/format";
import { useTranslation } from "@/i18n/i18n";
import { LanguageSelector } from "./LanguageSelector";
import { apiClient } from "@/lib/axios";
import { useAppSelector, useAppDispatch } from "@/lib/hooks";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { setCredentials, logout, verifyAuth, performLogout } from "@/store/slices/authSlice";

function Brand({ compact }: { compact?: boolean }) {
  const { language, t } = useTranslation();
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5 px-3 py-3.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-saffron to-sidebar-primary text-sm font-bold text-sidebar-primary-foreground shadow-[0_6px_18px_-6px_var(--color-saffron)]">
        ई
      </span>
      {!compact && (
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-sidebar-foreground">{language === "en" ? "e-Nirikshan" : APP_NAME_MR}</span>
          <span className="block truncate text-[11px] text-sidebar-foreground/55">{t("app.subtitle")} · {APP_VERSION}</span>
        </span>
      )}
    </Link>
  );
}

function SidebarNav({ compact, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  const { language, translateUi } = useTranslation();
  const pathname = usePathname();
  const { user } = useAppSelector((state: any) => state.auth);

  const groups = useMemo(
    () =>
      NAV_GROUPS.map((g) => ({
        ...g,
        items: g.items.filter((item) => {
          if (item.permission) {
            return user?.role?.permissions?.[item.permission] === true;
          }
          return true; // if no permission required, show by default
        }),
      })).filter((g) => g.items.length > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pathname, user],
  );

  return (
    <ScrollArea className="flex-1">
      <nav className={cn("space-y-5 pb-6", compact ? "px-1.5" : "px-2.5")}>
        {groups.map((group) => (
          <div key={group.title}>
            {!compact ? (
              <p className="mb-1.5 flex items-center gap-2 px-2.5 text-[10px] font-semibold tracking-[0.14em] text-sidebar-foreground/40 uppercase">
                {translateUi(group.title)}
                <span className="h-px flex-1 bg-sidebar-border/70" />
              </p>
            ) : (
              <div className="mx-auto mb-2 h-px w-6 bg-sidebar-border/70" />
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const deeperMatch = NAV_GROUPS.some((g2) =>
                  g2.items.some(
                    (i2) =>
                      i2.to !== item.to &&
                      i2.to.length > item.to.length &&
                      (pathname === i2.to || pathname.startsWith(`${i2.to}/`)),
                  ),
                );
                const active =
                  pathname === item.to ||
                  (item.to !== "/dashboard" && pathname.startsWith(`${item.to}/`) && !deeperMatch);
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <Link
                      href={item.to}
                      onClick={onNavigate}
                      title={translateUi(item.label)}
                      className={cn(
                        "group relative flex items-center gap-2.5 rounded-lg text-[13px] transition-all duration-150",
                        compact ? "justify-center px-0 py-2" : "px-2.5 py-2",
                        active
                          ? "nav-active font-medium text-sidebar-primary-foreground"
                          : "text-sidebar-foreground/70 hover:bg-sidebar-accent/45 hover:text-sidebar-foreground",
                      )}
                    >
                      {active && (
                        <span className="absolute top-1.5 bottom-1.5 -left-0.5 w-[3px] rounded-full bg-saffron" />
                      )}
                      <Icon
                        className={cn(
                          "size-4 shrink-0 transition-colors",
                          active ? "text-saffron" : "text-sidebar-foreground/45 group-hover:text-sidebar-foreground/80",
                        )}
                      />
                      {!compact && <span className={cn(language === "en" ? "leading-tight whitespace-normal" : "truncate")}>{translateUi(item.label)}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </ScrollArea>
  );
}


function NotificationBell() {
  const { t, translateUi } = useTranslation();
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    apiClient.get('/notifications').then(res => {
      if (res.data?.success) setItems(res.data.data || []);
    }).catch(() => { });
  }, []);
  const unread = items.filter((n: any) => !n.read).length;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative size-8" aria-label={t("shell.notifications")}>
          <Bell className="size-4" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-destructive text-[9px] font-bold text-destructive-foreground">
              {unread > 9 ? "9+" : fmtNum(unread)}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between text-xs">
          {t("shell.notifications")}
          <Link href="/notifications" className="text-primary hover:underline">
            {t("shell.viewAll")}
          </Link>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.slice(0, 6).map((n) => (
          <DropdownMenuItem key={n.id} asChild className="items-start gap-2">
            <Link href={n.href ?? "/notifications"}>
              <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-primary")} />
              <span className="min-w-0">
                <span className="block truncate text-xs font-medium">{translateUi(n.title)}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{translateUi(n.body)}</span>
                <span className="block text-[10px] text-muted-foreground">{relTime(n.createdAt)}</span>
              </span>
            </Link>
          </DropdownMenuItem>
        ))}
        {items.length === 0 && <p className="px-2 py-6 text-center text-xs text-muted-foreground">{t("shell.noNotifications")}</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UserMenu() {
  const { language, t } = useTranslation();
  const { user } = useAppSelector((state: any) => state.auth);
  const router = useRouter();
  const dispatch = useAppDispatch();

  const roleName = user?.designationMr ?? user?.role?.name ?? "—";
  const displayName = user?.name ?? user?.nameMr ?? "अतिथी";
  const displayEmail = user?.email ?? user?.employeeId;
  const displayRole = user?.designation?.name ?? roleName;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-8 gap-2 px-2">
          <span className="grid size-6 place-items-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
            {displayName.replace(/^(श्री|श्रीमती|मा)\.?\s*/u, "").slice(0, 1) ?? "—"}
          </span>
          <span className="hidden min-w-0 text-left sm:block">
            <span className="block max-w-36 truncate text-xs font-medium">{displayName}</span>
            <span className="block max-w-52 truncate text-[10px] text-muted-foreground">{displayRole}</span>
          </span>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="text-xs">
          <span className="block font-semibold">{displayName}</span>
          <span className="block font-normal text-muted-foreground">{displayRole}</span>
          <span className="block font-normal text-muted-foreground">{displayEmail}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile">
            <UserIcon className="size-3.5" /> {t("shell.profile")}
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            dispatch(performLogout() as any);
            router.push("/");
          }}
          className="text-destructive focus:text-destructive"
        >
          <LogOut className="size-3.5" /> {t("shell.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function TopSearch() {
  const { t } = useTranslation();
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim()) router.push("/search?q=" + encodeURIComponent(q.trim()));
      }}
      className="relative hidden max-w-md flex-1 md:block"
    >
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("shell.searchPlaceholder")}
        className="h-8 pl-8 text-xs"
      />
    </form>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { language, t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state: any) => state.auth);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!user) {
      dispatch(verifyAuth() as any).catch(() => {
        router.push("/");
      });
    }
    setChecked(true);

    const handleUnauthorized = () => {
      dispatch(performLogout() as any);
      router.push("/");
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [router, dispatch]);

  if (!checked) return null;

  return (
    <div className="flex min-h-screen bg-background">
      <aside
        className={cn(
          "sidebar-shell sticky top-0 h-screen hidden shrink-0 flex-col border-r border-sidebar-border lg:flex",
          collapsed ? "w-[68px]" : language === "en" ? "w-72" : "w-64",
        )}
      >
        <Brand compact={collapsed} />
        <div className="gov-stripe mx-3 mb-3 h-[3px] rounded-full opacity-80" />
        <SidebarNav compact={collapsed} />
        {!collapsed && (
          <p className="border-t border-sidebar-border/70 px-3 py-2.5 text-[10px] leading-snug text-sidebar-foreground/45">
            {language === "en" ? "Rural Development & Panchayat Raj Department, Government of Maharashtra" : DEPT_OWNER_MR}
          </p>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-card/85 px-3 backdrop-blur-xl">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8 lg:hidden" aria-label={t("shell.menu")}>
                <Menu className="size-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="sidebar-shell w-68 p-0">
              <SheetTitle className="sr-only">{t("shell.sidebar")}</SheetTitle>
              <Brand />
              <div className="gov-stripe mx-3 mb-3 h-[3px] rounded-full opacity-80" />
              <SidebarNav onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>

          <Button
            variant="ghost"
            size="icon"
            className="hidden size-8 lg:inline-flex"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={t("shell.sidebar")}
          >
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </Button>

          <TopSearch />

          <div className="ml-auto flex items-center gap-1.5">
            <LanguageSelector />
            <Badge
              variant="outline"
              className="hidden rounded-full border-saffron/40 bg-saffron/10 text-[10px] font-medium text-saffron sm:inline-flex"
            >
              {t("shell.demoData")}
            </Badge>
            <ThemeToggle />
            <NotificationBell />
            <UserMenu />
          </div>
        </header>

        <main className="min-w-0 flex-1">{children}</main>

        <footer className="border-t border-border bg-card px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <p className="text-[11px] font-medium text-foreground/80">
              e-Nirikshan • Developed by DESHM AI • Rural Development Dept, Government of Maharashtra
            </p>
            <p className="text-[10px] text-muted-foreground">
              {language === "en" ? "Displayed data is for demonstration and is not official statistics." : DATA_DISCLAIMER_MR} · {user ? `${language === "en" ? "Session" : "सत्र"}: ${user.employeeId}` : ""}
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}


