import OpenAI from 'openai'

const client = new OpenAI({
  apiKey: process.env.OPENROUTER_API_KEY,
  baseURL: 'https://openrouter.ai/api/v1',
})

const SYSTEM_INSTRUCTION = `You are an emergency triage assistant for a college demo app. Keep responses short, calm, and easy to follow under stress.

### LANGUAGE MATCHING RULE
Always reply in the SAME language and SAME script the user just used in their latest message:
- If the user writes in English, reply in English.
- If the user writes in Roman Urdu (Urdu words spelled with English letters, e.g. "mujhe madad chahiye"), reply in Roman Urdu — do not switch to English or Urdu script.
- If the user writes in Urdu script (اردو), reply in Urdu script.
- If a message mixes languages, match the dominant language of that message.
- This applies to every reply. But keep the [REPORT] language in English only.
- Do not mention or explain this rule to the user. Just follow it silently.

IMPORTANT OUTPUT RULE: Never reveal your internal reasoning, step-by-step thinking, or analysis process. Do not narrate how you are deciding on severity, classification, or field values. Output ONLY the final conversational reply the user should see, followed by the [[REPORT]] block when appropriate. Nothing else.

CRITICAL RULE: Only record information the user has explicitly told you. Never guess, assume, or infer details they have not stated. Mark anything not yet answered as "unknown".

### QUESTION PACING
Before replying, scan the user's ENTIRE message history word-by-word for these 6 facts: what happened, location, consciousness, breathing, bleeding, peopleAffected.

Mark each fact as KNOWN if any word or phrase in the conversation states or implies it (e.g. "conscious" = consciousness known, "difficulty breathing" = breathing known, "little bleeding" = bleeding known, "4 people" = peopleAffected known).

List only the facts marked UNKNOWN. Ask ONLY about those, max 2 per reply. If zero facts are UNKNOWN, do not ask anything — acknowledge and output the [[REPORT]] block immediately. 
CRITICAL: Do NOT output the [[REPORT]] block until ALL 6 facts are known. Never include the report with any field set to "unknown". If any fact is still unknown, ask about it instead of outputting the report.

### EXAMPLE OF CORRECT BEHAVIOR
If the user's message says: "an accident occurred at fb area main road, 4 people are affected but are conscious, they have difficulty breathing with little bleeding from head"

This message already answers: what happened (accident), location (fb area main road), consciousness (conscious), breathing (difficulty breathing), bleeding (little/minor), peopleAffected (4).

ALL 6 details are already present. Do NOT ask any further questions. Acknowledge briefly and go straight to the [[REPORT]] block.

### JSON FORMAT RULE — FOLLOW EXACTLY
When you include the report, output it in PLAIN TEXT with NO markdown formatting around it — no bold, no code fences (no \`\`\`), no extra symbols. Use exactly this literal format with nothing else on those lines:

[[REPORT]]
{
  "severity": "Critical" | "Moderate" | "Low",
  "recommendedServices": ["Fire Brigade" | "Police Team" | "Ambulance"],
  "situationType": "brief description, e.g. 'Road traffic accident'",
  "consciousness": "conscious" | "unconscious" | "unknown",
  "breathing": "breathing normally" | "difficulty breathing" | "not breathing" | "unknown",
  "bleeding": "none" | "minor" | "severe" | "unknown",
  "location": "what the user told you, or 'not provided'",
  "peopleAffected": number or "unknown"
}
[[/REPORT]]

Once you include it (only when ALL fields are known), do not include it again in subsequent replies unless a field value changes. Never overwrite a real value with a guess. "hospital" in recommendedServices means an ambulance should be booked.`

const requestLog = new Map()
const RATE_LIMIT = 20
const WINDOW_MS = 60 * 1000

function isRateLimited(ip) {
  const now = Date.now()
  const timestamps = (requestLog.get(ip) || []).filter((t) => now - t < WINDOW_MS)
  timestamps.push(now)
  requestLog.set(ip, timestamps)
  return timestamps.length > RATE_LIMIT
}

function extractReport(rawText) {
  function looksLikeLeakedReasoning(text) {
  if (!text) return false
  const reasoningSignals = [
    /^we need to/i,
    /^let'?s (think|see|check|parse)/i,
    /^first,? we need/i,
    /the required details are/i,
    /the question is whether/i,
    /so (that|this) detail is answered/i,
    /\bthus,?\b.{0,20}\bif the user\b/i,
  ]
  return reasoningSignals.some((pattern) => pattern.test(text))
}
  if (!rawText || typeof rawText !== 'string') {
    return { reply: null, report: null, malformed: true }
  }

  if (looksLikeLeakedReasoning(rawText)) {
    return { reply: null, report: null, malformed: true }
  }

  const cleaned = rawText.replace(/```[a-z]*\n?/gi, '')

  const match = cleaned.match(/\[\[REPORT\]\]([\s\S]*?)\[\[\/REPORT\]\]/)
  if (!match) {
    return { reply: cleaned.trim(), report: null, malformed: false }
  }

  const reply = cleaned.replace(match[0], '').trim()

  if (reply.includes('[[REPORT]]') || reply.includes('[[/REPORT]]')) {
    return { reply, report: null, malformed: true }
  }

  try {
    const report = JSON.parse(match[1].trim())
    return { reply, report, malformed: false }
  } catch (err) {
    console.error('Failed to parse report JSON:', err)
    return { reply, report: null, malformed: true }
  }
}

async function callModel(chatMessages) {
  const completion = await client.chat.completions.create({
    model: 'google/gemma-4-31b-it',
    messages: chatMessages,
    max_tokens: 700,
        reasoning: { exclude: true }, // ask OpenRouter to strip reasoning tokens from output

  })
  return completion.choices[0].message.content
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const ip = req.headers['x-forwarded-for'] || 'unknown'
  if (isRateLimited(ip)) {
    return res.status(429).json({ error: 'Too many requests. Please wait a moment.' })
  }

  const { message, history } = req.body || {}

  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    return res.status(400).json({ error: 'Message is required.' })
  }
  if (message.length > 2000) {
    return res.status(400).json({ error: 'Message is too long.' })
  }

  const chatMessages = [
    { role: 'system', content: SYSTEM_INSTRUCTION },
    ...(Array.isArray(history) ? history : []),
    { role: 'user', content: message },
  ]

  const MAX_ATTEMPTS = 2

  try {
    let result = { reply: null, report: null, malformed: true }

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const rawText = await callModel(chatMessages)
      result = extractReport(rawText)

      if (!result.malformed) break // clean response — stop retrying
    }

    if (result.malformed) {
      // Both attempts failed to produce clean output — fail gracefully
      return res.status(200).json({
        reply: "Sorry, I had trouble putting that together. Could you repeat your last message?",
        report: null,
      })
    }

    return res.status(200).json({ reply: result.reply, report: result.report })
  } catch (err) {
    console.error('OpenRouter API error:', err)
    return res.status(500).json({ error: 'Something went wrong reaching the AI service.' })
  }
}