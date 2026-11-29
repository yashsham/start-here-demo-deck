import { Hono } from "hono";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import type { AppVariables, Env } from "../../types/env.js";

const chatSchema = z.object({
  messages: z.array(
    z.object({
      role: z.enum(["system", "user", "assistant"]),
      content: z.string(),
    })
  ),
  model: z.string().optional().default("openai/gpt-oss-120b"),
  temperature: z.number().optional().default(0.2),
  jsonMode: z.boolean().optional().default(false),
});

export const aiRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

aiRoutes.post("/chat", zValidator("json", chatSchema), async (c) => {
  const { messages, model, temperature, jsonMode } = c.req.valid("json");
  const apiKey =
    c.env?.GROQ_API_KEY ||
    (c.env as any)?.["VITE_GROQ_API_KEY"] ||
    (globalThis as any)?.__env__?.["GROQ_API_KEY"] ||
    (globalThis as any)?.__env__?.["VITE_GROQ_API_KEY"] ||
    (typeof process !== "undefined" && process.env ? process.env["GROQ_API_KEY"] : undefined);

  if (!apiKey) {
    return c.json(
      {
        error:
          "GROQ_API_KEY is not configured on the Cloudflare Worker or server environment.",
      },
      500
    );
  }

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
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
      return c.json(
        { error: `Groq API Error (${response.status}): ${errorText}` },
        response.status as any
      );
    }

    const data = (await response.json()) as any;
    const content = data.choices?.[0]?.message?.content ?? "";
    return c.json({ content, usage: data.usage });
  } catch (err: any) {
    return c.json({ error: err.message || "Failed to reach Groq API" }, 500);
  }
});

const searchSchema = z.object({
  query: z.string().min(1),
  maxResults: z.number().optional().default(5),
  searchDepth: z.enum(["basic", "advanced"]).optional().default("basic"),
});

aiRoutes.post("/search", zValidator("json", searchSchema), async (c) => {
  const { query, maxResults, searchDepth } = c.req.valid("json");
  const tavilyKey =
    c.env?.TAVILY_API_KEY ||
    (c.env as any)?.["VITE_TAVILY_API_KEY"] ||
    (globalThis as any)?.__env__?.["TAVILY_API_KEY"] ||
    (globalThis as any)?.__env__?.["VITE_TAVILY_API_KEY"] ||
    (typeof process !== "undefined" && process.env ? process.env["TAVILY_API_KEY"] : undefined);

  if (!tavilyKey) {
    return c.json(
      { error: "TAVILY_API_KEY is not configured on Cloudflare Worker." },
      500
    );
  }

  try {
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: tavilyKey,
        query,
        max_results: maxResults,
        search_depth: searchDepth,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      return c.json(
        { error: `Tavily API Error (${response.status}): ${errText}` },
        response.status as any
      );
    }

    const data = (await response.json()) as any;
    return c.json(data);
  } catch (err: any) {
    return c.json({ error: err.message || "Failed to execute Tavily search" }, 500);
  }
});

const discoverSchema = z.object({
  companyName: z.string().min(1),
  domain: z.string().min(1),
  industry: z.string().optional(),
});

aiRoutes.post("/discover", zValidator("json", discoverSchema), async (c) => {
  const { companyName, domain, industry } = c.req.valid("json");
  const tavilyKey =
    c.env?.TAVILY_API_KEY ||
    (c.env as any)?.["VITE_TAVILY_API_KEY"] ||
    (globalThis as any)?.__env__?.["TAVILY_API_KEY"] ||
    (globalThis as any)?.__env__?.["VITE_TAVILY_API_KEY"] ||
    (typeof process !== "undefined" && process.env ? process.env["TAVILY_API_KEY"] : undefined);

  const groqKey =
    c.env?.GROQ_API_KEY ||
    (c.env as any)?.["VITE_GROQ_API_KEY"] ||
    (globalThis as any)?.__env__?.["GROQ_API_KEY"] ||
    (globalThis as any)?.__env__?.["VITE_GROQ_API_KEY"] ||
    (typeof process !== "undefined" && process.env ? process.env["GROQ_API_KEY"] : undefined);

  let searchContext = "";
  if (tavilyKey) {
    try {
      const query = `${companyName} ${domain} news competitor product launch`;
      const sRes = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: tavilyKey,
          query,
          max_results: 5,
        }),
      });
      if (sRes.ok) {
        const sData = (await sRes.json()) as any;
        if (Array.isArray(sData.results)) {
          searchContext = sData.results
            .map((r: any) => `Title: ${r.title}\nURL: ${r.url}\nContent: ${r.content}`)
            .join("\n\n");
        }
      }
    } catch (_tavErr) {
      // Proceed with LLM knowledge
    }
  }

  if (!groqKey) {
    return c.json({ error: "GROQ_API_KEY is not configured on Cloudflare Worker." }, 500);
  }

  try {
    const prompt = `You are a real-time corporate intelligence signal extractor.
Analyze this live research context for "${companyName}" (${domain}, Industry: "${industry || "Technology"}"):
${searchContext ? searchContext : `Company: ${companyName}, Website: ${domain}`}

Synthesize exactly 4 verified strategic signals across these 4 categories:
1. Customers (Opportunity or Threat, Urgency: High or Medium)
2. Competitors (Opportunity or Threat, Urgency: High or Medium)
3. Market (Opportunity or Threat, Urgency: High or Medium)
4. Internal (Opportunity or Threat, Urgency: High or Medium)

Return ONLY a valid JSON object matching this schema:
{
  "signals": [
    {
      "id": "sig-realtime-1",
      "category": "Customers" | "Competitors" | "Market" | "Internal",
      "type": "Opportunity" | "Threat" | "Neutral",
      "urgency": "High" | "Medium" | "Low",
      "event": "Clear, concise 1-sentence strategic event",
      "why": "2-sentence strategic explanation of why leadership must care",
      "businessArea": "Product Strategy" | "Enterprise Sales" | "Compliance" | "Operations",
      "recommendedAction": "Actionable executive priority step",
      "actionOwner": "CPO" | "CRO" | "CEO" | "CTO" | "Head of Growth",
      "relevanceScore": number between 80 and 99,
      "source": "Verified Live Source (e.g. Press Release, Financial Filing, Industry News)",
      "evidence": "Verifiable factual evidence excerpt with source attribution"
    }
  ]
}`;

    const gRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        messages: [
          { role: "system", content: "You are a senior equity intelligence engine. Output valid JSON only." },
          { role: "user", content: prompt },
        ],
        temperature: 0.2,
        response_format: { type: "json_object" },
      }),
    });

    if (!gRes.ok) {
      const errText = await gRes.text();
      return c.json({ error: `Groq error: ${errText}` }, gRes.status as any);
    }

    const gData = (await gRes.json()) as any;
    const content = gData.choices?.[0]?.message?.content ?? "";
    const parsed = JSON.parse(content);
    return c.json({ success: true, signals: parsed.signals || [] });
  } catch (err: any) {
    return c.json({ error: err.message || "Failed to discover signals" }, 500);
  }
});

const researchSchema = z.object({
  companyName: z.string().min(1),
  domain: z.string().min(1),
  industry: z.string().optional(),
});

aiRoutes.post("/research", zValidator("json", researchSchema), async (c) => {
  const { companyName, domain, industry } = c.req.valid("json");
  const rootDomain = domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "");

  const tavilyKey =
    c.env?.TAVILY_API_KEY ||
    (c.env as any)?.["VITE_TAVILY_API_KEY"] ||
    (globalThis as any)?.__env__?.["TAVILY_API_KEY"] ||
    (globalThis as any)?.__env__?.["VITE_TAVILY_API_KEY"] ||
    (typeof process !== "undefined" && process.env ? process.env["TAVILY_API_KEY"] : undefined);

  const groqKey =
    c.env?.GROQ_API_KEY ||
    (c.env as any)?.["VITE_GROQ_API_KEY"] ||
    (globalThis as any)?.__env__?.["GROQ_API_KEY"] ||
    (globalThis as any)?.__env__?.["VITE_GROQ_API_KEY"] ||
    (typeof process !== "undefined" && process.env ? process.env["GROQ_API_KEY"] : undefined);

  let searchContext = "";
  const collectedSources: { title: string; url: string; snippet: string }[] = [];

  if (tavilyKey) {
    try {
      const queries = [
        `"${companyName}" ${rootDomain} company overview founders products`,
        `"${companyName}" funding news traction crunchbase`,
      ];

      for (const query of queries) {
        try {
          const sRes = await fetch("https://api.tavily.com/search", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              api_key: tavilyKey,
              query,
              max_results: 3,
            }),
          });
          if (sRes.ok) {
            const sData = (await sRes.json()) as any;
            if (Array.isArray(sData.results)) {
              for (const r of sData.results) {
                if (r.url && !collectedSources.some((s) => s.url === r.url)) {
                  collectedSources.push({
                    title: r.title || "Web Source",
                    url: r.url,
                    snippet: r.content || "",
                  });
                }
              }
            }
          }
        } catch {}
      }

      if (collectedSources.length > 0) {
        searchContext = collectedSources
          .map((s, i) => `[Source ${i + 1}] Title: ${s.title}\nURL: ${s.url}\nExcerpt: ${s.snippet}`)
          .join("\n\n");
      }
    } catch (_tavErr) {
      // Proceed with LLM knowledge
    }
  }

  if (!groqKey) {
    return c.json({ error: "GROQ_API_KEY is not configured on Cloudflare Worker." }, 500);
  }

  try {
    const prompt = `You are a Principal Corporate Research Intelligence Analyst.
Analyze the following verified live web research context for company "${companyName}" (${rootDomain}, operating in: "${industry || "Technology & Software"}"):

${searchContext ? searchContext : `Target: ${companyName}, Domain: ${rootDomain}`}

Generate a comprehensive, deeply grounded Research Dossier and Truth Architecture.
For factsVsAssumptions:
- Every statement must be factual, concrete, and non-generic (cite actual founding years, founders, products, funding, metrics, or operating models).
- "sourceUrl" MUST use the EXACT real URL from the provided web search sources above when available, or an authoritative domain path (e.g. https://${rootDomain}/about). NEVER make up non-existent links.
- "publisher" must name the real publication or authority (e.g. "YourStory Media", "Crunchbase", "Inc42", "The Economic Times", "MCA Corporate Registry", "Official Portal").
- "category" must be one of: "Corporate & Founding", "Funding & Capitalization", "Product Capabilities", "User Traction & Scale", "Monetization & Pricing", "Partnerships & Alliances".
- "evidenceSnippet" must be a direct verbatim excerpt or rigorous citation quote from the source proving the statement.

Return ONLY a valid JSON object matching this schema:
{
  "company": "${companyName}",
  "overview": "Rigorous 2-3 sentence corporate overview with exact market niche, founding background, and value proposition.",
  "productsAndServices": [
    { "title": "Product/Service Name", "description": "Crisp 1-2 sentence description", "maturity": "Live" | "Pilot" | "Planned" }
  ],
  "businessModel": [
    { "stream": "Revenue Stream Name", "model": "Delivery and pricing model", "targetShare": "e.g. 50%" }
  ],
  "customerSegments": [
    { "name": "Target Customer Segment", "profile": "Ideal customer profile", "painPoint": "Core friction point" }
  ],
  "positioning": [
    { "pillar": "Differentiating Strategic Pillar", "differentiator": "Why customers pick this solution" }
  ],
  "factsVsAssumptions": [
    {
      "statement": "Concrete factual statement (e.g. 'Founded in 2018 by X and Y in Pune; raised $2M pre-Series A')",
      "type": "Verified Fact" | "Operating Assumption" | "Public Stated Claim",
      "category": "Corporate & Founding" | "Funding & Capitalization" | "Product Capabilities" | "User Traction & Scale" | "Monetization & Pricing" | "Partnerships & Alliances",
      "publisher": "Authoritative publisher or registry name",
      "evidenceSource": "Source description (e.g. 'YourStory Funding Report (Feb 2021)')",
      "sourceUrl": "EXACT valid URL from search results or valid domain URL",
      "evidenceSnippet": "Verbatim quote or direct citation proving the statement",
      "confidence": number between 65 and 99,
      "verifiedDate": "e.g. Nov 2024 or Live Scanned"
    }
  ]
}
Include exactly 3-4 products, 3 business model streams, 3 customer segments, 3 positioning pillars, and exactly 5-6 verified facts vs assumptions.`;

    const gRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${groqKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        messages: [
          { role: "system", content: "You are a senior equity intelligence engine. Output valid JSON only." },
          { role: "user", content: prompt },
        ],
        temperature: 0.15,
        response_format: { type: "json_object" },
      }),
    });

    if (!gRes.ok) {
      const errText = await gRes.text();
      return c.json({ error: `Groq error: ${errText}` }, gRes.status as any);
    }

    const gData = (await gRes.json()) as any;
    const content = gData.choices?.[0]?.message?.content ?? "";
    const parsed = JSON.parse(content);
    return c.json({ success: true, dossier: parsed });
  } catch (err: any) {
    return c.json({ error: err.message || "Failed to synthesize research dossier" }, 500);
  }
});

