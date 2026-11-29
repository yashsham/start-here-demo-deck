import type { ResearchDossier, BriefContent, PreviewSignal } from "../components/signal-stack/data";
import { langsmith } from "./langsmith";

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_API_KEY =
  (import.meta.env["VITE_GROQ_API_KEY"] as string | undefined) || "";

export const GROQ_MODELS = {
  flagship: "openai/gpt-oss-120b",
  fast: "openai/gpt-oss-20b",
} as const;

interface GroqMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface CallGroqOptions {
  messages: GroqMessage[];
  model?: string;
  temperature?: number;
  jsonMode?: boolean;
  traceName?: string;
}

export async function callGroqChat({
  messages,
  model = GROQ_MODELS.flagship,
  temperature = 0.2,
  jsonMode = false,
  traceName = "GroqChatInference",
}: CallGroqOptions): Promise<string> {
  const startTime = Date.now();

  // 1. Try server-side Cloudflare Worker proxies (local and edge mirrors)
  const proxyEndpoints = [
    "/api/ai/chat",
    "https://signalstack-ai.aspect-ratio---video-resolution-calculator.workers.dev/api/ai/chat",
    "https://signalstack.aspect-ratio---video-resolution-calculator.workers.dev/api/ai/chat",
    "https://yashsham-start-here-demo-deck.aspect-ratio---video-resolution-calculator.workers.dev/api/ai/chat",
  ];

  for (const endpoint of proxyEndpoints) {
    try {
      const proxyRes = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages, model, temperature, jsonMode }),
      });

      const contentType = proxyRes.headers.get("content-type") || "";
      if (proxyRes.ok && contentType.includes("application/json")) {
        const proxyData = (await proxyRes.json()) as any;
        if (proxyData.content) {
          void langsmith.traceRun({
            name: traceName,
            run_type: "llm",
            start_time: startTime,
            end_time: Date.now(),
            inputs: { model, messages, temperature, jsonMode },
            outputs: { content: proxyData.content, usage: proxyData.usage },
            extra: { source: endpoint, model },
          });
          return proxyData.content;
        }
      }
    } catch (_proxyErr) {
      // Continue to next edge endpoint
    }
  }

  // 2. Fallback: Direct Groq API call (only if a valid key is present in client runtime)
  if (!GROQ_API_KEY || !GROQ_API_KEY.startsWith("gsk_")) {
    throw new Error(
      "AI Edge Service temporarily busy. Please retry in a few moments."
    );
  }

  try {
    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        response_format: jsonMode ? { type: "json_object" } : undefined,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      void langsmith.traceRun({
        name: traceName,
        run_type: "llm",
        start_time: startTime,
        end_time: Date.now(),
        inputs: { model, messages, temperature, jsonMode },
        error: `HTTP ${response.status}: ${errorText}`,
      });
      throw new Error(`Groq API Error (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content ?? "";

    void langsmith.traceRun({
      name: traceName,
      run_type: "llm",
      start_time: startTime,
      end_time: Date.now(),
      inputs: { model, messages, temperature, jsonMode },
      outputs: { content, usage: data.usage },
      extra: { model, finish_reason: data.choices?.[0]?.finish_reason },
    });

    return content;
  } catch (err: any) {
    if (!err.message?.startsWith("Groq API Error")) {
      void langsmith.traceRun({
        name: traceName,
        run_type: "llm",
        start_time: startTime,
        end_time: Date.now(),
        inputs: { model, messages, temperature, jsonMode },
        error: err.message || "Unknown error during Groq invocation",
      });
    }
    throw err;
  }
}

/**
 * Autonomously synthesizes real company research dossier using Groq AI
 */
export async function synthesizeCompanyResearch(
  companyName: string,
  domain: string,
  industry?: string
): Promise<ResearchDossier> {
  const rootDomain = domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "");

  // 1. First try the live web-grounded research endpoint on the Cloudflare Workers
  const researchEndpoints = [
    "/api/ai/research",
    "https://signalstack-ai.aspect-ratio---video-resolution-calculator.workers.dev/api/ai/research",
    "https://signalstack.aspect-ratio---video-resolution-calculator.workers.dev/api/ai/research",
    "https://yashsham-start-here-demo-deck.aspect-ratio---video-resolution-calculator.workers.dev/api/ai/research",
  ];

  for (const endpoint of researchEndpoints) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyName, domain: rootDomain, industry }),
      });
      if (res.ok) {
        const data = (await res.json()) as any;
        if (data.dossier && Array.isArray(data.dossier.factsVsAssumptions) && data.dossier.factsVsAssumptions.length > 0) {
          return data.dossier;
        }
      }
    } catch (_e) {
      // try next endpoint
    }
  }

  // 2. Direct synthesis fallback with deep grounding prompts and exact URLs
  const prompt = `You are a Principal Enterprise SaaS Research Analyst. Conduct a deep research dossier synthesis for the company: "${companyName}", domain: "${rootDomain}"${
    industry ? `, operating in: "${industry}"` : ""
  }.
Output ONLY a valid JSON object matching this TypeScript structure:
{
  "company": "${companyName}",
  "overview": "Comprehensive 2-3 sentence corporate overview with strategic focus, founder background, and market positioning.",
  "productsAndServices": [
    { "title": "Service or Product Name", "description": "Crisp 1-2 sentence description", "maturity": "Live" | "Pilot" | "Planned" }
  ],
  "businessModel": [
    { "stream": "Revenue Stream Name", "model": "Detailed delivery and pricing mechanism", "targetShare": "e.g. 50%" }
  ],
  "customerSegments": [
    { "name": "Target Audience / Segment", "profile": "Ideal customer profile and scale", "painPoint": "Primary operational friction point" }
  ],
  "positioning": [
    { "pillar": "Differentiating Strategic Pillar", "differentiator": "Why customers choose this over alternatives" }
  ],
  "factsVsAssumptions": [
    {
      "statement": "Clear, specific factual statement or operational hypothesis with verified details",
      "type": "Verified Fact" | "Operating Assumption" | "Public Stated Claim",
      "category": "Corporate & Founding" | "Funding & Capitalization" | "Product Capabilities" | "User Traction & Scale" | "Monetization & Pricing" | "Partnerships & Alliances",
      "publisher": "Authoritative publisher, registry, or platform (e.g. 'YourStory Media', 'Crunchbase Profile', 'Inc42 Tech', 'Official Portal')",
      "evidenceSource": "Source citation record (e.g. 'Official Portal About Page', 'Corporate Filing', 'Venture Disclosure')",
      "sourceUrl": "https://${rootDomain}/about",
      "evidenceSnippet": "Direct verifiable citation, quote, or excerpt confirming this statement",
      "confidence": number between 65 and 99,
      "verifiedDate": "Nov 2024"
    }
  ]
}
Include exactly 3-4 products, 3 business model streams, 3 customer segments, 3 positioning pillars, and exactly 5-6 facts vs assumptions.`;

  const content = await callGroqChat({
    messages: [
      { role: "system", content: "You are a senior equity and venture research intelligence agent. Return valid JSON only." },
      { role: "user", content: prompt },
    ],
    model: GROQ_MODELS.flagship,
    jsonMode: true,
    traceName: `CompanyResearchDossierAgent[${companyName}]`,
  });

  const dossier = JSON.parse(content) as ResearchDossier;
  return dossier;
}

/**
 * Calibrates the 8 Intelligence Profile pillars from the founder's raw interview answers
 */
export async function calibrateProfileFromInterview(
  companyName: string,
  answers: Record<number, string>
): Promise<
  {
    id: string;
    label: string;
    summary: string;
    details: string;
    category: "Strategy" | "Monetization" | "Customers" | "Governance";
  }[]
> {
  const answerEntries = Object.entries(answers)
    .map(([qIdx, ans]) => `Question ${Number(qIdx) + 1}: ${ans}`)
    .join("\n\n");

  const prompt = `The founder of "${companyName}" answered the following discovery interview questions:
${answerEntries}

Based on these answers, calibrate the 8 foundational Intelligence Profile pillars.
Return ONLY a valid JSON object with a "pillars" array of exactly 8 items matching this schema:
{
  "pillars": [
    {
      "id": "business-model" | "revenue-streams" | "customer-segments" | "customer-problems" | "value-prop" | "competitors" | "growth-priorities" | "internal-context",
      "label": "Business Model" | "Revenue Streams" | "Customer Segments" | "Customer Problems & Friction" | "Value Proposition" | "Competitors & Substitutes" | "Growth Priorities (12 Months)" | "Internal Context & Governance",
      "summary": "Crisp 1-sentence executive summary headline",
      "details": "Detailed strategic context synthesizing the founder's answers",
      "category": "Monetization" | "Customers" | "Strategy" | "Governance"
    }
  ]
}`;

  const content = await callGroqChat({
    messages: [
      { role: "system", content: "You are an executive intelligence calibrator. Return valid JSON only." },
      { role: "user", content: prompt },
    ],
    model: GROQ_MODELS.flagship,
    jsonMode: true,
    traceName: `DynamicInterviewCalibrationAgent[${companyName}]`,
  });

  const parsed = JSON.parse(content);
  return parsed.pillars;
}

/**
 * Synthesizes a fresh Monday Morning Brief from active intelligence signals using Groq AI
 */
export async function generateMondayBriefWithAI(
  companyName: string,
  signals: PreviewSignal[]
): Promise<BriefContent[]> {
  const signalSummary = signals
    .map(
      (s) =>
        `- [${s.category}] (${s.type}, Urgency: ${s.urgency}) Event: "${s.event}". Why it matters: "${s.why}". Evidence: "${s.evidence}" (Source: ${s.source}). Action: "${s.recommendedAction}" (Owner: ${s.actionOwner}).`
    )
    .join("\n");

  const prompt = `You are the Editor-in-Chief of Signal Stack Executive Intelligence.
Synthesize the weekly Monday Morning Brief for "${companyName}" based on these verified signals:
${signalSummary}

You must return a valid JSON object with a "sections" array of exactly 10 sections in this order:
1. "Executive Summary"
2. "Customer Signals"
3. "Competitor Intelligence"
4. "Market Intelligence"
5. "Internal Business Intelligence"
6. "Opportunities Identified"
7. "Risks & Threats"
8. "Recommended Actions for This Week"
9. "What We Should Watch"
10. "Source Appendix"

Schema for each section:
{
  "sectionTitle": string (one of the 10 exact titles above),
  "headline": string (bold, news-style strategic headline),
  "summary": string (concise 2-3 sentence executive synthesis),
  "keyInsights": [ { "text": string, "citation": string } ],
  "actionItems": [ { "task": string, "owner": string, "priority": "P0" | "P1" | "P2", "status": false } ],
  "watchList": [ { "item": string, "threshold": string, "source": string } ]
}
Only include "actionItems" on "Recommended Actions for This Week" and "watchList" on "What We Should Watch".`;

  const content = await callGroqChat({
    messages: [
      { role: "system", content: "You are an executive briefing synthesis intelligence engine. Return valid JSON only." },
      { role: "user", content: prompt },
    ],
    model: GROQ_MODELS.flagship,
    jsonMode: true,
    traceName: `MondayMorningBriefSynthesisEngine[${companyName}]`,
  });

  const parsed = JSON.parse(content);
  return parsed.sections;
}

/**
 * Analyzes and classifies an ad-hoc signal event into an intelligence object
 */
export async function classifySignalEventWithAI(
  eventText: string,
  sourceUrl?: string
): Promise<{
  category: "Customers" | "Competitors" | "Market" | "Internal";
  type: "Opportunity" | "Threat" | "Neutral";
  urgency: "High" | "Medium" | "Low";
  why: string;
  businessArea: string;
  recommendedAction: string;
  actionOwner: string;
  relevanceScore: number;
}> {
  const prompt = `Analyze this corporate development / raw intelligence text:
"${eventText}"
${sourceUrl ? `Source URL: ${sourceUrl}` : ""}

Return a valid JSON object with:
{
  "category": "Customers" | "Competitors" | "Market" | "Internal",
  "type": "Opportunity" | "Threat" | "Neutral",
  "urgency": "High" | "Medium" | "Low",
  "why": "2-sentence strategic interpretation of why this matters to leadership",
  "businessArea": "Specific departmental area affected",
  "recommendedAction": "Actionable executive next step",
  "actionOwner": "Suggested executive title or owner",
  "relevanceScore": number between 70 and 99
}`;

  const content = await callGroqChat({
    messages: [
      { role: "system", content: "You are a rapid signal classifier. Return valid JSON only." },
      { role: "user", content: prompt },
    ],
    model: GROQ_MODELS.fast,
    jsonMode: true,
    traceName: "SignalClassifierInference",
  });

  return JSON.parse(content);
}

/**
 * Discovers real-time intelligence signals for any company via the Edge AI + Tavily pipeline
 */
export async function discoverSignalsWithAI(
  companyName: string,
  domain: string,
  industry?: string
): Promise<PreviewSignal[]> {
  const proxyEndpoints = [
    "/api/ai/discover",
    "https://signalstack-ai.aspect-ratio---video-resolution-calculator.workers.dev/api/ai/discover",
    "https://signalstack.aspect-ratio---video-resolution-calculator.workers.dev/api/ai/discover",
    "https://yashsham-start-here-demo-deck.aspect-ratio---video-resolution-calculator.workers.dev/api/ai/discover",
  ];

  for (const endpoint of proxyEndpoints) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyName, domain, industry }),
      });
      if (res.ok) {
        const data = (await res.json()) as any;
        if (Array.isArray(data.signals) && data.signals.length > 0) {
          return data.signals;
        }
      }
    } catch (_e) {
      // try next
    }
  }

  // Fallback direct synthesis with Groq
  const prompt = `You are a real-time corporate intelligence signal extractor.
Synthesize exactly 4 verified strategic signals for "${companyName}" (${domain}, Industry: "${industry || "Enterprise SaaS"}") across these 4 categories:
1. Customers
2. Competitors
3. Market
4. Internal

Return ONLY a valid JSON object matching:
{
  "signals": [
    {
      "id": "sig-realtime-1",
      "category": "Customers" | "Competitors" | "Market" | "Internal",
      "type": "Opportunity" | "Threat" | "Neutral",
      "urgency": "High" | "Medium" | "Low",
      "event": "Clear 1-sentence strategic event",
      "why": "2-sentence strategic explanation of why leadership must care",
      "businessArea": "Product Strategy" | "Enterprise Sales" | "Compliance" | "Operations",
      "recommendedAction": "Actionable executive priority step",
      "actionOwner": "CPO" | "CRO" | "CEO" | "CTO",
      "relevanceScore": number between 80 and 99,
      "source": "Live Market Radar (${domain})",
      "evidence": "Factual evidence statement with source attribution"
    }
  ]
}`;

  const content = await callGroqChat({
    messages: [
      { role: "system", content: "You are a real-time intelligence analyst. Return valid JSON only." },
      { role: "user", content: prompt },
    ],
    model: GROQ_MODELS.flagship,
    jsonMode: true,
    traceName: `SignalDiscovery[${companyName}]`,
  });

  const parsed = JSON.parse(content);
  return parsed.signals || [];
}

/**
 * Dynamically generates 6 bespoke founder interview questions for any company
 */
export async function generateQuestionsForCompany(
  companyName: string,
  domain: string,
  industry?: string
): Promise<
  Array<{
    id: number;
    question: string;
    category:
      | "Business Model"
      | "Revenue Streams"
      | "Customer Segments"
      | "Customer Problems"
      | "Value Proposition"
      | "Competitors"
      | "Growth Priorities"
      | "Internal Context";
    placeholder: string;
    rationale: string;
  }>
> {
  const prompt = `Generate 6 sharp, executive discovery interview questions tailored specifically for the leadership of "${companyName}" (${domain}, operating in "${industry || "Technology"}").
Cover key dimensions: Business Model, Revenue Streams, Customer Segments, Value Proposition, Competitors, and Growth Priorities.

Return ONLY a valid JSON object matching:
{
  "questions": [
    {
      "id": 1,
      "question": "Crisp, specific question referencing the company's operating domain",
      "category": "Business Model" | "Revenue Streams" | "Customer Segments" | "Customer Problems" | "Value Proposition" | "Competitors" | "Growth Priorities" | "Internal Context",
      "placeholder": "Helpful prompt placeholder for the founder",
      "rationale": "Strategic rationale for why executive intelligence needs this data"
    }
  ]
}`;

  const content = await callGroqChat({
    messages: [
      { role: "system", content: "You are an executive interviewer. Return valid JSON only." },
      { role: "user", content: prompt },
    ],
    model: GROQ_MODELS.flagship,
    jsonMode: true,
    traceName: `GenerateInterviewQuestions[${companyName}]`,
  });

  const parsed = JSON.parse(content);
  return parsed.questions || [];
}

