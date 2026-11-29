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
