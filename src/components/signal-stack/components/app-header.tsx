import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Menu,
  Search,
  Bell,
  Sun,
  Moon,
  Command,
  ArrowRight,
  ShieldCheck,
  Zap,
  TrendingUp,
  AlertTriangle,
  Radio,
  LogOut,
  User as UserIcon,
  LogIn,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth-context";
import { CompanySwitcher } from "./company-switcher";
import {
  navGroups,
  CUSTOM_SIGNALS_STORAGE_KEY,
  previewSignals,
  type CompanyName,
  type CompanyInfo,
  type PreviewSignal,
} from "../data";

export function AppHeader({
  currentCompany,
  companiesList,
  onCompanyChange,
  onAddCompany,
  onOpenMobile,
  isDark,
  onToggleTheme,
}: {
  currentCompany: CompanyName;
  companiesList?: CompanyInfo[];
  onCompanyChange: (name: CompanyName) => void;
  onAddCompany?: (company: CompanyInfo) => void;
  onOpenMobile: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}) {
  const navigate = useNavigate();
  const { profile, signOut } = useAuth();
  const [search, setSearch] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const initials = useMemo(() => {
    if (!profile?.fullName) return "SS";
    return profile.fullName
      .split(" ")
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }, [profile]);

  // All navigable items for Cmd+K search
  const allRoutes = useMemo(
    () =>
      navGroups.flatMap(
        (g) => g.items as readonly { id: string; label: string; icon: string }[]
      ),
    []
  );

  const matchedRoutes = useMemo(() => {
    if (!search.trim()) return [];
    const query = search.toLowerCase();
    return allRoutes.filter((item) => item.label.toLowerCase().includes(query));
  }, [search, allRoutes]);

  const matchedSignals = useMemo(() => {
    if (!search.trim() || search.trim().length < 2) return [];
    let signals: PreviewSignal[] = [];
    if (typeof window !== "undefined") {
      const stored = window.localStorage.getItem(`${CUSTOM_SIGNALS_STORAGE_KEY}_${currentCompany}`);
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) signals = parsed;
        } catch {}
      }
    }
    if (signals.length === 0 && currentCompany.toLowerCase() === "edxso") {
      signals = previewSignals;
    }
    const q = search.toLowerCase();
    return signals
      .filter(
        (s) =>
          s.event.toLowerCase().includes(q) ||
          s.why.toLowerCase().includes(q) ||
          s.businessArea.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q)
      )
      .slice(0, 3);
  }, [search, currentCompany]);

  // Dynamic notifications for the active target company
  const notifications = useMemo(() => {
    let signals: PreviewSignal[] = [];
    if (typeof window !== "undefined") {
      const stored = window.localStorage.getItem(`${CUSTOM_SIGNALS_STORAGE_KEY}_${currentCompany}`);
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) signals = parsed;
        } catch {}
      }
    }
    if (signals.length === 0 && currentCompany.toLowerCase() === "edxso") {
      signals = previewSignals;
    }

    if (signals.length > 0) {
      return signals.slice(0, 4).map((sig, idx) => ({
        id: sig.id || `notif-${idx}`,
        title: sig.event,
        description: sig.why || sig.evidence,
        timestamp: sig.pubDate || "Just verified",
        type: sig.type,
        category: sig.category,
        urgency: sig.urgency,
      }));
    }

    return [
      {
        id: `radar-${currentCompany}`,
        title: `${currentCompany} Intelligence Radar Active`,
        description: `Autonomous web crawlers and Groq reasoning engine actively indexing verified market shifts for ${currentCompany}.`,
        timestamp: "Live telemetry active",
        type: "Opportunity" as const,
        category: "Market" as const,
        urgency: "High" as const,
      },
    ];
  }, [currentCompany]);

  const [unreadIds, setUnreadIds] = useState<string[]>([]);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  useEffect(() => {
    setUnreadIds(notifications.map((n) => n.id));
  }, [notifications]);

  const handleMarkAllRead = () => {
    setUnreadIds([]);
  };

  const handleNotificationClick = () => {
    setIsNotificationsOpen(false);
    void navigate({ to: "/workspace/$section", params: { section: "feed" } });
  };

  // Global Cmd+K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleSelectRoute = (id: string) => {
    void navigate({ to: "/workspace/$section", params: { section: id } });
    setSearch("");
    setIsSearchOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 flex h-[64px] items-center justify-between border-b border-border/80 bg-background/95 px-4 backdrop-blur-md md:px-6">
      {/* Left: Mobile trigger & Company Switcher */}
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onOpenMobile}
          className="size-8 text-muted-foreground lg:hidden"
          aria-label="Open navigation drawer"
        >
          <Menu className="size-4" />
        </Button>

        <CompanySwitcher
          currentCompany={currentCompany}
          companiesList={companiesList}
          onCompanyChange={onCompanyChange}
          onAddCompany={onAddCompany}
        />

        <div className="hidden items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[10px] font-semibold text-muted-foreground sm:flex">
          <span className="size-1.5 rounded-full bg-success animate-pulse" />
          <span>Operational</span>
        </div>
      </div>

      {/* Right: Search, Notifications, Theme, Profile */}
      <div className="flex items-center gap-2">
        {/* Global Search */}
        <div className="relative hidden sm:block w-[220px] md:w-[260px]">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setIsSearchOpen(true);
            }}
            placeholder="Search workspace (Cmd+K)"
            className="h-9 rounded-lg border-border bg-card pl-8 pr-12 text-xs placeholder:text-muted-foreground"
          />
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5 rounded border border-border bg-secondary px-1 text-[9px] font-mono text-muted-foreground">
            <Command className="size-2.5" />K
          </kbd>

          {isSearchOpen && search.trim() && (
            <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-lg border border-border bg-popover shadow-xl">
              <div className="border-b border-border px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                Matching Workspace Screens
              </div>
              <div className="max-h-[160px] overflow-y-auto p-1">
                {matchedRoutes.length > 0 ? (
                  matchedRoutes.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectRoute(item.id)}
                      className="flex w-full cursor-pointer items-center justify-between rounded-md px-3 py-2 text-left text-xs text-foreground hover:bg-accent"
                    >
                      <span className="font-medium">{item.label}</span>
                      <ArrowRight className="size-3 text-muted-foreground" />
                    </button>
                  ))
                ) : (
                  <div className="px-3 py-2 text-center text-xs text-muted-foreground">
                    No matching pages found
                  </div>
                )}
              </div>

              {matchedSignals.length > 0 && (
                <>
                  <div className="border-t border-b border-border px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground bg-secondary/30">
                    Live Signals · {currentCompany}
                  </div>
                  <div className="max-h-[180px] overflow-y-auto p-1">
                    {matchedSignals.map((sig) => (
                      <button
                        key={sig.id}
                        type="button"
                        onClick={() => {
                          setSearch("");
                          setIsSearchOpen(false);
                          void navigate({ to: "/workspace/$section", params: { section: "feed" } });
                        }}
                        className="flex w-full cursor-pointer flex-col gap-0.5 rounded-md px-3 py-2 text-left text-xs text-foreground hover:bg-accent"
                      >
                        <span className="font-semibold line-clamp-1">{sig.event}</span>
                        <span className="text-[10px] text-muted-foreground line-clamp-1">{sig.why}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Dynamic Notifications Popover */}
        <Popover open={isNotificationsOpen} onOpenChange={setIsNotificationsOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative size-8 text-muted-foreground hover:text-foreground cursor-pointer"
              aria-label="View notifications"
            >
              <Bell className="size-4" />
              {unreadIds.length > 0 && (
                <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-warning ring-2 ring-background animate-pulse" />
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[340px] sm:w-[380px] p-0 shadow-2xl border border-border">
            <div className="flex items-center justify-between border-b border-border/80 px-4 py-3 bg-secondary/30">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-foreground">Workspace Notifications</span>
                <span className="text-[10px] text-muted-foreground font-mono">({currentCompany})</span>
              </div>
              <div className="flex items-center gap-2">
                {unreadIds.length > 0 ? (
                  <span className="rounded bg-brand-soft px-1.5 py-0.5 text-[10px] font-bold text-brand">
                    {unreadIds.length} New
                  </span>
                ) : (
                  <span className="text-[10px] text-muted-foreground">All read</span>
                )}
                {unreadIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-[10px] text-muted-foreground hover:text-brand transition-colors cursor-pointer"
                  >
                    Mark read
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-[360px] overflow-y-auto divide-y divide-border/60 p-2 space-y-1.5">
              {notifications.map((item) => {
                const isUnread = unreadIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={handleNotificationClick}
                    className={`rounded-lg border p-2.5 text-xs cursor-pointer transition-all hover:bg-secondary/50 ${
                      isUnread
                        ? "border-brand/30 bg-brand-soft/20 shadow-xs"
                        : "border-border/60 bg-card/60 opacity-80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-semibold text-foreground leading-snug">
                        {item.type === "Opportunity" ? (
                          <TrendingUp className="size-3.5 shrink-0 text-success" />
                        ) : item.type === "Threat" ? (
                          <AlertTriangle className="size-3.5 shrink-0 text-danger" />
                        ) : (
                          <Zap className="size-3.5 shrink-0 text-brand" />
                        )}
                        <span className="line-clamp-1">{item.title}</span>
                      </div>
                      <Badge
                        variant="outline"
                        className={`text-[9px] shrink-0 font-medium px-1.5 py-0 ${
                          item.urgency === "High"
                            ? "border-danger/30 text-danger"
                            : "border-border text-muted-foreground"
                        }`}
                      >
                        {item.urgency}
                      </Badge>
                    </div>

                    <p className="mt-1 text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                      {item.description}
                    </p>

                    <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
                      <span className="font-mono">{item.timestamp}</span>
                      <span className="font-medium text-brand hover:underline flex items-center gap-0.5">
                        View Signal <ArrowRight className="size-2.5" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-border/80 p-2.5 bg-secondary/20 text-center">
              <button
                type="button"
                onClick={handleNotificationClick}
                className="text-[11px] font-semibold text-brand hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>View Full Intelligence Feed for {currentCompany}</span>
                <ArrowRight className="size-3" />
              </button>
            </div>
          </PopoverContent>
        </Popover>

        {/* Theme Switcher */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onToggleTheme}
          className="size-8 text-muted-foreground hover:text-foreground"
          aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
        >
          {isDark ? <Sun className="size-4 text-warning" /> : <Moon className="size-4" />}
        </Button>

        {/* User Profile / Auth State */}
        {profile ? (
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-[10px] font-bold text-brand ring-1 ring-border cursor-pointer hover:ring-brand/50 transition-all overflow-hidden"
                aria-label="User profile menu"
              >
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.fullName || "User"}
                    className="size-full object-cover"
                  />
                ) : (
                  initials
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[260px] p-4 shadow-xl space-y-3">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    {profile.avatarUrl && (
                      <img
                        src={profile.avatarUrl}
                        alt="Avatar"
                        className="size-6 rounded-full object-cover shrink-0 ring-1 ring-border"
                      />
                    )}
                    <span className="font-bold text-xs text-foreground truncate">{profile.fullName}</span>
                  </div>
                  <Badge
                    variant="outline"
                    className={`text-[9px] ${
                      profile.isDemo
                        ? "bg-warning-soft text-warning border-warning/30"
                        : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                    }`}
                  >
                    {profile.isDemo ? "Demo Sandbox" : "Supabase Auth"}
                  </Badge>
                </div>
                <span className="block text-[11px] text-muted-foreground truncate">{profile.email}</span>
                {profile.organizationName && (
                  <span className="block text-[10px] text-muted-foreground/80 mt-0.5">
                    {profile.organizationName}
                  </span>
                )}
              </div>
              <div className="pt-2 border-t border-border flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => void navigate({ to: "/signup" })}
                  className="text-[11px] text-brand hover:underline cursor-pointer"
                >
                  Switch Account
                </button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await signOut();
                    void navigate({ to: "/signup" });
                  }}
                  className="h-7 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-950/20 px-2 gap-1.5 cursor-pointer"
                >
                  <LogOut className="size-3" />
                  <span>Sign Out</span>
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void navigate({ to: "/signup" })}
            className="h-8 gap-1.5 text-xs border-brand/40 bg-brand/10 hover:bg-brand/20 text-brand cursor-pointer"
          >
            <LogIn className="size-3.5" />
            <span>Sign In / Up</span>
          </Button>
        )}
      </div>
    </header>
  );
}
