
import { useState } from "react";
import { Building2, ChevronDown, Check, Plus, Globe, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { companies as defaultCompanies, type CompanyInfo, type CompanyName } from "../data";

export function CompanySwitcher({
  currentCompany,
  companiesList = defaultCompanies,
  onCompanyChange,
  onAddCompany,
}: {
  currentCompany: CompanyName;
  companiesList?: CompanyInfo[] | undefined;
  onCompanyChange: (company: CompanyName) => void;
  onAddCompany?: ((company: CompanyInfo) => void) | undefined;
}) {
  const current =
    companiesList.find((c) => c.name.toLowerCase() === currentCompany.toLowerCase()) ??
    companiesList[0] ??
    {
      name: currentCompany,
      domain: `${currentCompany.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`,
      tagline: "Live Intelligence Workspace",
      industry: "Enterprise Technology",
      stage: "Active",
      monogram: currentCompany.slice(0, 2).toUpperCase(),
      hue: "brand" as const,
    };

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDomain, setNewDomain] = useState("");
  const [newIndustry, setNewIndustry] = useState("");

  const handleCreateCompany = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const domain = (newDomain.trim() || `${newName.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`).replace(/^https?:\/\//, "");
    const info: CompanyInfo = {
      name: newName.trim(),
      domain,
      tagline: `${newIndustry.trim() || "Technology"} Intelligence Target`,
      industry: newIndustry.trim() || "Technology & Enterprise Solutions",
      stage: "Active Target",
      monogram: newName.trim().slice(0, 2).toUpperCase(),
      hue: "brand",
      isCustom: true,
    };

    onAddCompany?.(info);
    onCompanyChange(info.name);
    setAddModalOpen(false);
    setNewName("");
    setNewDomain("");
    setNewIndustry("");
    toast.success(`Active workspace switched to ${info.name}`, {
      description: "Real-time research pipeline ready.",
    });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="h-9 gap-2 border-border/80 bg-card px-2.5 text-xs font-semibold text-foreground hover:bg-accent sm:px-3"
            aria-label="Select target company"
          >
            <span className="grid size-5 place-items-center rounded bg-brand-soft text-[10px] font-bold text-brand">
              {current.monogram}
            </span>
            <span className="max-w-[130px] truncate">{current.name}</span>
            <ChevronDown className="size-3 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-[280px] p-1.5 shadow-lg">
          <div className="flex items-center justify-between px-2 py-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Target Workspaces
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setAddModalOpen(true)}
              className="h-6 gap-1 px-1.5 text-[10px] font-semibold text-brand hover:text-brand"
            >
              <Plus className="size-3" />
              Add New
            </Button>
          </div>
          <DropdownMenuSeparator className="my-1" />
          <div className="max-h-[300px] overflow-y-auto space-y-0.5">
            {companiesList.map((c) => (
              <DropdownMenuItem
                key={c.name}
                onClick={() => {
                  onCompanyChange(c.name);
                  toast.success(`Switched workspace to ${c.name}`, {
                    description: c.industry,
                  });
                }}
                className="flex cursor-pointer items-start gap-2.5 rounded-sm p-2 text-xs"
              >
                <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded bg-brand-soft text-[11px] font-bold text-brand">
                  {c.monogram}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground truncate">{c.name}</span>
                    {c.name.toLowerCase() === currentCompany.toLowerCase() && (
                      <Check className="size-3.5 text-success shrink-0" />
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{c.domain}</p>
                </div>
              </DropdownMenuItem>
            ))}
          </div>
          <DropdownMenuSeparator className="my-1" />
          <DropdownMenuItem
            onClick={() => setAddModalOpen(true)}
            className="cursor-pointer gap-2 rounded-sm p-2 text-xs font-medium text-brand focus:bg-brand-soft"
          >
            <Plus className="size-3.5" />
            <span>Track New Company...</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Add New Company Modal */}
      <Dialog open={addModalOpen} onOpenChange={setAddModalOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Building2 className="size-5 text-brand" />
              Track New Target Company
            </DialogTitle>
            <DialogDescription className="text-xs">
              Configure a new enterprise intelligence workspace. Groq AI and Tavily will synthesize real-time research and signals.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateCompany} className="space-y-3.5 py-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Company Name *</label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Stripe, Postman, OpenAI"
                required
                className="text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Website / Canonical Domain</label>
              <Input
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="e.g. stripe.com"
                className="text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Industry / Operating Domain</label>
              <Input
                value={newIndustry}
                onChange={(e) => setNewIndustry(e.target.value)}
                placeholder="e.g. FinTech & Global Payment Infrastructure"
                className="text-xs"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setAddModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" className="gap-1.5">
                <Sparkles className="size-3.5" />
                Initialize Workspace
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
