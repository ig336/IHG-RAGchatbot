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
const FEEDBACK_PATH = path.join(DATA_DIR, "feedback.json");
const ESCALATIONS_PATH = path.join(DATA_DIR, "escalations.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

const WORKSPACE_DEFAULTS = {
  brand: "IHG",
  region: "Global",
  property: "Owner workspace",
  role: "Owner",
  sourceSet: "IHG Approved Sources",
  language: "English",
  benchmarkMode: false
};

const disclaimer =
  "This workspace is designed as Merlin-style decision support. Always confirm the cited source and follow the approved escalation path before making brand, legal, HR, procurement, or property-specific decisions.";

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
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  });
  response.end(JSON.stringify(payload));
}

function sendText(response, statusCode, text) {
  response.writeHead(statusCode, {
    "Content-Type": "text/plain; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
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

function uniqueOverlapCount(leftTokens, rightContent) {
  const rightTokens = new Set(tokenize(rightContent));
  return new Set(leftTokens.filter((token) => rightTokens.has(token))).size;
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
    sourceOrg: document.sourceOrg,
    sourceUrl: document.sourceUrl,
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

function documentIdentityKey(document) {
  return [
    String(document.brand || "").toLowerCase(),
    String(document.region || "").toLowerCase(),
    String(document.docType || "").toLowerCase(),
    String(document.title || "").toLowerCase(),
    String(document.section || "").toLowerCase()
  ].join("::");
}

function parseVersionParts(version) {
  return String(version || "")
    .split(/[^0-9a-z]+/i)
    .filter(Boolean)
    .map((part) => (/^\d+$/.test(part) ? Number(part) : part.toLowerCase()));
}

function compareVersions(left, right) {
  const leftParts = parseVersionParts(left);
  const rightParts = parseVersionParts(right);
  const length = Math.max(leftParts.length, rightParts.length);

  for (let index = 0; index < length; index += 1) {
    const leftPart = leftParts[index];
    const rightPart = rightParts[index];

    if (leftPart === undefined) {
      return -1;
    }
    if (rightPart === undefined) {
      return 1;
    }

    if (typeof leftPart === "number" && typeof rightPart === "number") {
      if (leftPart !== rightPart) {
        return leftPart > rightPart ? 1 : -1;
      }
      continue;
    }

    const comparison = String(leftPart).localeCompare(String(rightPart));
    if (comparison !== 0) {
      return comparison > 0 ? 1 : -1;
    }
  }

  return 0;
}

function comparePolicyFreshness(left, right) {
  const versionComparison = compareVersions(left.version, right.version);
  if (versionComparison !== 0) {
    return versionComparison;
  }

  const leftUpdated = new Date(left.lastUpdated || 0).getTime();
  const rightUpdated = new Date(right.lastUpdated || 0).getTime();
  if (leftUpdated !== rightUpdated) {
    return leftUpdated > rightUpdated ? 1 : -1;
  }

  return String(left.id || "").localeCompare(String(right.id || ""));
}

function latestDocumentsOnly(documents) {
  const latestByKey = new Map();

  documents.forEach((document) => {
    const key = documentIdentityKey(document);
    const existing = latestByKey.get(key);
    if (!existing || comparePolicyFreshness(document, existing) > 0) {
      latestByKey.set(key, document);
    }
  });

  return Array.from(latestByKey.values());
}

function buildRagIndex(documents) {
  const chunks = latestDocumentsOnly(documents).flatMap(chunkDocument);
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

function loadFeedback() {
  return readJson(FEEDBACK_PATH, { entries: [] });
}

function writeFeedback(payload) {
  writeJson(FEEDBACK_PATH, payload);
}

function loadEscalations() {
  return readJson(ESCALATIONS_PATH, { entries: [] });
}

function writeEscalations(payload) {
  writeJson(ESCALATIONS_PATH, payload);
}

let ragIndex = buildRagIndex(loadPolicies().documents);

function rebuildRagIndex() {
  ragIndex = buildRagIndex(loadPolicies().documents);
}

function extractSignals(question) {
  const lower = question.toLowerCase();
  const escalationTriggers = [];

  if (/legal|lawyer|lawsuit|litigation|regulator|regulatory|investigation/.test(lower)) {
    escalationTriggers.push("legal");
  }
  if (/contract approval|termination|dismissal|disciplinary|employment claim/.test(lower)) {
    escalationTriggers.push("employment");
  }
  if (/property-specific|hotel-specific|owner approval|contract clause/.test(lower)) {
    escalationTriggers.push("local review");
  }

  const topics = [];
  if (/human rights|forced labor|forced labour|child labor|child labour|recruitment fee|recruitment fees/.test(lower)) {
    topics.push("Human Rights");
  }
  if (/supplier|sourcing|procurement|vendor|audit|remediation/.test(lower)) {
    topics.push("Sourcing");
  }
  if (/code of conduct|ethic|bribery|corruption|conflict of interest|speak up|hotline/.test(lower)) {
    topics.push("Ethics");
  }
  if (/trafficking|exploitation|abuse|harassment|discrimination/.test(lower)) {
    topics.push("Protection");
  }
  if (/privacy|data|information security|confidential/.test(lower)) {
    topics.push("Privacy");
  }
  if (/safety|health|security/.test(lower)) {
    topics.push("Safety");
  }
  if (/environment|waste|water|carbon|forestry|sustainab/.test(lower)) {
    topics.push("Environment");
  }
  if (/trend|pattern|regional|insight|awareness|repeat search|repeated question/.test(lower)) {
    topics.push("Insights");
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

function sourceSetMatches(sourceSet, chunk) {
  if (!sourceSet || sourceSet === "All Approved Sources") {
    return true;
  }
  if (sourceSet === "IHG Approved Sources") {
    return /ihg/i.test(String(chunk.sourceOrg || chunk.title || ""));
  }
  if (sourceSet === "Hilton Reference Set") {
    return /hilton/i.test(String(chunk.sourceOrg || chunk.title || ""));
  }
  return true;
}

function retrieveChunks(question, brand, region, sourceSet, limit = 3) {
  const query = vectorizeQuery(question, ragIndex.idf);
  const queryTokens = query.tokens;
  const candidates = ragIndex.chunks
    .filter(
      (chunk) =>
        (!brand || brand === "IHG" || brand === "Hospitality" || chunk.brand === brand) &&
        (!region || chunk.region === region) &&
        sourceSetMatches(sourceSet, chunk)
    )
    .map((chunk) => {
      const semanticScore = cosineSimilarity(query, chunk);
      const titleOverlap = uniqueOverlapCount(queryTokens, chunk.title);
      const sectionOverlap = uniqueOverlapCount(queryTokens, chunk.section);
      const keywordOverlap = uniqueOverlapCount(queryTokens, chunk.keywords.join(" "));
      const lexicalOverlap = uniqueOverlapCount(queryTokens, `${chunk.section} ${chunk.content} ${chunk.keywords.join(" ")}`);
      const hybridScore =
        semanticScore +
        Math.min(0.12, titleOverlap * 0.04) +
        Math.min(0.14, sectionOverlap * 0.05) +
        Math.min(0.1, keywordOverlap * 0.04) +
        Math.min(0.14, lexicalOverlap * 0.02);

      return {
        ...chunk,
        score: semanticScore,
        titleOverlap,
        sectionOverlap,
        keywordOverlap,
        lexicalOverlap,
        hybridScore
      };
    })
    .filter((chunk) => chunk.hybridScore > 0 || chunk.lexicalOverlap > 0)
    .sort((left, right) => {
      if (right.hybridScore === left.hybridScore) {
        return right.lexicalOverlap - left.lexicalOverlap;
      }
      return right.hybridScore - left.hybridScore;
    });

  const topScore = candidates[0]?.hybridScore || 0;
  const scoreFloor = topScore >= 0.3 ? Math.max(0.22, topScore * 0.58) : 0;
  const matches = candidates
    .filter((chunk) => {
      if (topScore >= 0.3) {
        return chunk.hybridScore >= scoreFloor;
      }
      return chunk.hybridScore > 0 || chunk.lexicalOverlap >= 2;
    })
    .slice(0, limit);

  return {
    queryTokens,
    candidatesConsidered: candidates.length,
    candidates,
    matches
  };
}

function confidenceFromMatches(matches) {
  const topScore = matches[0]?.hybridScore || matches[0]?.score || 0;
  if (topScore >= 0.4) {
    return "high";
  }
  if (topScore >= 0.22) {
    return "medium";
  }
  return "low";
}

function assuranceLabelFromConfidence(confidence, escalated) {
  if (escalated) {
    return "Escalate for review";
  }
  if (confidence === "high") {
    return "Strong policy support";
  }
  if (confidence === "medium") {
    return "Use with operator review";
  }
  return "Evidence too weak";
}

function buildRoleGuidance(role, confidence, escalated) {
  const normalizedRole = String(role || "").toLowerCase();

  if (normalizedRole.includes("owner")) {
    if (escalated) {
      return "Owner guidance: hold action until the appropriate brand, legal, or support team reviews the cited material.";
    }
    return confidence === "high"
      ? "Owner guidance: this answer is strong enough to support an informed owner review, provided the cited source aligns with the current operating context."
      : "Owner guidance: use this as directional support and validate with the operating team or brand contact before acting.";
  }

  if (normalizedRole.includes("general manager") || normalizedRole.includes("operations")) {
    return escalated
      ? "Operations guidance: capture the question, cited sections, and property context, then route it through the Merlin escalation path."
      : "Operations guidance: use the cited answer to brief the property team, and escalate if local conditions differ from the source language.";
  }

  if (normalizedRole.includes("procurement")) {
    return escalated
      ? "Procurement guidance: do not proceed on sourcing or contract interpretation until the owning team reviews the request."
      : "Procurement guidance: use the cited sections as sourcing guidance, but confirm supplier and contract specifics through the approved process.";
  }

  if (normalizedRole.includes("hr")) {
    return escalated
      ? "HR guidance: hold any employment-sensitive action until HR leadership or legal review is complete."
      : "HR guidance: use the cited answer as reference support and verify against active HR policy before employee action.";
  }

  return escalated
    ? "Team guidance: use the cited material to prepare an escalation rather than treating it as final approval."
    : "Team guidance: use the cited material as a starting point and validate locally when the issue is operationally sensitive.";
}

function buildBenchmarkQuestion(question, targetOrg) {
  const target = String(targetOrg || "Hilton");
  let normalized = String(question || "")
    .replace(/\bIHG\b/gi, target)
    .replace(/\bIHG Hotels? & Resorts\b/gi, target)
    .trim();

  if (!new RegExp(`\\b${target}\\b`, "i").test(normalized)) {
    normalized = `${target} reference policy: ${normalized}`;
  }

  return normalized;
}

function buildBenchmarkComparison(question, region) {
  const benchmarkQuestion = buildBenchmarkQuestion(question, "Hilton");
  const retrieval = retrieveChunks(benchmarkQuestion, "Hospitality", region, "Hilton Reference Set", 2);
  const matches = retrieval.matches;
  const confidence = confidenceFromMatches(matches);

  if (!matches.length) {
    return null;
  }

  return {
    sourceSet: "Hilton Reference Set",
    question: benchmarkQuestion,
    confidence,
    assuranceLabel: assuranceLabelFromConfidence(confidence, confidence === "low"),
    answer: generateGroundedAnswer(benchmarkQuestion, matches, confidence, []),
    citations: summarizeCitations(matches),
    retrievalSummary: {
      candidatesConsidered: retrieval.candidatesConsidered,
      matchCount: matches.length,
      topHybridScore: Number((matches[0]?.hybridScore || 0).toFixed(3))
    }
  };
}

function trainingLocale(language) {
  const normalized = String(language || "").toLowerCase();
  if (normalized.startsWith("span")) {
    return "es";
  }
  if (normalized.startsWith("fren")) {
    return "fr";
  }
  return "en";
}

function localizedRoleLabel(role, locale) {
  const normalized = String(role || "").toLowerCase();
  const roleMap = {
    es: [
      [/owner/, "propietarios"],
      [/general manager|operations/, "operaciones"],
      [/procurement/, "compras"],
      [/hr/, "recursos humanos"]
    ],
    fr: [
      [/owner/, "proprietaires"],
      [/general manager|operations/, "operations"],
      [/procurement/, "achats"],
      [/hr/, "ressources humaines"]
    ]
  }[locale];

  const match = roleMap?.find(([pattern]) => pattern.test(normalized));
  return match ? match[1] : String(role || "team").toLowerCase();
}

function buildTrainingPack(question, matches, confidence, role, language) {
  const locale = trainingLocale(language);
  const roleLabel = localizedRoleLabel(role, locale);
  const copy = {
    en: {
      title: "Training Pack",
      huddle: "Team huddle summary",
      checklist: "Manager checklist",
      prompts: "Training prompts",
      noEvidence: "No strong policy evidence was retrieved. Use this question as a trigger for review rather than training.",
      confirm: (roleName) => `Confirm the cited source matches the active operating context for the ${roleName.toLowerCase()} team.`,
      highAction: "Brief the local team using the cited policy language.",
      reviewAction: "Do not train from this answer alone. Validate or escalate before briefing the team.",
      documentAction: "Document any local exceptions or follow-up required in Merlin.",
      promptOne: "What action should our team take based on this guidance?",
      promptTwo: "Which part of the cited source needs the closest review?",
      promptThree: "When should this question be escalated instead of answered locally?"
    },
    es: {
      title: "Paquete de formacion",
      huddle: "Resumen para el equipo",
      checklist: "Lista del gerente",
      prompts: "Preguntas de capacitacion",
      noEvidence: "No se recupero evidencia de politica solida. Use esta pregunta como senal de revision antes de capacitar.",
      confirm: (roleName) => `Confirme que la fuente citada coincide con el contexto operativo activo para el equipo de ${roleName.toLowerCase()}.`,
      highAction: "Informe al equipo local usando el lenguaje de la politica citada.",
      reviewAction: "No capacite con esta respuesta solamente. Valide o escale antes de informar al equipo.",
      documentAction: "Documente cualquier excepcion local o seguimiento requerido en Merlin.",
      promptOne: "Que accion debe tomar nuestro equipo con base en esta guia?",
      promptTwo: "Que parte de la fuente citada necesita la revision mas cercana?",
      promptThree: "Cuando debe escalarse esta pregunta en lugar de responderse localmente?"
    },
    fr: {
      title: "Pack de formation",
      huddle: "Resume pour l'equipe",
      checklist: "Liste du responsable",
      prompts: "Questions de formation",
      noEvidence: "Aucune preuve de politique solide n'a ete recuperee. Utilisez cette question comme signal de revue avant formation.",
      confirm: (roleName) => `Confirmez que la source citee correspond au contexte operationnel actif de l'equipe ${roleName.toLowerCase()}.`,
      highAction: "Presentez l'equipe locale en utilisant le texte de la politique citee.",
      reviewAction: "Ne formez pas l'equipe a partir de cette reponse seule. Validez ou escaladez avant de presenter l'information.",
      documentAction: "Documentez toute exception locale ou tout suivi requis dans Merlin.",
      promptOne: "Quelle action notre equipe doit-elle prendre sur la base de ces indications?",
      promptTwo: "Quelle partie de la source citee doit etre examinee le plus attentivement?",
      promptThree: "Quand cette question doit-elle etre escaladee plutot que traitee localement?"
    }
  }[locale];

  const evidence = uniqueEvidenceLines(matches).slice(0, 3);
  return {
    title: copy.title,
    huddleSummary: evidence[0] || copy.noEvidence,
    checklist: [
      copy.confirm(roleLabel),
      confidence === "high" ? copy.highAction : copy.reviewAction,
      copy.documentAction
    ],
    prompts: [
      copy.promptOne,
      copy.promptTwo,
      copy.promptThree
    ],
    labels: {
      title: copy.title,
      huddle: copy.huddle,
      checklist: copy.checklist,
      prompts: copy.prompts
    }
  };
}

function buildConfidenceDiagnostics(question, retrieval, matches, signals, confidence) {
  const topMatch = matches[0] || null;
  const topHybridScore = Number((topMatch?.hybridScore || 0).toFixed(3));
  const topSemanticScore = Number((topMatch?.score || 0).toFixed(3));
  const reasons = [];

  if (!matches.length) {
    reasons.push("No source section cleared the retrieval threshold for this question.");
  }
  if (confidence === "low" && topHybridScore < 0.22) {
    reasons.push("The strongest retrieved section scored below the low-confidence cutoff.");
  }
  if (confidence === "medium") {
    reasons.push("Relevant sections were found, but the evidence was not strong enough for a fully trusted answer.");
  }
  if (matches.length === 1) {
    reasons.push("Only one supporting section was retrieved.");
  }
  if (matches.length > 0 && matches.length < 3) {
    reasons.push("The answer is supported by a narrow evidence set.");
  }
  if (retrieval.candidatesConsidered <= 2) {
    reasons.push("Very limited candidate coverage exists in the current indexed corpus.");
  }
  if (topMatch && topMatch.lexicalOverlap <= 1 && retrieval.queryTokens.length >= 4) {
    reasons.push("The question wording had weak term overlap with indexed section language.");
  }
  if (topMatch && topHybridScore > 0 && topHybridScore < 0.34) {
    reasons.push("The top-ranked section only weakly matched the wording of the question.");
  }
  if (signals.escalationTriggers.length) {
    reasons.push(`This question also triggered escalation guidance for ${signals.escalationTriggers.join(", ")}.`);
  }

  let summary = reasons[0] || "Evidence coverage was weaker than the answer threshold.";
  let recommendedAction = "Ask a narrower question with the exact policy area, company, or source name.";
  if (confidence === "high" && reasons.length === 0) {
    summary = "Retrieved evidence met the high-confidence threshold with multiple cited sections.";
    recommendedAction = "Use the answer with cited-source review and keep the source link attached to the decision record.";
  }
  if (!matches.length || retrieval.candidatesConsidered <= 2) {
    recommendedAction = "Review whether this topic is under-covered and add or approve a source document for it.";
  } else if (signals.escalationTriggers.length) {
    recommendedAction = "Route this question to the responsible legal, HR, procurement, or brand owner for review.";
  } else if (matches.length === 1) {
    recommendedAction = "Validate against the cited source directly or refine the question to retrieve more supporting sections.";
  }

  return {
    summary,
    reasons,
    recommendedAction,
    queryTokens: retrieval.queryTokens,
    candidatesConsidered: retrieval.candidatesConsidered,
    matchCount: matches.length,
    topHybridScore,
    topSemanticScore
  };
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
    "Answer only from the retrieved public hospitality policy chunks below.",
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
      "I could not retrieve a sufficiently relevant policy section from the current public hospitality policy corpus.",
      "Please restate the question with the exact policy area, company, or source type."
    ].join("\n\n");
  }

  if (escalationTriggers.length) {
    return [
      `This query should be reviewed by the appropriate legal, HR, procurement, or brand owner because it involves ${escalationTriggers.join(", ")} decisions.`,
      "I am returning the closest retrieved policy support below so the team can review the relevant public guidance, but it should not be treated as final approval."
    ].join("\n\n");
  }

  if (confidence === "low") {
    return [
      "I retrieved partial policy context, but confidence is too low to provide a reliable answer.",
      "Please ask a narrower question or identify the exact company and policy area you want to review."
    ].join("\n\n");
  }

  return uniqueEvidenceLines(matches).join("\n\n");
}

function summarizeCitations(matches) {
  return matches.map((match) => ({
    id: match.id,
    sourceDocumentId: match.sourceDocumentId,
    title: match.title,
    sourceOrg: match.sourceOrg,
    sourceUrl: match.sourceUrl,
    docType: match.docType,
    section: match.section,
    version: match.version,
    excerpt: match.content,
    lastUpdated: match.lastUpdated,
    score: Number(match.score.toFixed(3)),
    hybridScore: Number(match.hybridScore.toFixed(3))
  }));
}

function normalizeQuestionFingerprint(question) {
  return tokenize(question).join(" ");
}

function summarizeRelatedPolicies(candidates, matches, topics) {
  const matchedSections = new Set(matches.map((match) => `${match.sourceDocumentId}::${match.section}`));
  const topicSet = new Set(topics || []);
  const primarySourceOrg = matches[0]?.sourceOrg || null;
  const related = [];

  candidates.forEach((candidate) => {
    const candidateKey = `${candidate.sourceDocumentId}::${candidate.section}`;
    if (matchedSections.has(candidateKey)) {
      return;
    }
    if (related.length >= 3) {
      return;
    }
    if (candidate.hybridScore < 0.18 && candidate.lexicalOverlap < 2) {
      return;
    }

    let reason = "Related policy section";
    if (primarySourceOrg && candidate.sourceOrg && candidate.sourceOrg !== primarySourceOrg) {
      reason = `Comparable guidance from ${candidate.sourceOrg}`;
    } else if (topicSet.has("Human Rights") && /supplier|sourcing|procurement/i.test(candidate.content)) {
      reason = "Related supplier obligations and remediation guidance";
    } else if (topicSet.has("Sourcing") && /human rights|trafficking|forced labour|forced labor/i.test(candidate.content)) {
      reason = "Useful for connected labour and human-rights requirements";
    } else if (topicSet.has("Ethics") && /hotline|report|speak up/i.test(candidate.content)) {
      reason = "Related reporting and escalation guidance";
    } else if (topicSet.has("Environment") && /report|portfolio|supplier|waste|water|carbon/i.test(candidate.content)) {
      reason = "Useful adjacent sustainability or sourcing context";
    } else if (candidate.docType === "responsible-business-report") {
      reason = "Useful portfolio context for trend analysis";
    }

    related.push({
      id: candidate.id,
      title: candidate.title,
      sourceOrg: candidate.sourceOrg,
      sourceUrl: candidate.sourceUrl,
      section: candidate.section,
      version: candidate.version,
      docType: candidate.docType,
      reason
    });
  });

  return related;
}

function appendLog(entry) {
  const logs = readJson(LOGS_PATH, { entries: [] });
  logs.entries.unshift(entry);
  logs.entries = logs.entries.slice(0, 250);
  writeJson(LOGS_PATH, logs);
}

function computeAnalytics() {
  const logs = readJson(LOGS_PATH, { entries: [] });
  const feedback = loadFeedback().entries;
  const escalations = loadEscalations().entries;
  const corpus = loadPolicies();
  const sessions = loadSessions().sessions;
  const totalQueries = logs.entries.length;
  const escalated = logs.entries.filter((entry) => entry.escalated).length;
  const piiFlags = logs.entries.filter((entry) => entry.piiDetected.length > 0).length;
  const lowConfidence = logs.entries.filter((entry) => entry.confidence === "low").length;
  const byTopic = {};
  const repeatedHighConfidenceTopics = {};
  const repeatedQuestions = {};
  const coverageSignals = {};

  logs.entries.forEach((entry) => {
    entry.topics.forEach((topic) => {
      byTopic[topic] = (byTopic[topic] || 0) + 1;

      if (entry.confidence === "high") {
        const topicBucket = repeatedHighConfidenceTopics[topic] || {
          topic,
          count: 0,
          uniqueSessions: new Set(),
          regions: new Set()
        };
        topicBucket.count += 1;
        topicBucket.uniqueSessions.add(entry.sessionId || `${entry.region}-${entry.property}`);
        topicBucket.regions.add(entry.region || "Unknown");
        repeatedHighConfidenceTopics[topic] = topicBucket;
      }

      const coverageKey = topic;
      const coverageBucket = coverageSignals[coverageKey] || {
        topic,
        count: 0,
        escalations: 0,
        lowConfidence: 0
      };
      coverageBucket.count += 1;
      if (entry.escalated) {
        coverageBucket.escalations += 1;
      }
      if (entry.confidence === "low") {
        coverageBucket.lowConfidence += 1;
      }
      coverageSignals[coverageKey] = coverageBucket;
    });

    const fingerprint = entry.questionFingerprint || normalizeQuestionFingerprint(entry.originalQuestionRedacted);
    const questionBucket = repeatedQuestions[fingerprint] || {
      question: entry.originalQuestionRedacted,
      count: 0,
      highConfidenceCount: 0,
      topics: new Set()
    };
    questionBucket.count += 1;
    if (entry.confidence === "high") {
      questionBucket.highConfidenceCount += 1;
    }
    entry.topics.forEach((topic) => questionBucket.topics.add(topic));
    repeatedQuestions[fingerprint] = questionBucket;
  });

  const latestDocuments = latestDocumentsOnly(corpus.documents);
  const lastUpdated = latestDocuments
    .map((document) => new Date(document.lastUpdated).getTime())
    .sort((left, right) => right - left)[0];

  const feedbackSummary = {
    helpful: feedback.filter((entry) => entry.type === "helpful").length,
    needsDetail: feedback.filter((entry) => entry.type === "needs-detail").length,
    looksOutdated: feedback.filter((entry) => entry.type === "looks-outdated").length,
    wrongSource: feedback.filter((entry) => entry.type === "wrong-source").length
  };

  const notifications = [];
  const staleSources = latestDocuments.filter((document) => {
    const updatedAt = new Date(document.lastUpdated || 0).getTime();
    const ageDays = Number.isFinite(updatedAt) ? Math.floor((Date.now() - updatedAt) / 86400000) : 0;
    return ageDays > 540;
  });

  if (staleSources.length) {
    notifications.push({
      tone: "review",
      title: "Source review recommended",
      detail: `${staleSources.length} active source${staleSources.length === 1 ? "" : "s"} are older than 18 months and may need revalidation.`
    });
  }
  if (feedbackSummary.looksOutdated + feedbackSummary.wrongSource > 0) {
    notifications.push({
      tone: "warning",
      title: "Source trust signal",
      detail: `${feedbackSummary.looksOutdated + feedbackSummary.wrongSource} feedback signal${feedbackSummary.looksOutdated + feedbackSummary.wrongSource === 1 ? "" : "s"} flagged outdated or mismatched content.`
    });
  }
  if (escalations.filter((entry) => entry.status !== "resolved").length > 0) {
    notifications.push({
      tone: "action",
      title: "Escalations awaiting review",
      detail: `${escalations.filter((entry) => entry.status !== "resolved").length} open escalation${escalations.filter((entry) => entry.status !== "resolved").length === 1 ? "" : "s"} need follow-up.`
    });
  }
  if (totalQueries > 0 && Math.round((lowConfidence / totalQueries) * 100) >= 25) {
    notifications.push({
      tone: "gap",
      title: "Coverage gap alert",
      detail: "Low-confidence questions are elevated. Review whether source coverage or training support is missing."
    });
  }

  return {
    totalQueries,
    totalSessions: sessions.length,
    escalationRate: totalQueries ? Math.round((escalated / totalQueries) * 100) : 0,
    piiFlagRate: totalQueries ? Math.round((piiFlags / totalQueries) * 100) : 0,
    lowConfidenceRate: totalQueries ? Math.round((lowConfidence / totalQueries) * 100) : 0,
    corpusDocuments: latestDocuments.length,
    ragChunks: ragIndex.chunks.length,
    corpusLastUpdated: lastUpdated ? new Date(lastUpdated).toISOString().slice(0, 10) : "n/a",
    topTopics: Object.entries(byTopic)
      .sort((left, right) => right[1] - left[1])
      .slice(0, 5)
      .map(([topic, count]) => ({ topic, count })),
    repeatHighConfidenceTopics: Object.values(repeatedHighConfidenceTopics)
      .filter((topic) => topic.count > 1)
      .sort((left, right) => right.count - left.count)
      .slice(0, 5)
      .map((topic) => ({
        topic: topic.topic,
        count: topic.count,
        uniqueSessions: topic.uniqueSessions.size,
        regions: Array.from(topic.regions)
      })),
    repeatedQuestions: Object.values(repeatedQuestions)
      .filter((item) => item.highConfidenceCount > 1)
      .sort((left, right) => right.highConfidenceCount - left.highConfidenceCount)
      .slice(0, 5)
      .map((item) => ({
        question: item.question,
        count: item.count,
        highConfidenceCount: item.highConfidenceCount,
        topics: Array.from(item.topics)
      })),
    coverageSignals: Object.values(coverageSignals)
      .sort((left, right) => {
        const leftScore = left.count + left.escalations + left.lowConfidence;
        const rightScore = right.count + right.escalations + right.lowConfidence;
        return rightScore - leftScore;
      })
      .slice(0, 5),
    lowConfidenceDiagnostics: logs.entries
      .filter((entry) => entry.confidence === "low")
      .slice(0, 5)
      .map((entry) => ({
        timestamp: entry.timestamp,
        question: entry.originalQuestionRedacted,
        property: entry.property,
        role: entry.role,
        topics: entry.topics,
        escalationTriggers: entry.escalationTriggers,
        summary: entry.confidenceDiagnostics?.summary || "Evidence coverage was below the answer threshold.",
        reasons: entry.confidenceDiagnostics?.reasons || [],
        recommendedAction:
          entry.confidenceDiagnostics?.recommendedAction || "Review the source set or refine the question.",
        retrievalSummary: entry.retrievalSummary || null
      })),
    recentLogs: logs.entries.slice(0, 10),
    feedbackSummary,
    notifications,
    openEscalations: escalations.filter((entry) => entry.status !== "resolved").length,
    recentEscalations: escalations
      .filter((entry) => entry.status !== "resolved")
      .slice(0, 5)
      .map((entry) => ({
        id: entry.id,
        question: entry.question,
        property: entry.property,
        role: entry.role,
        reason: entry.reason,
        createdAt: entry.createdAt,
        confidence: entry.confidence
      })),
    policyVersioning: {
      indexedPolicySet: "Latest version only",
      typicalReviewCadence: "Review cadence varies by publisher",
      activeDocuments: latestDocuments.length
    }
  };
}

function buildRagTrace(question, brand, region, sourceSet, retrieval, matches, prompt) {
  const latestDocuments = latestDocumentsOnly(loadPolicies().documents);
  return {
    ingestion: {
      sourceDocuments: latestDocuments.length,
      chunksInIndex: ragIndex.chunks.length,
      chunkingStrategy: "Sentence-aware chunking with ~36-word target blocks",
      filters: { brand, region, sourceSet }
    },
    retrieval: {
      normalizedQueryTokens: retrieval.queryTokens,
      candidatesConsidered: retrieval.candidatesConsidered,
      retrievedChunks: matches.map((match) => ({
        id: match.id,
        sourceOrg: match.sourceOrg,
        sourceUrl: match.sourceUrl,
        score: Number(match.score.toFixed(3)),
        hybridScore: Number(match.hybridScore.toFixed(3)),
        title: match.title,
        section: match.section,
        chunkIndex: match.chunkIndex,
        titleOverlap: match.titleOverlap,
        sectionOverlap: match.sectionOverlap,
        keywordOverlap: match.keywordOverlap,
        lexicalOverlap: match.lexicalOverlap,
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
    sourceSet: session.sourceSet || WORKSPACE_DEFAULTS.sourceSet,
    language: session.language || WORKSPACE_DEFAULTS.language,
    benchmarkMode: Boolean(session.benchmarkMode),
    messageCount: session.messages.length
  };
}

function buildSessionTitle(question) {
  const normalized = String(question || "").replace(/\s+/g, " ").trim();
  if (!normalized) {
    return "New policy chat";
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
      title: payload.title || "New policy chat",
      createdAt: now,
      updatedAt: now,
      brand: payload.brand || WORKSPACE_DEFAULTS.brand,
      region: payload.region || WORKSPACE_DEFAULTS.region,
      property: payload.property || WORKSPACE_DEFAULTS.property,
      role: payload.role || WORKSPACE_DEFAULTS.role,
      sourceSet: payload.sourceSet || WORKSPACE_DEFAULTS.sourceSet,
      language: payload.language || WORKSPACE_DEFAULTS.language,
      benchmarkMode: Boolean(payload.benchmarkMode),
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
    title: body.title || "New policy chat",
    createdAt: now,
    updatedAt: now,
    brand: body.brand || WORKSPACE_DEFAULTS.brand,
    region: body.region || WORKSPACE_DEFAULTS.region,
    property: body.property || WORKSPACE_DEFAULTS.property,
    role: body.role || WORKSPACE_DEFAULTS.role,
    sourceSet: body.sourceSet || WORKSPACE_DEFAULTS.sourceSet,
    language: body.language || WORKSPACE_DEFAULTS.language,
    benchmarkMode: Boolean(body.benchmarkMode),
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
  const brand = body.brand || WORKSPACE_DEFAULTS.brand;
  const region = body.region || WORKSPACE_DEFAULTS.region;
  const property = String(body.property || WORKSPACE_DEFAULTS.property);
  const role = String(body.role || WORKSPACE_DEFAULTS.role);
  const sourceSet = String(body.sourceSet || WORKSPACE_DEFAULTS.sourceSet);
  const language = String(body.language || WORKSPACE_DEFAULTS.language);
  const benchmarkMode = Boolean(body.benchmarkMode);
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
    role,
    sourceSet,
    language,
    benchmarkMode
  });

  const pii = detectAndRedactPII(question);
  const signals = extractSignals(question);
  const retrieval = retrieveChunks(pii.redacted, brand, region, sourceSet, 3);
  const matches = retrieval.matches;
  const confidence = confidenceFromMatches(matches);
  const escalated = Boolean(signals.escalationTriggers.length || confidence === "low");
  const prompt = buildGroundingPrompt(pii.redacted, matches);
  const answer = generateGroundedAnswer(pii.redacted, matches, confidence, signals.escalationTriggers);
  const citations = summarizeCitations(matches);
  const relatedPolicies = summarizeRelatedPolicies(retrieval.candidates, matches, signals.topics);
  const ragTrace = buildRagTrace(pii.redacted, brand, region, sourceSet, retrieval, matches, prompt);
  const assuranceLabel = assuranceLabelFromConfidence(confidence, escalated);
  const confidenceDiagnostics = buildConfidenceDiagnostics(pii.redacted, retrieval, matches, signals, confidence);
  const roleGuidance = buildRoleGuidance(role, confidence, escalated);
  const benchmarkComparison = benchmarkMode ? buildBenchmarkComparison(pii.redacted, region) : null;
  const trainingPack = buildTrainingPack(pii.redacted, matches, confidence, role, language);
  const retrievalSummary = {
    candidatesConsidered: retrieval.candidatesConsidered,
    queryTokens: retrieval.queryTokens,
    matchCount: matches.length,
    topHybridScore: Number((matches[0]?.hybridScore || 0).toFixed(3)),
    topSemanticScore: Number((matches[0]?.score || 0).toFixed(3))
  };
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
    confidence,
    assuranceLabel,
    roleGuidance,
    benchmarkComparison,
    trainingPack,
    escalationTriggers: signals.escalationTriggers,
    latencyMs: Date.now() - startedAt,
    retrievalSummary,
    confidenceDiagnostics,
    relatedPolicies,
    ragTrace,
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
    sourceSet,
    language,
    benchmarkMode,
    updatedAt: now,
    messages: [...session.messages, userMessage, assistantMessage]
  }));

  appendLog({
    timestamp: now,
    property,
    role,
    brand,
    region,
    sourceSet,
    originalQuestionRedacted: pii.redacted,
    piiDetected: pii.detected,
    confidence,
    escalated,
    escalationTriggers: signals.escalationTriggers,
    topics: signals.topics,
    language,
    benchmarkMode,
    questionFingerprint: normalizeQuestionFingerprint(pii.redacted),
    citationIds: citations.map((citation) => citation.id),
    retrievalSummary,
    confidenceDiagnostics,
    sessionId: seedSession.id
  });

  sendJson(response, 200, {
    session: summarizeSession(persistedSession),
    answer,
    confidence,
    escalated,
    assuranceLabel,
    escalationTriggers: signals.escalationTriggers,
    citations,
    relatedPolicies,
    piiRedacted: pii.changed,
    piiDetected: pii.detected,
    disclaimer,
    roleGuidance,
    benchmarkComparison,
    trainingPack,
    latencyMs: assistantMessage.latencyMs,
    retrievalSummary,
    confidenceDiagnostics,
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
  const nextDocument = {
    id: crypto
      .createHash("sha1")
      .update(`${body.brand}-${body.section}-${Date.now()}`)
      .digest("hex")
      .slice(0, 12),
    title: String(body.title),
    brand: String(body.brand),
    region: String(body.region),
    docType: String(body.docType),
    section: String(body.section),
    version: String(body.version),
    lastUpdated: new Date().toISOString().slice(0, 10),
    keywords: tokenize(`${body.title} ${body.section} ${body.docType}`).slice(0, 10),
    content: String(body.content).trim()
  };
  const documentKey = documentIdentityKey(nextDocument);
  const existing = corpus.documents.find((document) => documentIdentityKey(document) === documentKey);

  if (existing && compareVersions(nextDocument.version, existing.version) < 0) {
    sendJson(response, 409, {
      error: `An equal or newer version already exists for this policy section (${existing.version}).`
    });
    return;
  }

  const filteredDocuments = corpus.documents.filter((document) => documentIdentityKey(document) !== documentKey);
  corpus.documents = [nextDocument, ...filteredDocuments];

  writeJson(POLICIES_PATH, corpus);
  rebuildRagIndex();

  sendJson(response, 201, {
    ok: true,
    documentId: nextDocument.id,
    chunksCreated: chunkDocument(nextDocument).length,
    action: existing ? "replaced" : "created",
    replacedVersion: existing?.version || null,
    activeVersion: nextDocument.version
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

async function handleFeedback(request, response) {
  const body = await parseBody(request);
  if (!body.messageId || !body.type) {
    sendJson(response, 400, { error: "messageId and type are required." });
    return;
  }

  const payload = loadFeedback();
  const existing = payload.entries.find((entry) => entry.messageId === body.messageId && entry.type === body.type);
  if (existing) {
    sendJson(response, 200, { ok: true, duplicate: true });
    return;
  }

  payload.entries.unshift({
    id: crypto.randomUUID(),
    sessionId: body.sessionId || null,
    messageId: body.messageId,
    type: body.type,
    question: body.question || null,
    createdAt: new Date().toISOString()
  });
  payload.entries = payload.entries.slice(0, 500);
  writeFeedback(payload);
  sendJson(response, 201, { ok: true });
}

async function handleEscalation(request, response) {
  const body = await parseBody(request);
  if (!body.messageId || !body.question) {
    sendJson(response, 400, { error: "messageId and question are required." });
    return;
  }

  const payload = loadEscalations();
  const existing = payload.entries.find((entry) => entry.messageId === body.messageId && entry.status !== "resolved");
  if (existing) {
    sendJson(response, 200, { ok: true, duplicate: true, escalation: existing });
    return;
  }

  const escalation = {
    id: crypto.randomUUID(),
    sessionId: body.sessionId || null,
    messageId: body.messageId,
    question: body.question,
    answer: body.answer || "",
    confidence: body.confidence || "unknown",
    reason: body.reason || "Needs Merlin review",
    property: body.property || WORKSPACE_DEFAULTS.property,
    role: body.role || WORKSPACE_DEFAULTS.role,
    sourceSet: body.sourceSet || WORKSPACE_DEFAULTS.sourceSet,
    status: "open",
    createdAt: new Date().toISOString()
  };

  payload.entries.unshift(escalation);
  payload.entries = payload.entries.slice(0, 500);
  writeEscalations(payload);
  sendJson(response, 201, { ok: true, escalation });
}

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);
  const sessionMatch = requestUrl.pathname.match(/^\/api\/sessions\/([a-zA-Z0-9-]+)$/);

  if (request.method === "OPTIONS" && requestUrl.pathname.startsWith("/api/")) {
    response.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    });
    response.end();
    return;
  }

  if (request.method === "GET" && requestUrl.pathname === "/api/health") {
    sendJson(response, 200, {
      ok: true,
      service: "IHG Merlin Policy Assistant",
      ragEnabled: true,
      sessionStore: "local-json",
      modelMode: "grounded-rag-mvp"
    });
    return;
  }

  if (request.method === "GET" && requestUrl.pathname === "/api/config") {
    sendJson(response, 200, {
      title: "IHG Merlin Policy Assistant",
      subtitle: "Governed policy retrieval for owners and operators",
      footer: "Merlin-style hospitality policy workspace",
      brands: ["IHG"],
      roles: ["Owner", "General Manager", "Operations", "Procurement", "HR Partner"],
      sourceSets: ["IHG Approved Sources", "All Approved Sources", "Hilton Reference Set"],
      languages: ["English", "Spanish", "French"],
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
    const corpus = loadPolicies();
    sendJson(response, 200, {
      documents: latestDocumentsOnly(corpus.documents),
      versioning: {
        indexedPolicySet: "Latest version only",
        typicalReviewCadence: "Review cadence varies by publisher"
      }
    });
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

  if (request.method === "POST" && requestUrl.pathname === "/api/feedback") {
    try {
      await handleFeedback(request, response);
    } catch (error) {
      sendJson(response, 400, { error: error.message });
    }
    return;
  }

  if (request.method === "POST" && requestUrl.pathname === "/api/escalations") {
    try {
      await handleEscalation(request, response);
    } catch (error) {
      sendJson(response, 400, { error: error.message });
    }
    return;
  }

  if (request.method === "POST" && requestUrl.pathname === "/api/admin/reset-logs") {
    writeJson(LOGS_PATH, { entries: [] });
    writeJson(FEEDBACK_PATH, { entries: [] });
    writeJson(ESCALATIONS_PATH, { entries: [] });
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
  console.log(`IHG Merlin Policy Assistant running on http://${HOST}:${PORT}`);
});
