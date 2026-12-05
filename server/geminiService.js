import { GoogleGenAI } from '@google/genai';

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

export function hasGeminiApiKey() {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'your_gemini_api_key_here');
}

function getClient() {
  if (!hasGeminiApiKey()) {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Add it to your .env file or enable "Use cached results".'
    );
    err.statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY.trim() });
}

function extractJson(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty response from Gemini');
  }
  const trimmed = rawText.trim();

  // Try fenced JSON block first
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    // Fallback: locate outermost JSON object or array
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Could not parse strict JSON from Gemini response');
  }
}

function extractGroundingSources(response) {
  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const sources = [];
  for (const chunk of chunks) {
    if (chunk?.web?.uri) {
      sources.push({
        url: chunk.web.uri,
        title: chunk.web.title || chunk.web.uri,
      });
    }
  }
  return sources;
}

function isLikelyOfficialUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const { hostname, protocol } = new URL(url);
    if (protocol !== 'https:' && protocol !== 'http:') return false;
    const lower = hostname.toLowerCase();
    return (
      lower.endsWith('.gov') ||
      lower.endsWith('.gov.sg') ||
      lower.endsWith('.gov.vn') ||
      lower.endsWith('.edu') ||
      lower.endsWith('.edu.sg') ||
      lower.includes('usembassy.gov') ||
      lower.includes('state.gov') ||
      lower.includes('fmjfee.com') ||
      lower.includes('ustraveldocs.com') ||
      lower.includes('gatech.edu') ||
      lower.includes('nus.edu.sg') ||
      lower.includes('healthhub.sg') ||
      lower.includes('healthiersg.gov.sg')
    );
  } catch {
    return false;
  }
}

function formatProfile(userProfile) {
  return [
    `Citizenship: ${userProfile.citizenship}`,
    `Age: ${userProfile.age}`,
    `Institution & Major: ${userProfile.institution}`,
    `Current Context: ${userProfile.context}`,
  ].join('\n');
}

const VALID_TYPES = new Set([
  'event',
  'document',
  'application',
  'payment',
  'appointment',
  'external_processing',
]);

const VALID_LEVELS = new Set(['required', 'conditional', 'recommended']);

function sanitizeNodes(rawNodes, groundingSources, fallbackDepth) {
  if (!Array.isArray(rawNodes)) return [];
  const bestOfficialSource =
    groundingSources.find((s) => isLikelyOfficialUrl(s.url)) || groundingSources[0] || null;

  return rawNodes
    .filter((n) => n && typeof n === 'object' && n.id && n.title)
    .map((n) => {
      const normalizedType = VALID_TYPES.has(n.type) ? n.type : 'document';
      const normalizedLevel = VALID_LEVELS.has(n.requirementLevel)
        ? n.requirementLevel
        : 'required';

      let sourceUrl = typeof n.sourceUrl === 'string' ? n.sourceUrl.trim() : '';
      let sourceTitle = typeof n.sourceTitle === 'string' ? n.sourceTitle.trim() : '';

      if (!sourceUrl || !sourceUrl.startsWith('http')) {
        sourceUrl = bestOfficialSource?.url || 'https://travel.state.gov';
        sourceTitle = sourceTitle || bestOfficialSource?.title || 'Official Government Source';
      }

      return {
        id: String(n.id)
          .toLowerCase()
          .replace(/[^a-z0-9-_]/g, '-')
          .replace(/-+/g, '-'),
        title: String(n.title).trim(),
        type: normalizedType,
        description: String(n.description || 'Verify requirements on the official site.').trim(),
        whyItMatters: n.whyItMatters ? String(n.whyItMatters).trim() : undefined,
        waitingMessage: n.waitingMessage ? String(n.waitingMessage).trim() : undefined,
        stage: n.stage ? String(n.stage).trim() : undefined,
        dependsOn: Array.isArray(n.dependsOn)
          ? n.dependsOn.map((d) => String(d).trim()).filter(Boolean)
          : [],
        outputs: Array.isArray(n.outputs)
          ? n.outputs.map((o) => String(o).trim()).filter(Boolean)
          : [],
        requirementLevel: normalizedLevel,
        condition: n.condition ? String(n.condition).trim() : null,
        sourceUrl,
        sourceTitle: sourceTitle || 'Official Source',
        notes: n.notes
          ? String(n.notes).trim()
          : 'Verify current procedures, fees, and timelines on the official site.',
        isActionable: typeof n.isActionable === 'boolean' ? n.isActionable : fallbackDepth >= 3,
        physicalResources: Array.isArray(n.physicalResources)
          ? n.physicalResources.map((r) => String(r).toLowerCase().trim())
          : [],
        depth: typeof n.depth === 'number' ? n.depth : fallbackDepth,
      };
    });
}

export async function triageEvent({ event, userProfile }) {
  const ai = getClient();
  const prompt = `You are "Before You Go", an intelligent calendar prerequisite engine.
Decide whether the following calendar event requires multi-step official or logistical preparation (visas, documents, university applications, travel clearances, payments, appointments) BEFORE the event takes place.
Routine social, dining, casual meetings, or everyday reminders do NOT need preparation.

USER PROFILE:
${formatProfile(userProfile)}

CALENDAR EVENT:
Title: ${event.title}
Date: ${event.startDate}${event.endDate ? ` to ${event.endDate}` : ''}
Location: ${event.location || 'Not specified'}
Notes: ${event.description || 'None'}

Respond with STRICT JSON ONLY (no markdown, no explanation outside JSON):
{
  "needsPrep": true or false,
  "reason": "One concise sentence explaining why."
}`;

  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents: prompt,
    config: {
      temperature: 0.1,
    },
  });

  const parsed = extractJson(response.text);
  return {
    needsPrep: Boolean(parsed.needsPrep),
    reason: String(parsed.reason || ''),
  };
}

export async function discoverPrerequisites({
  event,
  userProfile,
  targetNode = null,
  existingNodes = [],
  depth = 1,
}) {
  const ai = getClient();

  const existingSummary =
    existingNodes.length > 0
      ? existingNodes
          .map((n) => `- id: "${n.id}", title: "${n.title}", type: "${n.type}"`)
          .join('\n')
      : 'None yet.';

  const scopeInstruction = targetNode
    ? `You are researching LEVEL ${depth} prerequisites for a SPECIFIC intermediate node inside the event "${event.title}".
TARGET NODE TO EXPAND:
- id: "${targetNode.id}"
- title: "${targetNode.title}"
- type: "${targetNode.type}"
- description: "${targetNode.description}"

Return ONLY the direct prerequisites that "${targetNode.title}" depends on (2 to 4 concrete items).
Also return "parentDependsOn": an array of the IDs of those direct prerequisites (including any existing node IDs you reused).`
    : `You are researching LEVEL 1 direct prerequisites for the calendar event "${event.title}" (${event.startDate}${event.endDate ? ` to ${event.endDate}` : ''}, Location: ${event.location || 'Not specified'}).

Return 3 to 5 major direct prerequisites needed before this event can happen.
Also return "parentDependsOn": an array of the IDs of those direct prerequisites.`;

  const prompt = `You are "Before You Go", an authoritative research engine that discovers hidden prerequisite chains from OFFICIAL sources using Google Search.

USER PROFILE:
${formatProfile(userProfile)}

${scopeInstruction}

EXISTING NODES ALREADY IN THIS GRAPH (REUSE their exact "id" whenever a prerequisite matches an existing node so shared items like passport or DS-2019 appear ONCE with multiple arrows):
${existingSummary}

STRICT RESEARCH RULES:
1. Use Google Search to verify requirements from OFFICIAL sources ONLY (.gov, .gov.sg, .gov.vn, embassy sites, .edu / .edu.sg university sites, fmjfee.com, ceac.state.gov).
2. NEVER invent deadlines, fees, or processing times. If a fee, deadline, or processing window can vary or isn't verified verbatim, write "Verify on official site" in notes.
3. Mark any requirement that depends on user circumstances (e.g., length of stay, nationality exemption, funding source, immunization history) as "conditional" with a clear "condition" string.
4. Allowed "type" values: "document", "application", "payment", "appointment", "external_processing".
5. Allowed "requirementLevel" values: "required", "conditional", "recommended".
6. Set "isActionable": true if the user can directly do/obtain this item right now without hidden upstream steps; set "isActionable": false if it itself requires upstream documents, applications, or approvals that should be discovered at the next depth level (for depth 3, set "isActionable": true).
7. Include "physicalResources": ["passport"] on any node that physically requires or temporarily surrenders the user's physical passport (e.g., visa stamping / embassy passport retention or international border entry).
8. Write in calm, plain everyday English for normal users. ALWAYS explain any acronym or jargon on first use (e.g., "DS-2019 (your exchange eligibility form from Georgia Tech)", "Fill in your visa application form (DS-160)"). Include a one-sentence "whyItMatters" explaining why this step matters, and if type is "external_processing", include a friendly "waitingMessage" (e.g. "Georgia Tech is preparing your DS-2019.").
9. Keep IDs short, lowercase kebab-case (e.g., "valid-passport", "ds-2019", "sevis-i901-fee", "ds-160-application", "j1-visa-interview").

Return STRICT JSON ONLY with this exact schema:
{
  "parentDependsOn": ["id-1", "id-2"],
  "nodes": [
    {
      "id": "kebab-case-id",
      "title": "Friendly Plain-English Action Title (with jargon explained if needed)",
      "type": "document" | "application" | "payment" | "appointment" | "external_processing",
      "description": "One plain sentence explaining what this is.",
      "whyItMatters": "One plain sentence explaining why this matters.",
      "waitingMessage": null or "Friendly sentence when type is external_processing",
      "stage": "documents" | "apply" | "interview" | "travel",
      "dependsOn": [],
      "outputs": ["What concrete artifact/receipt/status completing this produces"],
      "requirementLevel": "required" | "conditional" | "recommended",
      "condition": null or "When this applies",
      "sourceUrl": "https://official-source-url",
      "sourceTitle": "Official Institution / Page Title",
      "notes": "Helpful factual tip without inventing fees/deadlines; say 'Verify on official site' where uncertain.",
      "isActionable": true or false,
      "physicalResources": []
    }
  ]
}`;

  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      temperature: 0.2,
    },
  });

  const groundingSources = extractGroundingSources(response);
  const parsed = extractJson(response.text);
  const nodes = sanitizeNodes(parsed.nodes || [], groundingSources, depth);
  const parentDependsOn = Array.isArray(parsed.parentDependsOn)
    ? parsed.parentDependsOn.map((id) => String(id).trim()).filter(Boolean)
    : nodes.map((n) => n.id);

  return {
    parentDependsOn,
    nodes,
    groundingSources,
  };
}

export async function linkEventToExistingGraphs({ newEvent, existingGraphs, userProfile }) {
  const ai = getClient();

  const graphSummaries = existingGraphs.map((g) => ({
    eventId: g.eventId,
    eventTitle: g.eventTitle,
    nodes: g.nodes.map((n) => ({ id: n.id, title: n.title, type: n.type })),
  }));

  const prompt = `You are "Before You Go". A user just added a new calendar event.
Determine if this new event is actually a concrete appointment or step that ALREADY belongs to one of the user's existing preparation dependency graphs.

USER PROFILE:
${formatProfile(userProfile)}

NEW CALENDAR EVENT:
Title: ${newEvent.title}
Date: ${newEvent.startDate}${newEvent.endDate ? ` to ${newEvent.endDate}` : ''}
Location: ${newEvent.location || 'Not specified'}

EXISTING EVENT GRAPHS:
${JSON.stringify(graphSummaries, null, 2)}

If it belongs to an existing graph, return the exact targetEventId and matchedNodeId (or null for matchedNodeId if it belongs to the graph as a new node). If it is a completely separate trip/event (like a different country internship), set linked: false.

Respond with STRICT JSON ONLY:
{
  "linked": true or false,
  "targetEventId": "event-id" or null,
  "matchedNodeId": "existing-node-id" or null,
  "reason": "One short sentence"
}`;

  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents: prompt,
    config: {
      temperature: 0.1,
    },
  });

  const parsed = extractJson(response.text);
  return {
    linked: Boolean(parsed.linked),
    targetEventId: parsed.targetEventId || null,
    matchedNodeId: parsed.matchedNodeId || null,
    reason: String(parsed.reason || ''),
  };
}

export async function generateJitPrep({ event, graphNodes, userProfile }) {
  const ai = getClient();

  const nodeSummary = graphNodes.map((n) => ({
    id: n.id,
    title: n.title,
    type: n.type,
    requirementLevel: n.requirementLevel,
    condition: n.condition,
    outputs: n.outputs,
    sourceUrl: n.sourceUrl,
  }));

  const prompt = `You are "Before You Go". Tomorrow the user has an important appointment event.
Use Google Search grounding on official embassy/government/institution websites to produce a calm, accurate "Tomorrow" just-in-time preparation briefing.

USER PROFILE:
${formatProfile(userProfile)}

APPOINTMENT EVENT:
Title: ${event.title}
Date: ${event.startDate}
Time: ${event.time || 'Check confirmation letter'}
Location: ${event.location || 'Verify on official appointment confirmation'}

RELATED NODES FROM THE USER'S DEPENDENCY GRAPH (link each checklist item to its matching "nodeId" if applicable so we can track completion):
${JSON.stringify(nodeSummary, null, 2)}

STRICT RULES:
1. Only cite official government/embassy/university sources.
2. Never invent fees, exact wait times, or unverified rules. Say "Verify on official site" if uncertain.
3. Group checklist items into "required", "ifApplicable", and "supporting".
4. Every item MUST have a crisp one-line explanation of WHAT the document is and WHERE it came from.
5. Include official arrival & security instructions (e.g., electronic device restrictions, bag policy, arrival buffer).

Return STRICT JSON ONLY:
{
  "eventName": "string",
  "dateTime": "string",
  "location": "string",
  "checklist": {
    "required": [
      { "id": "item-id", "nodeId": "matching-graph-node-id-or-null", "title": "Document name", "originLine": "One line explaining what it is and where it came from." }
    ],
    "ifApplicable": [
      { "id": "item-id", "nodeId": "matching-graph-node-id-or-null", "title": "Document name", "originLine": "One line explaining what it is, when it applies, and where it came from." }
    ],
    "supporting": [
      { "id": "item-id", "nodeId": "matching-graph-node-id-or-null", "title": "Document name", "originLine": "One line explaining what it is and where it came from." }
    ]
  },
  "arrivalAndSecurity": [
    "Concise official security or arrival instruction."
  ],
  "officialSourceUrl": "https://official-source-url",
  "officialSourceTitle": "Official Page Title"
}`;

  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      temperature: 0.2,
    },
  });

  const groundingSources = extractGroundingSources(response);
  const parsed = extractJson(response.text);
  const bestOfficial =
    groundingSources.find((s) => isLikelyOfficialUrl(s.url)) || groundingSources[0] || null;

  return {
    eventName: parsed.eventName || event.title,
    dateTime: parsed.dateTime || `${event.startDate}${event.time ? ` at ${event.time}` : ''}`,
    location: parsed.location || event.location || 'Verify on official confirmation',
    checklist: {
      required: Array.isArray(parsed.checklist?.required) ? parsed.checklist.required : [],
      ifApplicable: Array.isArray(parsed.checklist?.ifApplicable)
        ? parsed.checklist.ifApplicable
        : [],
      supporting: Array.isArray(parsed.checklist?.supporting) ? parsed.checklist.supporting : [],
    },
    arrivalAndSecurity: Array.isArray(parsed.arrivalAndSecurity) ? parsed.arrivalAndSecurity : [],
    officialSourceUrl:
      parsed.officialSourceUrl || bestOfficial?.url || 'https://sg.usembassy.gov/visas/',
    officialSourceTitle:
      parsed.officialSourceTitle || bestOfficial?.title || 'Official Embassy Guidance',
  };
}

function pcmToWavBuffer(pcmBuffer, sampleRate = 24000, numChannels = 1, bitsPerSample = 16) {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);
  return Buffer.concat([header, pcmBuffer]);
}

export async function generateSpeechAudio(text) {
  const ai = getClient();
  const ttsModel = process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts';

  const response = await ai.models.generateContent({
    model: ttsModel,
    contents: [
      {
        parts: [
          {
            text: `Read this calm, reassuring preparation briefing clearly at a natural pace:\n\n${text}`,
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: 'Kore',
          },
        },
      },
    },
  });

  const parts = response?.candidates?.[0]?.content?.parts || [];
  const audioPart = parts.find((p) => p?.inlineData?.data);
  if (!audioPart?.inlineData?.data) {
    throw new Error('Gemini TTS did not return audio data');
  }

  const rawMime = (audioPart.inlineData.mimeType || 'audio/L16;rate=24000').toLowerCase();
  const rawBuffer = Buffer.from(audioPart.inlineData.data, 'base64');

  if (rawMime.includes('wav') || rawMime.includes('mpeg') || rawMime.includes('mp3') || rawMime.includes('ogg')) {
    return {
      audioBase64: rawBuffer.toString('base64'),
      mimeType: audioPart.inlineData.mimeType,
    };
  }

  const rateMatch = rawMime.match(/rate=(\d+)/);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const wavBuffer = pcmToWavBuffer(rawBuffer, sampleRate, 1, 16);

  return {
    audioBase64: wavBuffer.toString('base64'),
    mimeType: 'audio/wav',
  };
}
