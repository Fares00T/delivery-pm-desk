import Anthropic from "@anthropic-ai/sdk";
import { checkPasscode } from "../lib/auth.js";

const MODEL = "claude-opus-5-5";
let client = null; // created on first use so a missing key gives a clear error

const str = { type: "string" };
const arr = (items) => ({ type: "array", items });
const obj = (props) => ({
  type: "object",
  properties: props,
  required: Object.keys(props),
  additionalProperties: false,
});

const STYLE =
  "You support a product manager in their first months on the food-delivery product at Yassir, " +
  "a super-app in Algeria (customers, restaurants, couriers and operations; money in DZD). " +
  "Write in plain, direct English. Short sentences, no filler, no hype. " +
  "Never invent facts, names, numbers or dates that are not in the input. " +
  "When something is unknown, leave the field empty or say it is unknown.";

const TASKS = {
  capture: {
    effort: "medium",
    system: STYLE + " Your job here: turn raw meeting notes or a transcript into a clean record.",
    schema: obj({
      summary: str,
      decisions: arr(obj({ text: str, who: str })),
      actions: arr(obj({ text: str, owner: str, due: str })),
      questions: arr(str),
    }),
    prompt: (i) =>
      `Today is ${i.today} (${i.weekday}).${i.title ? ` Meeting: ${i.title}.` : ""}

From the notes below, return:
- summary: 2 to 4 sentences on what the meeting covered and how it ended.
- decisions: things that were agreed. "who" is the person or group who decided, or "".
- actions: concrete next steps, each starting with a verb. "owner" is the person responsible as named in the notes ("Me" if the note-taker took it), or "" if unclear. "due" is a date as YYYY-MM-DD only if the notes give one (resolve words like "Friday" or "next week" against today's date), otherwise "".
- questions: questions that were raised and not answered.
Use empty lists when there is nothing. The notes may be in English, French or Darija; write the output in English.

<notes>
${i.notes}
</notes>`,
  },

  brief: {
    effort: "medium",
    system: STYLE + " Your job here: write the PM's morning brief from the state of their desk.",
    schema: obj({
      headline: str,
      focus: str,
      meetings: arr(obj({ time: str, title: str, prep: str })),
      tasks: arr(str),
      watch: arr(str),
    }),
    prompt: (i) =>
      `Here is my desk this morning, as JSON:

<desk>
${JSON.stringify(i, null, 1)}
</desk>

Return:
- headline: one line on where I stand today (day of my 90 days if known, and what matters most).
- focus: the single most important thing to get done today and why, in 1 or 2 sentences. Pick from my open actions, plan items or backlog; do not make up new work.
- meetings: one entry per meeting I gave you, in time order, with "prep" = what to bring, ask or decide, linked to my open items where possible. Empty list if I gave no meetings.
- tasks: up to 5 other things for today, most important first. Overdue actions come first.
- watch: up to 3 short warnings, such as overdue actions, metrics off target or questions open for a long time. Empty list if none.`,
  },

  spec_questions: {
    effort: "medium",
    system: STYLE + " Your job here: prepare to write a product spec by asking the questions that matter.",
    schema: obj({ title: str, questions: arr(str) }),
    prompt: (i) =>
      `I want to write a spec for this idea (main side of the marketplace: ${i.side}):

<idea>
${i.idea}
</idea>

Return a short working title, and 3 to 5 questions whose answers would most change the spec: who exactly has the problem and how often, what happens today, constraints from operations, couriers or restaurants, and how we will know it worked. Ask one thing per question, in plain words.`,
  },

  spec: {
    effort: "high",
    system: STYLE + " Your job here: write a clear, buildable product spec for a food-delivery feature.",
    schema: obj({
      title: str,
      problem: str,
      users: str,
      solution: str,
      user_flow: str,
      success_metrics: str,
      edge_cases: str,
      out_of_scope: str,
      open_questions: str,
    }),
    prompt: (i) =>
      `Write a spec for this idea (main side of the marketplace: ${i.side}).

<idea>
${i.idea}
</idea>

My answers to your questions:
<answers>
${(i.answers || []).map((x) => `Q: ${x.q}\nA: ${x.a || "(no answer)"}`).join("\n\n")}
</answers>

Fill each field as plain text; use "- " bullets inside a field where a list reads better.
- problem: the problem and the evidence for it from my input.
- users: who has it (customers, restaurants, couriers or operations) and in which situation.
- solution: what we build, at the level a designer and engineers can start from.
- user_flow: the steps, numbered, for each side that is touched.
- success_metrics: the main metric and 1 or 2 guardrails, with how to measure them.
- edge_cases: real delivery cases such as courier no-show, restaurant out of stock, cancellation after pickup, cash on delivery, weak network, wrong address.
- out_of_scope: what this version does not do.
- open_questions: what I still need to find out, including anything my answers left unclear.`,
  },

  weekly: {
    effort: "medium",
    system: STYLE + " Your job here: turn a rough weekly update into one the PM can send to their manager.",
    schema: obj({ update: str }),
    prompt: (i) =>
      `Rewrite this weekly update so it reads well and is quick to scan. Keep every fact, number and name; add nothing new. Use these sections when there is content for them: Done, Metrics, Decisions, Next week, Need help with. Under 250 words, plain text with "- " bullets, no markdown headings symbols.

<draft>
${i.draft}
</draft>`,
  },
};

export default async function handler(req, res) {
  if (!checkPasscode(req, res)) return;
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(503).json({ error: "AI is not set up yet. Add ANTHROPIC_API_KEY in your Vercel project settings, then redeploy." });
  }

  const { task, input } = req.body || {};
  const t = TASKS[task];
  if (!t || !input || typeof input !== "object") {
    return res.status(400).json({ error: "Unknown request." });
  }
  if (JSON.stringify(input).length > 200000) {
    return res.status(413).json({ error: "That is too long. Split the notes into smaller parts." });
  }

  try {
    client ??= new Anthropic();
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: t.effort, format: { type: "json_schema", schema: t.schema } },
      system: t.system,
      messages: [{ role: "user", content: t.prompt(input) }],
    });

    if (response.stop_reason === "refusal") {
      return res.status(422).json({ error: "Claude declined this request. Try rewording it." });
    }
    if (response.stop_reason === "max_tokens") {
      return res.status(502).json({ error: "The answer was cut off. Try with shorter input." });
    }
    const text = response.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("");
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return res.status(502).json({ error: "Claude's answer could not be read. Try again." });
    }
    return res.status(200).json({ data });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      return res.status(500).json({ error: "The Anthropic API key was rejected. Check ANTHROPIC_API_KEY in Vercel." });
    }
    if (error instanceof Anthropic.PermissionDeniedError) {
      return res.status(500).json({ error: "Your Anthropic account cannot use this model. Check billing in the Anthropic Console." });
    }
    if (error instanceof Anthropic.RateLimitError) {
      return res.status(429).json({ error: "Too many requests right now. Wait a minute and try again." });
    }
    if (error instanceof Anthropic.BadRequestError) {
      console.error("Anthropic bad request:", error.message);
      return res.status(400).json({ error: "The AI request was rejected: " + error.message });
    }
    if (error instanceof Anthropic.APIError) {
      console.error("Anthropic API error:", error.status, error.message);
      return res.status(502).json({ error: "The AI service had a problem. Try again in a moment." });
    }
    console.error(error);
    return res.status(500).json({ error: "Something went wrong on the server." });
  }
}
