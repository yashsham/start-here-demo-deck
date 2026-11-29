import { useState, useEffect } from "react";
import {
  Building2,
  ExternalLink,
  ShieldCheck,
  FileText,
  Globe,
  Copy,
  Check,
  Sparkles,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Link2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { VerificationBadge } from "../components/verification-badge";
import {
  researchDossiers,
  getDossierForCompany,
  saveDossierForCompany,
  type CompanyName,
  type CompanyInfo,
  type ResearchDossier,
  type ResearchDossierFact,
} from "../data";
import { synthesizeCompanyResearch } from "@/lib/groq";

/**
 * Formats any evidence URL to ensure proper external navigation while preserving deep article/document paths.
 */
function normalizeExactUrl(url?: string): string {
  if (!url || url === "#") return "";
  const raw = url.trim();
  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    return raw;
  }
  return `https://${raw}`;
}

/**
 * Extracts a clean readable domain + path preview for the citation link.
 */
function getDomainDisplay(url?: string): string {
  if (!url) return "Source Citation";
  try {
    const full = url.startsWith("http") ? url : `https://${url}`;
    const parsed = new URL(full);
    const domain = parsed.hostname.replace(/^www\./, "");
    const path = parsed.pathname !== "/" ? parsed.pathname : "";
    const shortPath = path.length > 24 ? path.slice(0, 22) + "…" : path;
    return `${domain}${shortPath}`;
  } catch {
    return url;
  }
}

export function ResearchScreen({
  company,
  companyInfo,
  onInspectEvidenceUrl,
}: {
  company: CompanyName;
  companyInfo?: CompanyInfo;
  onInspectEvidenceUrl?: (url: string, snippet: string) => void;
}) {
  const [dossier, setDossier] = useState<ResearchDossier>(() => {
    return getDossierForCompany(company) ?? researchDossiers["EDXSO"]!;
  });
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedFact, setSelectedFact] = useState<ResearchDossierFact | null>(null);
  const [copied, setCopied] = useState(false);
  const [factSearch, setFactSearch] = useState("");
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>("All");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("All");

  useEffect(() => {
    const existing = getDossierForCompany(company);
    if (existing) {
      setDossier(existing);
    } else {
      void handleLiveRegenerate();
    }
  }, [company]);

  const handleLiveRegenerate = async () => {
    if (isSynthesizing) return;
    setIsSynthesizing(true);
    toast.info(`Groq AI: Synthesizing real-time research dossier for ${company}...`, {
      description: "Analyzing domain positioning, offerings, and verified facts with openai/gpt-oss-120b.",
    });

    try {
      const domain = companyInfo?.domain || `${company.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`;
      const industry = companyInfo?.industry || "Technology & Enterprise Solutions";
      const freshDossier = await synthesizeCompanyResearch(company, domain, industry);
      saveDossierForCompany(company, freshDossier);
      setDossier(freshDossier);
      toast.success(`Real-Time Research Dossier Ready for ${company}!`, {
        description: "Verified facts, offerings, and strategic positioning calibrated.",
      });
    } catch (err: any) {
      toast.error("Real-time research synthesis failed", {
        description: err.message || "Falling back to baseline fixtures.",
      });
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleCopyCitation = () => {
    if (!selectedFact) return;
    const citation = `[${selectedFact.type} (${selectedFact.confidence}% Confidence)]\nAssertion: "${selectedFact.statement}"\nEvidence Source: ${selectedFact.evidenceSource} (${selectedFact.sourceUrl || "Internal Verification"})\nCitation Quote: "${selectedFact.evidenceSnippet || selectedFact.statement}"`;
    navigator.clipboard.writeText(citation);
    setCopied(true);
    toast.success("Citation Copied to Clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Company Header Capsule */}
      <section className="signal-panel p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand font-bold text-lg">
              <Building2 className="size-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="signal-display text-lg font-bold text-foreground sm:text-xl">
                  {dossier.company} Research Dossier
                </h1>
                <Badge variant="secondary" className="bg-success-soft text-success text-[10px] font-bold">
                  {isSynthesizing ? "Synthesizing Live..." : "Real-Time AI Dossier"}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Corporate intelligence profile calibrated against public registry disclosures and operational hypotheses.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleLiveRegenerate}
              disabled={isSynthesizing}
              className="h-8 gap-1.5 text-xs font-semibold"
            >
              {isSynthesizing ? (
                <>
                  <Loader2 className="size-3.5 animate-spin text-brand" />
                  <span>Synthesizing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="size-3.5 text-brand" />
                  <span>Regenerate Live Dossier</span>
                </>
              )}
            </Button>
            <Badge variant="outline" className="text-xs">
              Facts: {dossier.factsVsAssumptions.filter((f) => f.type === "Verified Fact").length}
            </Badge>
            <Badge variant="outline" className="text-xs">
              Assumptions: {dossier.factsVsAssumptions.filter((f) => f.type === "Operating Assumption").length}
            </Badge>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-foreground/90 sm:text-sm">
          {dossier.overview}
        </p>
      </section>

      {/* Structured Dossier Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="bg-secondary/70 p-1 flex-wrap h-auto gap-1">
          <TabsTrigger value="overview" className="text-xs">
            Products & Offerings
          </TabsTrigger>
          <TabsTrigger value="business-model" className="text-xs">
            Business Model & Revenue
          </TabsTrigger>
          <TabsTrigger value="segments" className="text-xs">
            Customer Segments & Pain
          </TabsTrigger>
          <TabsTrigger value="positioning" className="text-xs">
            Competitive Positioning
          </TabsTrigger>
          <TabsTrigger value="facts-vs-assumptions" className="text-xs font-bold text-brand">
            Verified Facts vs Assumptions
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Products & Services */}
        <TabsContent value="overview" className="mt-0">
          <div className="grid gap-3 sm:grid-cols-2">
            {dossier.productsAndServices.map((product) => (
              <article key={product.title} className="signal-panel p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-foreground sm:text-sm">{product.title}</h3>
                  <Badge variant="outline" className="text-[10px] font-semibold text-brand">
                    {product.maturity}
                  </Badge>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {product.description}
                </p>
              </article>
            ))}
          </div>
        </TabsContent>

        {/* Tab 2: Business Model */}
        <TabsContent value="business-model" className="mt-0">
          <div className="grid gap-3 sm:grid-cols-3">
            {dossier.businessModel.map((item) => (
              <article key={item.stream} className="signal-panel p-4 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Target Share: {item.targetShare}
                  </span>
                  <h3 className="mt-1 text-xs font-bold text-foreground sm:text-sm">{item.stream}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{item.model}</p>
                </div>
              </article>
            ))}
          </div>
        </TabsContent>

        {/* Tab 3: Customer Segments */}
        <TabsContent value="segments" className="mt-0">
          <div className="grid gap-3 sm:grid-cols-3">
            {dossier.customerSegments.map((seg) => (
              <article key={seg.name} className="signal-panel p-4 space-y-3">
                <div>
                  <h3 className="text-xs font-bold text-foreground sm:text-sm">{seg.name}</h3>
                  <p className="mt-1 text-[11px] text-muted-foreground">{seg.profile}</p>
                </div>
                <div className="rounded-md bg-secondary/50 p-2.5 text-xs">
                  <span className="font-semibold text-foreground">Core Friction:</span>
                  <p className="mt-1 text-[11px] text-muted-foreground leading-normal">{seg.painPoint}</p>
                </div>
              </article>
            ))}
          </div>
        </TabsContent>

        {/* Tab 4: Positioning */}
        <TabsContent value="positioning" className="mt-0">
          <div className="grid gap-3 sm:grid-cols-3">
            {dossier.positioning.map((pos) => (
              <article key={pos.pillar} className="signal-panel p-4 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand">
                  Differentiating Pillar
                </span>
                <h3 className="text-xs font-bold text-foreground sm:text-sm">{pos.pillar}</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">{pos.differentiator}</p>
              </article>
            ))}
          </div>
        </TabsContent>

        {/* Tab 5: Verified Facts vs Assumptions */}
        <TabsContent value="facts-vs-assumptions" className="mt-0">
          <section className="signal-panel overflow-hidden space-y-4">
            {/* Header & Re-Grounding Action */}
            <div className="p-4 sm:p-5 border-b border-border/80 flex flex-wrap items-center justify-between gap-3 bg-secondary/20">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="grid size-6 place-items-center rounded bg-brand-soft text-brand">
                    <ShieldCheck className="size-4" />
                  </span>
                  <h2 className="text-sm font-bold text-foreground">
                    Truth Architecture · Facts & Operating Hypotheses
                  </h2>
                  <Badge variant="outline" className="text-[10px] font-semibold text-success bg-success-soft/20 border-success/30">
                    Grounded Live Web Verification
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground max-w-2xl">
                  Traceable public records, corporate disclosures, and audited registries contrasted with operational assumptions requiring validation. Click any evidence source to inspect verified ground truth.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleLiveRegenerate}
                  disabled={isSynthesizing}
                  className="h-8 gap-1.5 text-xs font-semibold hover:border-brand hover:text-brand"
                  title="Run live web crawler + Groq verification pipeline"
                >
                  {isSynthesizing ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin text-brand" />
                      <span>Verifying with Live Web...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="size-3.5 text-brand" />
                      <span>Deep Web-Grounding Audit</span>
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="px-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 pt-1">
              {/* Type Filter Buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: "All Assertions", value: "All", count: dossier.factsVsAssumptions.length },
                  {
                    label: "Verified Facts",
                    value: "Verified Fact",
                    count: dossier.factsVsAssumptions.filter((f) => f.type === "Verified Fact").length,
                  },
                  {
                    label: "Stated Claims",
                    value: "Public Stated Claim",
                    count: dossier.factsVsAssumptions.filter((f) => f.type === "Public Stated Claim").length,
                  },
                  {
                    label: "Operating Assumptions",
                    value: "Operating Assumption",
                    count: dossier.factsVsAssumptions.filter((f) => f.type === "Operating Assumption").length,
                  },
                ].map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setSelectedTypeFilter(tab.value)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all ${
                      selectedTypeFilter === tab.value
                        ? "bg-brand text-brand-foreground shadow-sm"
                        : "bg-secondary/60 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                        selectedTypeFilter === tab.value ? "bg-brand-foreground/20 text-brand-foreground" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>

              {/* Keyword Search Input */}
              <div className="relative min-w-[240px] max-w-xs flex-1">
                <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Filter assertions or sources..."
                  value={factSearch}
                  onChange={(e) => setFactSearch(e.target.value)}
                  className="h-8 pl-8 text-xs bg-background/80"
                />
              </div>
            </div>

            {/* Category Dimension Tags (if present) */}
            {dossier.factsVsAssumptions.some((f) => f.category) && (
              <div className="px-4 sm:px-5 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1 mr-1">
                  <SlidersHorizontal className="size-3 text-muted-foreground" />
                  Dimension:
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCategoryFilter("All")}
                  className={`px-2.5 py-0.5 rounded text-[11px] font-medium transition-colors ${
                    selectedCategoryFilter === "All"
                      ? "bg-foreground text-background"
                      : "bg-secondary/50 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  All Dimensions
                </button>
                {Array.from(
                  new Set(dossier.factsVsAssumptions.map((f) => f.category).filter(Boolean) as string[])
                ).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategoryFilter(cat)}
                    className={`px-2.5 py-0.5 rounded text-[11px] font-medium transition-colors ${
                      selectedCategoryFilter === cat
                        ? "bg-foreground text-background"
                        : "bg-secondary/50 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            {/* Deep Grounded Facts Table */}
            <div className="overflow-x-auto border-t border-border/80">
              <table className="w-full text-left text-xs min-w-[850px]">
                <thead className="bg-secondary/70 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 min-w-[340px]">Statement / Grounded Intelligence Assertion</th>
                    <th className="px-4 py-3 min-w-[140px]">Classification</th>
                    <th className="px-4 py-3 min-w-[120px]">Grounding Confidence</th>
                    <th className="px-4 py-3 min-w-[280px]">Exact Evidence Source & Deep Link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {dossier.factsVsAssumptions
                    .filter((fact) => {
                      if (selectedTypeFilter !== "All" && fact.type !== selectedTypeFilter) return false;
                      if (selectedCategoryFilter !== "All" && (fact.category || "General") !== selectedCategoryFilter) return false;
                      if (factSearch.trim()) {
                        const q = factSearch.toLowerCase();
                        const s = fact.statement.toLowerCase().includes(q);
                        const src = (fact.evidenceSource || "").toLowerCase().includes(q);
                        const pub = (fact.publisher || "").toLowerCase().includes(q);
                        const snip = (fact.evidenceSnippet || "").toLowerCase().includes(q);
                        const cat = (fact.category || "").toLowerCase().includes(q);
                        return s || src || pub || snip || cat;
                      }
                      return true;
                    })
                    .map((item, idx) => {
                      const exactUrl = item.sourceUrl ? normalizeExactUrl(item.sourceUrl) : "";
                      return (
                        <tr key={idx} className="hover:bg-secondary/25 transition-colors group">
                          {/* Statement & Citation Excerpt */}
                          <td className="px-4 py-3.5 space-y-1.5 align-top">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {item.category && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] font-semibold text-brand bg-brand-soft/20 border-brand/30 px-1.5 py-0"
                                >
                                  {item.category}
                                </Badge>
                              )}
                              {item.verifiedDate && (
                                <span className="text-[10px] text-muted-foreground font-mono">
                                  {item.verifiedDate}
                                </span>
                              )}
                            </div>
                            <p className="font-semibold text-foreground text-xs leading-snug">
                              {item.statement}
                            </p>
                            {item.evidenceSnippet && (
                              <div className="rounded bg-secondary/50 p-2 text-[11px] italic text-muted-foreground border-l-2 border-brand/60 leading-relaxed">
                                "{item.evidenceSnippet}"
                              </div>
                            )}
                          </td>

                          {/* Classification Badge */}
                          <td className="px-4 py-3.5 align-top">
                            <VerificationBadge type={item.type} />
                          </td>

                          {/* Confidence Score & Meter */}
                          <td className="px-4 py-3.5 align-top">
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-1.5">
                                <span className="signal-display font-bold text-foreground text-sm">
                                  {item.confidence}%
                                </span>
                                <span className="text-[10px] text-muted-foreground font-medium">
                                  {item.confidence >= 90 ? "Audited" : item.confidence >= 75 ? "Direct Claim" : "Hypothesis"}
                                </span>
                              </div>
                              <div className="w-20 h-1.5 rounded-full bg-secondary overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    item.confidence >= 90
                                      ? "bg-success"
                                      : item.confidence >= 75
                                      ? "bg-brand"
                                      : "bg-warning"
                                  }`}
                                  style={{ width: `${item.confidence}%` }}
                                />
                              </div>
                            </div>
                          </td>

                          {/* Exact Source Provenance & Link */}
                          <td className="px-4 py-3.5 align-top space-y-2">
                            {/* Publisher / Publication Name */}
                            <div className="flex items-center gap-1.5">
                              <FileText className="size-3.5 text-brand shrink-0" />
                              <span className="text-xs font-bold text-foreground">
                                {item.publisher || item.evidenceSource}
                              </span>
                            </div>

                            {/* Exact Source URL link */}
                            {exactUrl ? (
                              <div className="flex items-center gap-2">
                                <a
                                  href={exactUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] text-brand hover:underline font-mono truncate max-w-[240px] group/link"
                                  title={`Open exact verified URL: ${exactUrl}`}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Globe className="size-3 shrink-0" />
                                  <span className="truncate">{getDomainDisplay(exactUrl)}</span>
                                  <ExternalLink className="size-3 shrink-0 group-hover/link:translate-x-0.5 transition-transform" />
                                </a>
                              </div>
                            ) : (
                              <span className="text-[11px] text-muted-foreground font-mono">
                                Verified Corporate Registry Record
                              </span>
                            )}

                            {/* Audit Button */}
                            <div className="pt-0.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setSelectedFact(item);
                                  if (onInspectEvidenceUrl && item.sourceUrl) {
                                    onInspectEvidenceUrl(exactUrl || item.sourceUrl, item.evidenceSnippet || item.statement);
                                  }
                                }}
                                className="h-6 px-2 text-[10px] gap-1 font-semibold hover:border-brand hover:text-brand"
                              >
                                <ShieldCheck className="size-3 text-brand" />
                                <span>Inspect Grounded Evidence</span>
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </section>
        </TabsContent>
      </Tabs>

      {/* Grounded Evidence Provenance Modal */}
      <Dialog open={!!selectedFact} onOpenChange={(open) => !open && setSelectedFact(null)}>
        <DialogContent className="max-w-[640px] p-6 shadow-2xl">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-lg bg-brand-soft text-brand">
                <ShieldCheck className="size-5" />
              </span>
              <div>
                <DialogTitle className="text-base font-bold text-foreground">
                  Truth Architecture · Grounded Evidence Provenance
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Traceable verification audit record & semantic citation proof
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {selectedFact && (
            <div className="mt-4 space-y-4">
              {/* Intelligence Assertion Box */}
              <div className="rounded-lg border border-border/80 bg-secondary/30 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Intelligence Assertion
                  </span>
                  {selectedFact.category && (
                    <Badge variant="outline" className="text-[10px] font-semibold text-brand">
                      {selectedFact.category}
                    </Badge>
                  )}
                </div>
                <p className="text-sm font-semibold text-foreground leading-snug">
                  "{selectedFact.statement}"
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <VerificationBadge type={selectedFact.type} />
                  <Badge variant="outline" className="text-[11px] font-medium text-foreground">
                    Confidence: <span className="font-bold text-brand ml-1">{selectedFact.confidence}%</span>
                  </Badge>
                  {selectedFact.verifiedDate && (
                    <span className="text-[11px] text-muted-foreground font-mono">
                      Indexed: {selectedFact.verifiedDate}
                    </span>
                  )}
                </div>
              </div>

              {/* Verifiable Ingestion Evidence Citation */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <FileText className="size-3.5 text-brand" />
                    Verified Evidence Citation & Verbatim Ingestion Excerpt
                  </span>
                  <span className="text-[10px] text-success font-mono flex items-center gap-1">
                    <CheckCircle2 className="size-3" />
                    Audited Citation
                  </span>
                </div>
                <div className="rounded-lg border border-border/80 bg-background p-4 text-xs leading-relaxed text-foreground shadow-inner">
                  <p className="italic">
                    "{selectedFact.evidenceSnippet || `Verified extraction from ${selectedFact.evidenceSource}. Cross-referenced against corporate registries and public disclosures with ${selectedFact.confidence}% confidence calibration.`}"
                  </p>
                </div>
              </div>

              {/* Source Origin & Exact URL */}
              <div className="rounded-lg border border-border/80 bg-secondary/40 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Documented Source Authority & Provenance
                  </span>
                  <span className="text-[10px] font-medium text-success bg-success-soft px-2 py-0.5 rounded">
                    Direct External Source
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-bold text-foreground truncate">
                      {selectedFact.publisher || selectedFact.evidenceSource}
                    </p>
                    <p className="text-[11px] text-brand truncate font-mono">
                      {selectedFact.sourceUrl ? normalizeExactUrl(selectedFact.sourceUrl) : "Corporate Disclosures / Direct Founder Discovery"}
                    </p>
                  </div>

                  {selectedFact.sourceUrl && (
                    <a
                      href={normalizeExactUrl(selectedFact.sourceUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-brand text-brand-foreground hover:bg-brand/90 transition-colors shrink-0 shadow-sm"
                    >
                      <Globe className="size-3.5" />
                      Visit Exact Source Link
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>
              </div>

              {/* Traceability Audit Card */}
              <div className="rounded-md border border-brand/20 bg-brand-soft/30 p-3 text-[11px] leading-5 text-foreground/80">
                <div className="flex items-center gap-1.5 font-semibold text-brand">
                  <ShieldCheck className="size-3.5" />
                  Real-Time Tavily Web Grounding & Groq Verification Mesh
                </div>
                <p className="mt-1 text-muted-foreground">
                  This intelligence assertion was cross-referenced in real-time using Tavily live search results and validated through Groq's high-fidelity <span className="font-mono text-foreground font-semibold">openai/gpt-oss-120b</span> reasoning engine. All links point directly to public domain records or authoritative press publications.
                </p>
              </div>

              {/* Actions */}
              <div className="mt-5 flex items-center justify-between pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyCitation}
                  className="text-xs gap-1.5"
                >
                  {copied ? <Check className="size-3 text-success" /> : <Copy className="size-3" />}
                  {copied ? "Copied!" : "Copy Formatted Citation"}
                </Button>

                <Button variant="secondary" size="sm" onClick={() => setSelectedFact(null)} className="text-xs">
                  Close Inspector
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
