import { useState, useEffect, useMemo } from "react";
import { MessageSquareText, Layers, CheckCircle, ChevronDown, Lock, Sparkles, Building2, User, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { InterviewQuestionCard } from "../components/interview-question-card";
import {
  questionsByCompany,
  CUSTOM_PILLARS_STORAGE_KEY,
  type CompanyName,
  type CompanyInfo,
  type Section,
} from "../data";
import { generateQuestionsForCompany, calibrateProfileFromInterview } from "@/lib/groq";

export function InterviewScreen({
  company,
  companyInfo,
  onNavigate,
}: {
  company: CompanyName;
  companyInfo?: CompanyInfo;
  onNavigate: (section: Section) => void;
}) {
  const initialQuestions = useMemo<string[]>(() => {
    const raw = (questionsByCompany as any)[company] || questionsByCompany["EDXSO"] || [];
    if (Array.isArray(raw)) {
      return raw.map((q: any) => (typeof q === "string" ? q : q?.question || String(q))).filter(Boolean);
    }
    return ["What is your primary strategic focus for this quarter?"];
  }, [company]);

  const [questions, setQuestions] = useState<string[]>(initialQuestions);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [skipped, setSkipped] = useState<number[]>([]);
  const [showProfileDrawer, setShowProfileDrawer] = useState(true);
  const [isGeneratingQuestions, setIsGeneratingQuestions] = useState(false);
  const [isCalibrating, setIsCalibrating] = useState(false);

  // Generate tailored questions if custom company
  useEffect(() => {
    setStep(0);
    setAnswers({});
    setSkipped([]);

    if (!(questionsByCompany as any)[company]) {
      void fetchTailoredQuestions();
    } else {
      const predefined = (questionsByCompany as any)[company] || [];
      const cleanStrings = predefined.map((q: any) => (typeof q === "string" ? q : q?.question || String(q)));
      setQuestions(cleanStrings.length > 0 ? cleanStrings : initialQuestions);
    }
  }, [company]);

  const fetchTailoredQuestions = async () => {
    setIsGeneratingQuestions(true);
    try {
      const domain = companyInfo?.domain || `${company.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`;
      const industry = companyInfo?.industry || "Enterprise SaaS";
      const customQuestions = await generateQuestionsForCompany(company, domain, industry);
      if (Array.isArray(customQuestions) && customQuestions.length > 0) {
        // ALWAYS convert to clean strings to prevent React object child errors
        const questionStrings = customQuestions
          .map((q: any) => (typeof q === "string" ? q : q?.question || ""))
          .filter(Boolean);
        if (questionStrings.length > 0) {
          setQuestions(questionStrings);
          return;
        }
      }
    } catch (_err) {
      // Fallback to default questions
    } finally {
      setIsGeneratingQuestions(false);
    }

    const fallback = (questionsByCompany as any)[company] || questionsByCompany["EDXSO"] || [];
    const strings = fallback.map((q: any) => (typeof q === "string" ? q : q?.question || String(q))).filter(Boolean);
    setQuestions(strings.length > 0 ? strings : initialQuestions);
  };

  const handleNext = async () => {
    if (step < questions.length - 1) {
      setStep((prev) => prev + 1);
      toast.success("Answer recorded in preview profile", {
        description: `Progress: ${step + 2} of ${questions.length}`,
      });
    } else {
      setIsCalibrating(true);
      toast.info("Groq AI: Calibrating Intelligence Profile Pillars...", {
        description: "Synthesizing strategic interview responses with openai/gpt-oss-120b.",
      });

      try {
        const calibrated = await calibrateProfileFromInterview(company, answers);
        if (Array.isArray(calibrated) && calibrated.length > 0 && typeof window !== "undefined") {
          window.localStorage.setItem(
            `${CUSTOM_PILLARS_STORAGE_KEY}_${company}`,
            JSON.stringify(calibrated)
          );
        }
        toast.success("Founder Discovery Interview Completed & Profile Calibrated!", {
          description: "All 8 strategic pillars updated with your real-time responses.",
        });
      } catch (err: any) {
        toast.success("Founder Discovery Interview Completed!", {
          description: "Answers recorded for profile synthesis.",
        });
      } finally {
        setIsCalibrating(false);
        onNavigate("profile");
      }
    }
  };

  const handlePrevious = () => {
    setStep((prev) => Math.max(0, prev - 1));
  };

  const handleSkip = () => {
    if (!skipped.includes(step)) {
      setSkipped((prev) => [...prev, step]);
    }
    toast.info("Confidential question skipped for this session");
    if (step < questions.length - 1) {
      setStep((prev) => prev + 1);
    }
  };

  const answeredCount = Object.keys(answers).length;
  const skippedCount = skipped.length;
  const totalCompleted = answeredCount + skippedCount;

  if (isGeneratingQuestions) {
    return (
      <div className="signal-panel p-12 text-center space-y-4">
        <div className="mx-auto grid size-12 place-items-center rounded-xl bg-brand-soft text-brand">
          <Sparkles className="size-6 animate-pulse" />
        </div>
        <div>
          <h3 className="signal-display text-base font-bold text-foreground">
            Calibrating Strategic Interview Inquiries...
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Tailoring executive questions for <span className="font-semibold text-foreground">{company}</span> with Groq AI.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2 text-xs text-brand font-medium">
          <Loader2 className="size-4 animate-spin" />
          <span>Generating executive interview guide...</span>
        </div>
      </div>
    );
  }

  const defaultPillarTitles = [
    "Institutional Focus & Urgency",
    "Target Personas & Scale",
    "Implementation Bottlenecks",
    "Trust & Proof-Points",
    "Competitive Substitutes",
    "Regulatory Tailwinds",
    "12-Month Expansion Milestones",
    "Early Leading Indicators",
    "Confidential Constraints",
    "Executive Decision Mandate",
  ];

  // Dynamically map pillars to the active question count
  const profilePillars = (questions.length > 0 ? questions : ["Question 1"]).map((_, idx) => ({
    title: defaultPillarTitles[idx] || `Strategic Dimension ${idx + 1}`,
    qIdx: idx,
  }));

  const safeStep = Math.max(0, Math.min(step, Math.max(0, questions.length - 1)));

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(320px,1.1fr)]">
      {/* Left: Active Question Card */}
      <InterviewQuestionCard
        questionNumber={safeStep}
        totalQuestions={Math.max(1, questions.length)}
        questionText={questions[safeStep] ?? "What is your primary operational objective?"}
        answer={answers[safeStep] ?? ""}
        onAnswerChange={(val) => setAnswers((prev) => ({ ...prev, [safeStep]: val }))}
        onPrevious={handlePrevious}
        onNext={handleNext}
        onSkip={handleSkip}
        companyName={company}
      />

      {/* Right: Live Intelligence Profile Sidebar */}
      <aside className="signal-panel p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-border/80 pb-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Real-Time Synthesis
            </span>
            <h3 className="signal-display text-sm font-bold text-foreground">
              Live Profile Preview
            </h3>
          </div>
          <Badge variant="secondary" className="bg-brand-soft text-brand text-xs font-semibold">
            {answeredCount}/{questions.length} Answered
          </Badge>
        </div>

        <div className="rounded-lg bg-secondary/50 p-3 text-xs">
          <div className="flex justify-between font-semibold text-muted-foreground mb-1.5">
            <span>Intake Completion</span>
            <span className="text-foreground">{Math.round((totalCompleted / questions.length) * 100)}%</span>
          </div>
          <Progress
            value={(totalCompleted / questions.length) * 100}
            className="h-1.5 bg-background [&>div]:bg-primary"
          />
        </div>

        <div className="divide-y divide-border/60 max-h-[500px] overflow-y-auto pr-1">
          {profilePillars.map((pillar) => {
            const hasAnswer = Boolean(answers[pillar.qIdx]?.trim());
            const isSkipped = skipped.includes(pillar.qIdx);
            const isCurrent = step === pillar.qIdx;

            return (
              <div
                key={pillar.title}
                onClick={() => setStep(pillar.qIdx)}
                className={`py-3 cursor-pointer rounded-md px-2 transition-colors ${
                  isCurrent ? "bg-accent/60 font-semibold" : "hover:bg-secondary/40"
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="text-foreground font-medium">{pillar.title}</span>
                  {hasAnswer ? (
                    <Badge variant="outline" className="bg-success-soft text-success text-[9px] border-0">
                      Captured
                    </Badge>
                  ) : isSkipped ? (
                    <Badge variant="outline" className="bg-muted text-muted-foreground text-[9px] border-0">
                      Skipped
                    </Badge>
                  ) : isCurrent ? (
                    <Badge variant="outline" className="bg-brand-soft text-brand text-[9px] border-0">
                      Active
                    </Badge>
                  ) : (
                    <span className="text-[10px] text-muted-foreground">Pending</span>
                  )}
                </div>

                <p className="mt-1 text-[11px] leading-normal text-muted-foreground line-clamp-2">
                  {hasAnswer
                    ? answers[pillar.qIdx]
                    : isSkipped
                    ? "Marked as confidential · excluded from standard brief synthesis"
                    : "Awaiting founder response…"}
                </p>
              </div>
            );
          })}
        </div>

        <div className="pt-2 border-t border-border/80">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onNavigate("profile")}
            className="w-full text-xs"
          >
            Open Intelligence Profile Screen
          </Button>
        </div>
      </aside>
    </div>
  );
}
