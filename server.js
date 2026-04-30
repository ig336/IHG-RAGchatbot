const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { URL } = require("node:url");

const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT || 3000);
const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = path.join(ROOT, "data");
const POLICIES_PATH = path.join(DATA_DIR, "policies.json");
const LOGS_PATH = path.join(DATA_DIR, "query-log.json");
const SESSIONS_PATH = path.join(DATA_DIR, "sessions.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

const disclaimer =
  "This guidance is for reference only. For PIPs, construction decisions, or disputes, consult your IHG relationship manager.";

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    return fallback;
  }
}

function writeJson(filePath, payload) {
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2));
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(payload));
}

function sendText(response, statusCode, text) {
  response.writeHead(statusCode, {
    "Content-Type": "text/plain; charset=utf-8"
  });
  response.end(text);
}

function parseBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Payload too large"));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(new Error("Invalid JSON payload"));
      }
    });
    request.on("error", reject);
  });
}

function serveStatic(requestPath, response) {
  const safePath = requestPath === "/" ? "/index.html" : requestPath;
  const resolvedPath = path.join(PUBLIC_DIR, path.normalize(safePath));
  if (!resolvedPath.startsWith(PUBLIC_DIR)) {
    sendText(response, 403, "Forbidden");
    return;
  }

  fs.readFile(resolvedPath, (error, buffer) => {
    if (error) {
      sendText(response, 404, "Not found");
      return;
    }

    response.writeHead(200, {
      "Content-Type": MIME_TYPES[path.extname(resolvedPath)] || "application/octet-stream"
    });
    response.end(buffer);
  });
}

function tokenize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2);
}

function countTerms(tokens) {
  return tokens.reduce((accumulator, token) => {
    accumulator[token] = (accumulator[token] || 0) + 1;
    return accumulator;
  }, {});
}

function sentenceSplit(content) {
  return String(content || "")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function chunkDocument(document) {
  const sentences = sentenceSplit(document.content);
  const chunks = [];
  let current = [];
  let currentWordCount = 0;
  const chunkSize = 36;

  sentences.forEach((sentence) => {
    const words = sentence.split(/\s+/).filter(Boolean);
    if (currentWordCount + words.length > chunkSize && current.length) {
      chunks.push(current.join(" "));
      current = [];
      currentWordCount = 0;
    }
    current.push(sentence);
    currentWordCount += words.length;
  });

  if (current.length) {
    chunks.push(current.join(" "));
  }

  return chunks.map((content, index) => ({
    id: `${document.id}-chunk-${index + 1}`,
    sourceDocumentId: document.id,
    title: document.title,
    brand: document.brand,
    region: document.region,
    docType: document.docType,
    section: document.section,
    version: document.version,
    lastUpdated: document.lastUpdated,
    keywords: document.keywords,
    chunkIndex: index + 1,
    content
  }));
}

function buildRagIndex(documents) {
  const chunks = documents.flatMap(chunkDocument);
  const documentFrequency = {};

  chunks.forEach((chunk) => {
    const uniqueTokens = new Set(
      tokenize(`${chunk.title} ${chunk.section} ${chunk.content} ${chunk.keywords.join(" ")}`)
    );
    uniqueTokens.forEach((token) => {
      documentFrequency[token] = (documentFrequency[token] || 0) + 1;
    });
  });

  const totalChunks = Math.max(chunks.length, 1);
  const idf = {};
  Object.keys(documentFrequency).forEach((token) => {
    idf[token] = Math.log(1 + totalChunks / (1 + documentFrequency[token]));
  });

  const chunkVectors = chunks.map((chunk) => {
    const tokens = tokenize(`${chunk.title} ${chunk.section} ${chunk.content} ${chunk.keywords.join(" ")}`);
    const tf = countTerms(tokens);
    const vector = {};
    let norm = 0;

    Object.keys(tf).forEach((token) => {
      vector[token] = tf[token] * (idf[token] || 0);
      norm += vector[token] * vector[token];
    });

    return {
      ...chunk,
      vector,
      norm: Math.sqrt(norm)
    };
  });

  return { chunks: chunkVectors, idf };
}

function vectorizeQuery(question, idf) {
  const tokens = tokenize(question);
  const tf = countTerms(tokens);
  const vector = {};
  let norm = 0;

  Object.keys(tf).forEach((token) => {
    if (!idf[token]) {
      return;
    }
    vector[token] = tf[token] * idf[token];
    norm += vector[token] * vector[token];
  });

  return {
    tokens,
    vector,
    norm: Math.sqrt(norm)
  };
}

function cosineSimilarity(left, right) {
  if (!left.norm || !right.norm) {
    return 0;
  }

  let dotProduct = 0;
  Object.keys(left.vector).forEach((token) => {
    if (right.vector[token]) {
      dotProduct += left.vector[token] * right.vector[token];
    }
  });

  return dotProduct / (left.norm * right.norm);
}

function loadPolicies() {
  return readJson(POLICIES_PATH, { documents: [] });
}

function loadSessions() {
  return readJson(SESSIONS_PATH, { sessions: [] });
}

function writeSessions(payload) {
  writeJson(SESSIONS_PATH, payload);
}

let ragIndex = buildRagIndex(loadPolicies().documents);

function rebuildRagIndex() {
  ragIndex = buildRagIndex(loadPolicies().documents);
}

function extractSignals(question) {
  const lower = question.toLowerCase();
  const escalationTriggers = [];

  if (/\bpip\b|property improvement plan/.test(lower)) {
    escalationTriggers.push("PIP");
  }
  if (/construction|renovation|contractor|permit|drawings/.test(lower)) {
    escalationTriggers.push("construction");
  }
  if (/dispute|appeal|legal|lawyer|termination/.test(lower)) {
    escalationTriggers.push("dispute");
  }

  const topics = [];
  if (/breakfast|food|beverage|f&b/.test(lower)) {
    topics.push("Breakfast Bar");
  }
  if (/signage|sign|logo|wayfinding/.test(lower)) {
    topics.push("Signage");
  }
  if (/fire|door|corridor|safety|inspection/.test(lower)) {
    topics.push("Safety");
  }
  if (/lobby|arrival|front desk/.test(lower)) {
    topics.push("Lobby");
  }
  if (!topics.length) {
    topics.push("General");
  }

  return { escalationTriggers, topics };
}

function detectAndRedactPII(text) {
  const patterns = [
    {
      type: "email",
      regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
      replacement: "[REDACTED_EMAIL]"
    },
    {
      type: "phone",
      regex: /(?:\+?1[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?){2}\d{4}\b/g,
      replacement: "[REDACTED_PHONE]"
    },
    {
      type: "ssn",
      regex: /\b\d{3}-\d{2}-\d{4}\b/g,
      replacement: "[REDACTED_SSN]"
    },
    {
      type: "card",
      regex: /\b(?:\d[ -]*?){13,19}\b/g,
      replacement: "[REDACTED_CARD]"
    }
  ];

  let redacted = String(text || "");
  const detected = [];

  patterns.forEach((pattern) => {
    if (pattern.regex.test(redacted)) {
      detected.push(pattern.type);
      redacted = redacted.replace(pattern.regex, pattern.replacement);
    }
  });

  return {
    redacted,
    detected,
    changed: redacted !== text
  };
}

function retrieveChunks(question, brand, region, limit = 3) {
  const query = vectorizeQuery(question, ragIndex.idf);
  const candidates = ragIndex.chunks
    .filter((chunk) => chunk.brand === brand && chunk.region === region)
    .map((chunk) => ({
      ...chunk,
      score: cosineSimilarity(query, chunk),
      lexicalOverlap: tokenize(question).filter((token) =>
        tokenize(`${chunk.section} ${chunk.content} ${chunk.keywords.join(" ")}`).includes(token)
      ).length
    }))
    .filter((chunk) => chunk.score > 0 || chunk.lexicalOverlap > 0)
    .sort((left, right) => {
      if (right.score === left.score) {
        return right.lexicalOverlap - left.lexicalOverlap;
      }
      return right.score - left.score;
    });

  const topScore = candidates[0]?.score || 0;
  const scoreFloor = topScore >= 0.25 ? Math.max(0.22, topScore * 0.55) : 0;
  const matches = candidates
    .filter((chunk) => {
      if (topScore >= 0.25) {
        return chunk.score >= scoreFloor;
      }
      return chunk.score > 0 || chunk.lexicalOverlap >= 2;
    })
    .slice(0, limit);

  return {
    queryTokens: query.tokens,
    candidatesConsidered: candidates.length,
    matches
  };
}

function confidenceFromMatches(matches) {
  const topScore = matches[0]?.score || 0;
  if (topScore >= 0.35) {
    return "high";
  }
  if (topScore >= 0.18) {
    return "medium";
  }
  return "low";
}

function buildGroundingPrompt(question, matches) {
  const context = matches
    .map((match, index) => {
      return [
        `[Chunk ${index + 1}]`,
        `Document: ${match.title}`,
        `Section: ${match.section}`,
        `Version: ${match.version}`,
        `Content: ${match.content}`
      ].join("\n");
    })
    .join("\n\n");

  return [
    "System:",
    "Answer only from the retrieved IHG policy chunks below.",
    "If the retrieved evidence is weak, say so and escalate.",
    "Do not use outside knowledge or invent requirements.",
    "",
    "User question:",
    question,
    "",
    "Retrieved context:",
    context || "[No retrieved chunks]"
  ].join("\n");
}

function orderMatchesForAnswer(matches) {
  if (!matches.length) {
    return [];
  }

  const primarySourceId = matches[0].sourceDocumentId;
  const primary = matches
    .filter((match) => match.sourceDocumentId === primarySourceId)
    .sort((left, right) => left.chunkIndex - right.chunkIndex);
  const secondary = matches
    .filter((match) => match.sourceDocumentId !== primarySourceId)
    .sort((left, right) => right.score - left.score);

  return [...primary, ...secondary];
}

function uniqueEvidenceLines(matches) {
  return Array.from(new Set(orderMatchesForAnswer(matches).map((match) => match.content.trim()).filter(Boolean)));
}

function generateGroundedAnswer(question, matches, confidence, escalationTriggers) {
  if (!matches.length) {
    return [
      "I could not retrieve a sufficiently relevant policy chunk for that question from the current Holiday Inn Express US corpus.",
      "Please restate the question with the exact policy area, or escalate to IHG field support."
    ].join("\n\n");
  }

  if (escalationTriggers.length) {
    return [
      `This query should be escalated to IHG field support because it involves ${escalationTriggers.join(", ")} decisions.`,
      "I am returning the closest retrieved policy chunk below so the team can prepare for that escalation, but this should not be treated as final approval."
    ].join("\n\n");
  }

  if (confidence === "low") {
    return [
      "I retrieved partial policy context, but confidence is too low to provide a reliable compliance answer.",
      "Please ask a narrower question or escalate to IHG field support."
    ].join("\n\n");
  }

  return uniqueEvidenceLines(matches).join("\n\n");
}

function summarizeCitations(matches) {
  return matches.map((match) => ({
    id: match.id,
    sourceDocumentId: match.sourceDocumentId,
    title: match.title,
    section: match.section,
    version: match.version,
    excerpt: match.content,
    lastUpdated: match.lastUpdated,
    score: Number(match.score.toFixed(3))
  }));
}

function appendLog(entry) {
  const logs = readJson(LOGS_PATH, { entries: [] });
  logs.entries.unshift(entry);
  logs.entries = logs.entries.slice(0, 250);
  writeJson(LOGS_PATH, logs);
}

function normalizeQuestionForGrouping(question) {
  return String(question || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function uniqueValues(values) {
  return Array.from(new Set(values.filter(Boolean)));
}

function overlapCount(left, right) {
  const rightSet = new Set(right);
  return left.filter((value) => rightSet.has(value)).length;
}

function tokenizeForGrouping(question) {
  return uniqueValues(tokenize(normalizeQuestionForGrouping(question)));
}

function tokenOverlapRatio(leftTokens, rightTokens) {
  const left = uniqueValues(leftTokens);
  const right = uniqueValues(rightTokens);
  const denominator = Math.max(left.length, right.length, 1);
  return overlapCount(left, right) / denominator;
}

function createLogSignature(entry) {
  const normalizedQuestion = normalizeQuestionForGrouping(entry.originalQuestionRedacted);
  return {
    normalizedQuestion,
    tokens: tokenizeForGrouping(entry.originalQuestionRedacted),
    topics: uniqueValues(entry.topics || []),
    citationIds: uniqueValues(entry.citationIds || [])
  };
}

function createSignalCluster(entry) {
  const signature = createLogSignature(entry);
  return {
    signature,
    entries: [entry]
  };
}

function shouldMergeEntryIntoCluster(cluster, entry) {
  const entrySignature = createLogSignature(entry);

  if (cluster.signature.normalizedQuestion === entrySignature.normalizedQuestion) {
    return true;
  }

  const topicOverlap = overlapCount(cluster.signature.topics, entrySignature.topics);
  const citationOverlap = overlapCount(cluster.signature.citationIds, entrySignature.citationIds);
  const tokenOverlap = tokenOverlapRatio(cluster.signature.tokens, entrySignature.tokens);

  return (
    (citationOverlap > 0 && (topicOverlap > 0 || tokenOverlap >= 0.45)) ||
    (topicOverlap > 0 && tokenOverlap >= 0.6) ||
    tokenOverlap >= 0.75
  );
}

function mergeClusterSignature(cluster, entry) {
  const entrySignature = createLogSignature(entry);
  cluster.signature = {
    normalizedQuestion: cluster.signature.normalizedQuestion,
    tokens: uniqueValues([...cluster.signature.tokens, ...entrySignature.tokens]),
    topics: uniqueValues([...cluster.signature.topics, ...entrySignature.topics]),
    citationIds: uniqueValues([...cluster.signature.citationIds, ...entrySignature.citationIds])
  };
}

function sortBreakdown(breakdown) {
  return Object.entries(breakdown)
    .sort((left, right) => {
      if (right[1] === left[1]) {
        return left[0].localeCompare(right[0]);
      }
      return right[1] - left[1];
    })
    .map(([name, count]) => ({ name, count }));
}

function summarizeConfidenceMix(entries) {
  return entries.reduce(
    (accumulator, entry) => {
      accumulator[entry.confidence] = (accumulator[entry.confidence] || 0) + 1;
      return accumulator;
    },
    { high: 0, medium: 0, low: 0 }
  );
}

function selectRepresentativeQuestion(entries) {
  const phrasingMap = new Map();

  entries.forEach((entry) => {
    const question = entry.originalQuestionRedacted;
    const existing = phrasingMap.get(question) || {
      question,
      count: 0,
      latestTimestamp: ""
    };
    existing.count += 1;
    if (!existing.latestTimestamp || existing.latestTimestamp < entry.timestamp) {
      existing.latestTimestamp = entry.timestamp;
    }
    phrasingMap.set(question, existing);
  });

  return Array.from(phrasingMap.values()).sort((left, right) => {
    if (right.count === left.count) {
      return right.latestTimestamp.localeCompare(left.latestTimestamp);
    }
    return right.count - left.count;
  })[0]?.question;
}

function buildSignalSummary(label, repeatCount, topProperty, topRole) {
  if (label === "Escalation Pattern") {
    return `Repeated escalated questions point to a workflow that still needs field support clarity${topProperty ? ` at ${topProperty}` : ""}.`;
  }
  if (label === "Low-Confidence Gap") {
    return `Teams${topRole ? ` in ${topRole} roles` : ""} are revisiting this area without consistently strong retrieval support, suggesting a knowledge gap.`;
  }
  return `Teams${topProperty ? ` at ${topProperty}` : ""} keep asking a question the system already answers confidently, suggesting a training opportunity.`;
}

function deriveInsightLabel(entries, confidenceMix, escalatedCount) {
  if (escalatedCount > 0) {
    return "Escalation Pattern";
  }

  const uncertainCount = confidenceMix.medium + confidenceMix.low;
  if (uncertainCount >= Math.ceil(entries.length / 2)) {
    return "Low-Confidence Gap";
  }

  return "High-Confidence Repeat";
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function computePolicyFrictionSignals(entries) {
  const clusters = [];

  entries.forEach((entry) => {
    const cluster = clusters.find((candidate) => shouldMergeEntryIntoCluster(candidate, entry));
    if (cluster) {
      cluster.entries.push(entry);
      mergeClusterSignature(cluster, entry);
      return;
    }

    clusters.push(createSignalCluster(entry));
  });

  return clusters
    .filter((cluster) => cluster.entries.length > 1)
    .map((cluster) => {
      const orderedEntries = [...cluster.entries].sort((left, right) => left.timestamp.localeCompare(right.timestamp));
      const representativeQuestion = selectRepresentativeQuestion(orderedEntries);
      const confidenceMix = summarizeConfidenceMix(orderedEntries);
      const escalatedCount = orderedEntries.filter((entry) => entry.escalated).length;
      const propertyBreakdown = {};
      const roleBreakdown = {};

      orderedEntries.forEach((entry) => {
        propertyBreakdown[entry.property] = (propertyBreakdown[entry.property] || 0) + 1;
        roleBreakdown[entry.role] = (roleBreakdown[entry.role] || 0) + 1;
      });

      const sortedProperties = sortBreakdown(propertyBreakdown);
      const sortedRoles = sortBreakdown(roleBreakdown);
      const insightLabel = deriveInsightLabel(orderedEntries, confidenceMix, escalatedCount);

      return {
        clusterId: slugify(representativeQuestion),
        representativeQuestion,
        repeatCount: orderedEntries.length,
        firstSeen: orderedEntries[0].timestamp,
        lastSeen: orderedEntries[orderedEntries.length - 1].timestamp,
        topics: uniqueValues(orderedEntries.flatMap((entry) => entry.topics || [])),
        confidenceMix,
        escalatedCount,
        propertyBreakdown: sortedProperties,
        roleBreakdown: sortedRoles,
        insightLabel,
        insightSummary: buildSignalSummary(
          insightLabel,
          orderedEntries.length,
          sortedProperties[0]?.name,
          sortedRoles[0]?.name
        )
      };
    })
    .sort((left, right) => {
      if (right.repeatCount === left.repeatCount) {
        return right.lastSeen.localeCompare(left.lastSeen);
      }
      return right.repeatCount - left.repeatCount;
    })
    .slice(0, 5);
}

function computeAnalytics() {
  const logs = readJson(LOGS_PATH, { entries: [] });
  const corpus = loadPolicies();
  const sessions = loadSessions().sessions;
  const totalQueries = logs.entries.length;
  const escalated = logs.entries.filter((entry) => entry.escalated).length;
  const piiFlags = logs.entries.filter((entry) => entry.piiDetected.length > 0).length;
  const lowConfidence = logs.entries.filter((entry) => entry.confidence === "low").length;
  const byTopic = {};

  logs.entries.forEach((entry) => {
    entry.topics.forEach((topic) => {
      byTopic[topic] = (byTopic[topic] || 0) + 1;
    });
  });

  const lastUpdated = corpus.documents
    .map((document) => new Date(document.lastUpdated).getTime())
    .sort((left, right) => right - left)[0];

  return {
    totalQueries,
    totalSessions: sessions.length,
    escalationRate: totalQueries ? Math.round((escalated / totalQueries) * 100) : 0,
    piiFlagRate: totalQueries ? Math.round((piiFlags / totalQueries) * 100) : 0,
    lowConfidenceRate: totalQueries ? Math.round((lowConfidence / totalQueries) * 100) : 0,
    corpusDocuments: corpus.documents.length,
    ragChunks: ragIndex.chunks.length,
    corpusLastUpdated: lastUpdated ? new Date(lastUpdated).toISOString().slice(0, 10) : "n/a",
    topTopics: Object.entries(byTopic)
      .sort((left, right) => right[1] - left[1])
      .slice(0, 5)
      .map(([topic, count]) => ({ topic, count })),
    recentLogs: logs.entries.slice(0, 10),
    policyFrictionSignals: computePolicyFrictionSignals(logs.entries)
  };
}

function buildRagTrace(question, brand, region, retrieval, matches, prompt) {
  return {
    ingestion: {
      sourceDocuments: loadPolicies().documents.length,
      chunksInIndex: ragIndex.chunks.length,
      chunkingStrategy: "Sentence-aware chunking with ~36-word target blocks",
      filters: { brand, region }
    },
    retrieval: {
      normalizedQueryTokens: retrieval.queryTokens,
      candidatesConsidered: retrieval.candidatesConsidered,
      retrievedChunks: matches.map((match) => ({
        id: match.id,
        score: Number(match.score.toFixed(3)),
        title: match.title,
        section: match.section,
        chunkIndex: match.chunkIndex,
        excerpt: match.content
      }))
    },
    generation: {
      mode: "Grounded generation from retrieved chunks only",
      prompt,
      question
    }
  };
}

function summarizeSession(session) {
  return {
    id: session.id,
    title: session.title,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    brand: session.brand,
    region: session.region,
    property: session.property,
    role: session.role,
    messageCount: session.messages.length
  };
}

function buildSessionTitle(question) {
  const normalized = String(question || "").replace(/\s+/g, " ").trim();
  if (!normalized) {
    return "New compliance chat";
  }
  return normalized.length > 48 ? `${normalized.slice(0, 48)}...` : normalized;
}

function ensureSession(payload) {
  const sessionsPayload = loadSessions();
  let session = sessionsPayload.sessions.find((entry) => entry.id === payload.sessionId);

  if (!session) {
    const now = new Date().toISOString();
    session = {
      id: crypto.randomUUID(),
      title: payload.title || "New compliance chat",
      createdAt: now,
      updatedAt: now,
      brand: payload.brand || "Holiday Inn Express",
      region: payload.region || "US",
      property: payload.property || "Holiday Inn Express Columbus North",
      role: payload.role || "General Manager",
      messages: []
    };
    sessionsPayload.sessions.unshift(session);
    writeSessions(sessionsPayload);
  }

  return session;
}

function updateSession(sessionId, updater) {
  const sessionsPayload = loadSessions();
  const sessionIndex = sessionsPayload.sessions.findIndex((entry) => entry.id === sessionId);

  if (sessionIndex === -1) {
    return null;
  }

  const nextSession = updater(sessionsPayload.sessions[sessionIndex]);
  sessionsPayload.sessions[sessionIndex] = nextSession;
  sessionsPayload.sessions.sort((left, right) => new Date(right.updatedAt) - new Date(left.updatedAt));
  writeSessions(sessionsPayload);
  return nextSession;
}

function createSessionRecord(body) {
  const sessionsPayload = loadSessions();
  const now = new Date().toISOString();
  const session = {
    id: crypto.randomUUID(),
    title: body.title || "New compliance chat",
    createdAt: now,
    updatedAt: now,
    brand: body.brand || "Holiday Inn Express",
    region: body.region || "US",
    property: body.property || "Holiday Inn Express Columbus North",
    role: body.role || "General Manager",
    messages: []
  };

  sessionsPayload.sessions.unshift(session);
  writeSessions(sessionsPayload);
  return session;
}

function getSessionById(sessionId) {
  return loadSessions().sessions.find((entry) => entry.id === sessionId) || null;
}

async function handleChat(request, response) {
  const startedAt = Date.now();
  const body = await parseBody(request);
  const brand = body.brand || "Holiday Inn Express";
  const region = body.region || "US";
  const property = String(body.property || "Holiday Inn Express Columbus North");
  const role = String(body.role || "General Manager");
  const question = String(body.question || "").trim();

  if (!question) {
    sendJson(response, 400, { error: "Question is required." });
    return;
  }

  const seedSession = ensureSession({
    sessionId: body.sessionId,
    title: buildSessionTitle(question),
    brand,
    region,
    property,
    role
  });

  const pii = detectAndRedactPII(question);
  const signals = extractSignals(question);
  const retrieval = retrieveChunks(pii.redacted, brand, region, 3);
  const matches = retrieval.matches;
  const confidence = confidenceFromMatches(matches);
  const escalated = Boolean(signals.escalationTriggers.length || confidence === "low");
  const prompt = buildGroundingPrompt(pii.redacted, matches);
  const answer = generateGroundedAnswer(pii.redacted, matches, confidence, signals.escalationTriggers);
  const citations = summarizeCitations(matches);
  const ragTrace = buildRagTrace(pii.redacted, brand, region, retrieval, matches, prompt);
  const now = new Date().toISOString();

  const userMessage = {
    id: crypto.randomUUID(),
    role: "user",
    content: question,
    timestamp: now
  };

  const assistantMessage = {
    id: crypto.randomUUID(),
    role: "assistant",
    content: answer,
    timestamp: now,
    citations,
    escalated,
    piiDetected: pii.detected,
    disclaimer
  };

  const persistedSession = updateSession(seedSession.id, (session) => ({
    ...session,
    title: session.messages.length ? session.title : buildSessionTitle(question),
    brand,
    region,
    property,
    role,
    updatedAt: now,
    messages: [...session.messages, userMessage, assistantMessage]
  }));

  appendLog({
    timestamp: now,
    property,
    role,
    brand,
    region,
    originalQuestionRedacted: pii.redacted,
    piiDetected: pii.detected,
    confidence,
    escalated,
    escalationTriggers: signals.escalationTriggers,
    topics: signals.topics,
    citationIds: citations.map((citation) => citation.id),
    sessionId: seedSession.id
  });

  sendJson(response, 200, {
    session: summarizeSession(persistedSession),
    answer,
    confidence,
    escalated,
    escalationTriggers: signals.escalationTriggers,
    citations,
    piiRedacted: pii.changed,
    piiDetected: pii.detected,
    disclaimer,
    latencyMs: Date.now() - startedAt,
    ragTrace,
    assistantMessage
  });
}

async function handleCreateDocument(request, response) {
  const body = await parseBody(request);
  const requiredFields = ["title", "brand", "region", "section", "content", "docType", "version"];
  const missing = requiredFields.filter((field) => !body[field]);

  if (missing.length) {
    sendJson(response, 400, { error: `Missing required fields: ${missing.join(", ")}` });
    return;
  }

  const corpus = loadPolicies();
  const id = crypto
    .createHash("sha1")
    .update(`${body.brand}-${body.section}-${Date.now()}`)
    .digest("hex")
    .slice(0, 12);

  corpus.documents.unshift({
    id,
    title: String(body.title),
    brand: String(body.brand),
    region: String(body.region),
    docType: String(body.docType),
    section: String(body.section),
    version: String(body.version),
    lastUpdated: new Date().toISOString().slice(0, 10),
    keywords: tokenize(`${body.title} ${body.section} ${body.docType}`).slice(0, 10),
    content: String(body.content).trim()
  });

  writeJson(POLICIES_PATH, corpus);
  rebuildRagIndex();

  sendJson(response, 201, {
    ok: true,
    documentId: id,
    chunksCreated: chunkDocument(corpus.documents[0]).length
  });
}

async function handleCreateSession(request, response) {
  const body = await parseBody(request);
  const session = createSessionRecord(body);
  sendJson(response, 201, { session: summarizeSession(session) });
}

function handleListSessions(response) {
  const sessions = loadSessions().sessions
    .sort((left, right) => new Date(right.updatedAt) - new Date(left.updatedAt))
    .map(summarizeSession);
  sendJson(response, 200, { sessions });
}

function handleGetSession(response, sessionId) {
  const session = getSessionById(sessionId);
  if (!session) {
    sendJson(response, 404, { error: "Session not found." });
    return;
  }

  sendJson(response, 200, {
    session: {
      ...summarizeSession(session),
      messages: session.messages
    }
  });
}

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);
  const sessionMatch = requestUrl.pathname.match(/^\/api\/sessions\/([a-zA-Z0-9-]+)$/);

  if (request.method === "GET" && requestUrl.pathname === "/api/health") {
    sendJson(response, 200, {
      ok: true,
      service: "IHG Policy Compliance Assistant",
      ragEnabled: true,
      sessionStore: "local-json",
      modelMode: "grounded-rag-mvp"
    });
    return;
  }

  if (request.method === "GET" && requestUrl.pathname === "/api/config") {
    sendJson(response, 200, {
      title: "IHG Policy Compliance Assistant",
      subtitle: "A RAG-Powered Brand Standards Advisor for IHG Franchisee Hotels",
      footer: "IHG Policy Compliance Assistant  |  Cornell Tech BigCo Studio  |  Team 19",
      brands: ["Holiday Inn Express"],
      roles: ["General Manager", "Operations Manager", "Front Office Manager", "New Staff"],
      disclaimer
    });
    return;
  }

  if (request.method === "GET" && requestUrl.pathname === "/api/sessions") {
    handleListSessions(response);
    return;
  }

  if (request.method === "POST" && requestUrl.pathname === "/api/sessions") {
    try {
      await handleCreateSession(request, response);
    } catch (error) {
      sendJson(response, 400, { error: error.message });
    }
    return;
  }

  if (request.method === "GET" && sessionMatch) {
    handleGetSession(response, sessionMatch[1]);
    return;
  }

  if (request.method === "GET" && requestUrl.pathname === "/api/documents") {
    sendJson(response, 200, loadPolicies());
    return;
  }

  if (request.method === "GET" && requestUrl.pathname === "/api/analytics") {
    sendJson(response, 200, computeAnalytics());
    return;
  }

  if (request.method === "GET" && requestUrl.pathname === "/api/rag/index") {
    sendJson(response, 200, {
      sourceDocuments: loadPolicies().documents.length,
      chunks: ragIndex.chunks.map((chunk) => ({
        id: chunk.id,
        sourceDocumentId: chunk.sourceDocumentId,
        title: chunk.title,
        section: chunk.section,
        chunkIndex: chunk.chunkIndex,
        brand: chunk.brand,
        region: chunk.region,
        content: chunk.content
      }))
    });
    return;
  }

  if (request.method === "POST" && requestUrl.pathname === "/api/chat") {
    try {
      await handleChat(request, response);
    } catch (error) {
      sendJson(response, 400, { error: error.message });
    }
    return;
  }

  if (request.method === "POST" && requestUrl.pathname === "/api/documents") {
    try {
      await handleCreateDocument(request, response);
    } catch (error) {
      sendJson(response, 400, { error: error.message });
    }
    return;
  }

  if (request.method === "POST" && requestUrl.pathname === "/api/admin/reset-logs") {
    writeJson(LOGS_PATH, { entries: [] });
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "GET") {
    serveStatic(requestUrl.pathname, response);
    return;
  }

  sendText(response, 404, "Not found");
});

server.listen(PORT, HOST, () => {
  console.log(`IHG Policy Compliance Assistant running on http://${HOST}:${PORT}`);
});
