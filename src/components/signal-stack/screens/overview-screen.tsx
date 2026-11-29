import { useState, useEffect } from "react";
import {
  Globe2,
  Radio,
  ShieldCheck,
  CalendarClock,
  BookOpen,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  Zap,
  Sparkles,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { MetricCard } from "../components/metric-card";
import { SignalCard } from "../components/signal-card";
import { SourceHealthBadge } from "../components/source-health-badge";
import {
  previewSignals,
  CUSTOM_SIGNALS_STORAGE_KEY,
  loadSourcesForCompany,
  type CompanyName,
  type CompanyInfo,
  type Section,
  type PreviewSignal,
  type PreviewSource,
} from "../data";
import { discoverSignalsWithAI } from "@/lib/groq";

export function OverviewScreen({
  company,
  companyInfo,
  onNavigate,
  onInspectSignal,
}: {
  company: CompanyName;
  companyInfo?: CompanyInfo;
  onNavigate: (section: Section) => void;
  onInspectSignal?: (signal: PreviewSignal) => void;
}) {
  const [signalsList, setSignalsList] = useState<PreviewSignal[]>(() => {
    if (typeof window !== "undefined") {
      const stored = window.localStorage.getItem(`${CUSTOM_SIGNALS_STORAGE_KEY}_${company}`);
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        } catch {}
      }
    }
    if (company.toLowerCase() === "edxso") return previewSignals;
    return [];
  });

  const [sourcesList, setSourcesList] = useState<PreviewSource[]>(() => {
    return loadSourcesForCompany(company, companyInfo);
  });

  const [isLoadingSignals, setIsLoadingSignals] = useState(false);

  useEffect(() => {
    const freshSources = loadSourcesForCompany(company, companyInfo);
    setSourcesList(freshSources);

    if (typeof window !== "undefined") {
      const stored = window.localStorage.getItem(`${CUSTOM_SIGNALS_STORAGE_KEY}_${company}`);
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setSignalsList(parsed);
            return;
          }
        } catch {}
      }
    }

    if (company.toLowerCase() === "edxso") {
      setSignalsList(previewSignals);
    } else {
      // Auto-discover signals in real-time for custom target company!
      void autoDiscoverForCompany();
    }
  }, [company, companyInfo]);

  const autoDiscoverForCompany = async () => {
    setIsLoadingSignals(true);
    try {
      const domain = companyInfo?.domain || `${company.toLowerCase().replace(/[^a-z0-9]/g, "")}.co`;
      const industry = companyInfo?.industry || "Enterprise Technology";
      const fresh = await discoverSignalsWithAI(company, domain, industry);
      if (Array.isArray(fresh) && fresh.length > 0) {
        setSignalsList(fresh);
        if (typeof window !== "undefined") {
          window.localStorage.setItem(
            `${CUSTOM_SIGNALS_STORAGE_KEY}_${company}`,
            JSON.stringify(fresh)
          );
        }
      }
    } catch (_err) {
      // If error, signals remain empty or cached
    } finally {
      setIsLoadingSignals(false);
    }
  };

  const activeSignals = signalsList.slice(0, 3);
  const opportunities = signalsList.filter((s) => s.type === "Opportunity");
  const threats = signalsList.filter((s) => s.type === "Threat");

  const sourcesCount = String(sourcesList.length).padStart(2, "0");
  const signalsCount = String(signalsList.length).padStart(2, "0");

  return (
    <div className="space-y-6">
      {/* Top Banner Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/20 bg-brand-soft/30 p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
            <Sparkles className="size-4" />
          </span>
          <div>
            <h2 className="text-xs font-bold text-foreground sm:text-sm">
              Intelligence Briefing Scheduled · Monday 09:00 IST
            </h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {signalsList.length} verified candidate signals awaiting executive review for {company}.
            </p>
          </div>
        </div>

        <Button
          size="sm"
          onClick={() => onNavigate("brief")}
          className="h-8 gap-1.5 px-3 text-xs font-semibold"
        >
          <BookOpen className="size-3.5" />
          <span>Open Latest Brief</span>
        </Button>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Active Sources"
          value={sourcesCount}
          description={`${sourcesList.length} tracked feeds · Real-time indexed`}
          icon={Globe2}
          tone="brand"
          trend="+2 feeds"
          trendDirection="up"
        />
        <MetricCard
          label="Synthesized Signals"
          value={signalsCount}
          description="Across 4 intelligence quadrants"
          icon={Radio}
          tone="cyan"
          trend="+3 this week"
          trendDirection="up"
        />
        <MetricCard
          label="Source Health Audit"
          value="98.4%"
          description="High reliability threshold met"
          icon={ShieldCheck}
          tone="success"
          trend="Healthy"
          trendDirection="up"
        />
        <MetricCard
          label="Next Executive Brief"
          value="Mon 09:00"
          description="Cadence: Weekly automated run"
          icon={CalendarClock}
          tone="warning"
        />
      </div>

      {/* Opportunities vs Threats & Priority Developments */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.8fr)_minmax(320px,1.2fr)]">
        {/* Left: Important Developments */}
        <section className="signal-panel p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="signal-display text-sm font-bold text-foreground sm:text-base">
                High-Impact Developments · {company}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Priority signals filtered for {company} leadership
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigate("feed")}
              className="h-8 gap-1 text-xs text-brand hover:underline"
            >
              <span>Full Feed</span>
              <ArrowRight className="size-3" />
            </Button>
          </div>

          {isLoadingSignals ? (
            <div className="py-12 text-center space-y-3">
              <Loader2 className="mx-auto size-6 animate-spin text-brand" />
              <p className="text-xs text-muted-foreground">
                Discovering real-time intelligence signals for {company}...
              </p>
            </div>
          ) : activeSignals.length > 0 ? (
            <div className="space-y-3.5">
              {activeSignals.map((signal) => (
                <SignalCard
                  key={signal.id}
                  signal={signal}
                  onInspectEvidence={onInspectSignal}
                />
              ))}
            </div>
          ) : (
            <div className="py-8 text-center border border-dashed border-border rounded-lg space-y-3">
              <p className="text-xs text-muted-foreground">
                No signals yet for {company}. Launch automated discovery to index real-time market events.
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={autoDiscoverForCompany}
                className="text-xs gap-1.5"
              >
                <Sparkles className="size-3.5 text-brand" />
                <span>Discover Signals Now</span>
              </Button>
            </div>
          )}
        </section>

        {/* Right: Quadrant Balance, Health, Readiness */}
        <div className="space-y-6">
          {/* Opportunities vs Threats Widget */}
          <section className="signal-panel p-5">
            <h3 className="signal-display text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Strategic Radar Balance · {company}
            </h3>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-success/30 bg-success-soft/30 p-3.5 text-center">
                <span className="flex items-center justify-center gap-1 text-[11px] font-bold text-success">
                  <TrendingUp className="size-3.5" />
                  Opportunities
                </span>
                <span className="signal-display mt-1 block text-2xl font-bold text-foreground">
                  {opportunities.length}
                </span>
                <span className="text-[10px] text-muted-foreground">Immediate upside</span>
              </div>

              <div className="rounded-lg border border-danger/30 bg-danger-soft/30 p-3.5 text-center">
                <span className="flex items-center justify-center gap-1 text-[11px] font-bold text-danger">
                  <AlertTriangle className="size-3.5" />
                  Threats
                </span>
                <span className="signal-display mt-1 block text-2xl font-bold text-foreground">
                  {threats.length}
                </span>
                <span className="text-[10px] text-muted-foreground">Risks to counter</span>
              </div>
            </div>

            <div className="mt-4 rounded-lg bg-secondary/50 p-3 text-xs leading-relaxed text-muted-foreground">
              Radar active for {company}. {opportunities.length} upside vectors vs {threats.length} defensive considerations currently mapped.
            </div>
          </section>

          {/* Source Health Summary */}
          <section className="signal-panel p-5">
            <div className="flex items-center justify-between">
              <h3 className="signal-display text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Monitored Feeds · {company}
              </h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onNavigate("sources")}
                className="h-7 text-[11px] text-brand"
              >
                Manager
              </Button>
            </div>

            <div className="mt-3 divide-y divide-border/60">
              {sourcesList.slice(0, 4).map((source) => (
                <div key={source.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div className="min-w-0 flex-1 pr-3">
                    <span className="block truncate font-semibold text-foreground">
                      {source.name}
                    </span>
                    <span className="block truncate text-[10px] text-muted-foreground">
                      {source.url}
                    </span>
                  </div>
                  <SourceHealthBadge status={source.health} />
                </div>
              ))}
            </div>
          </section>

          {/* Quick Pipeline Status */}
          <section className="signal-panel p-5 bg-gradient-to-br from-card to-secondary/30">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Zap className="size-4 text-brand" />
              <span>Pipeline Readiness</span>
            </div>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between text-muted-foreground">
                <span>Domain Crawl</span>
                <span className="font-semibold text-success">Verified Active</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Founder Context Intake</span>
                <span className="font-semibold text-brand">Adaptive Q&amp;A Ready</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Brief Template Synthesis</span>
                <span className="font-semibold text-foreground">10 Sections Calibrated</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
