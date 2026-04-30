const state = {
  activeTab: "chat",
  currentSessionId: null,
  sessions: [],
  activeSession: null,
  analytics: null,
  documents: null,
  health: null
};

const API_BASE = window.location.protocol === "file:" ? "http://127.0.0.1:3000" : "";
const WORKSPACE_CONTEXT = {
  brand: "Hospitality",
  region: "Global",
  property: "Public source review",
  role: "Policy analyst"
};

const dom = {
  newChatButton: document.getElementById("newChatButton"),
  navButtons: Array.from(document.querySelectorAll(".nav-btn")),
  tabPanels: Array.from(document.querySelectorAll(".tab-panel")),
  sessionsList: document.getElementById("sessionsList"),
  workspaceTitle: document.getElementById("workspaceTitle"),
  healthChip: document.getElementById("healthChip"),
  promptStrip: document.getElementById("promptStrip"),
  chatForm: document.getElementById("chatForm"),
  questionInput: document.getElementById("questionInput"),
  chatStream: document.getElementById("chatStream"),
  sendButton: document.getElementById("sendButton"),
  contextSummary: document.getElementById("contextSummary"),
  contextChips: document.getElementById("contextChips"),
  inspectorCitations: document.getElementById("inspectorCitations"),
  relatedPoliciesList: document.getElementById("relatedPoliciesList"),
  metricsGrid: document.getElementById("metricsGrid"),
  topicsList: document.getElementById("topicsList"),
  recentLogs: document.getElementById("recentLogs"),
  repeatSearchList: document.getElementById("repeatSearchList"),
  coverageSignalsList: document.getElementById("coverageSignalsList"),
  versioningList: document.getElementById("versioningList"),
  lowConfidenceReviewList: document.getElementById("lowConfidenceReviewList"),
  resetLogsButton: document.getElementById("resetLogsButton"),
  documentForm: document.getElementById("documentForm"),
  documentStatus: document.getElementById("documentStatus"),
  documentsList: document.getElementById("documentsList"),
  headerProperty: document.getElementById("headerProperty"),
  headerRole: document.getElementById("headerRole"),
  headerScope: document.getElementById("headerScope"),
  briefContext: document.getElementById("briefContext"),
  briefAssurance: document.getElementById("briefAssurance"),
  briefAssuranceCopy: document.getElementById("briefAssuranceCopy"),
  assuranceLevel: document.getElementById("assuranceLevel"),
  assuranceCopy: document.getElementById("assuranceCopy"),
  assurancePills: document.getElementById("assurancePills"),
  retrievalBrief: document.getElementById("retrievalBrief")
};

async function fetchJson(url, options) {
  const response = await fetch(`${API_BASE}${url}`, options);
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error || "Request failed");
  }
  return payload;
}

function setActiveTab(tab) {
  state.activeTab = tab;
  dom.navButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === tab);
  });
  dom.tabPanels.forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.panel === tab);
  });
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function createMessageCard(kind, title, body) {
  const card = createElement("article", `message ${kind}`);
  const cardTitle = createElement("div", "message-title", title);
  const paragraph = createElement("p", "", body);
  card.append(cardTitle, paragraph);
  return card;
}

function createExternalLink(url, label) {
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noreferrer";
  link.className = "source-link";
  link.textContent = label;
  return link;
}

function truncateText(value, maxLength = 220) {
  const normalized = String(value || "").replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, maxLength).trimEnd()}...`;
}

function formatDiagnosticMetric(label, value) {
  return `${label}: ${value}`;
}

function getLastAssistantMessage(session) {
  return [...(session.messages || [])].reverse().find((message) => message.role === "assistant") || null;
}

function confidenceLabel(confidence) {
  if (confidence === "high") {
    return "High confidence";
  }
  if (confidence === "medium") {
    return "Medium confidence";
  }
  if (confidence === "low") {
    return "Low confidence";
  }
  return "Awaiting retrieval";
}

function assuranceCopyForMessage(message) {
  if (!message) {
    return "Submit a question to review evidence strength and escalation status.";
  }
  if (message.escalated && message.escalationTriggers?.length) {
    return `Escalation recommended for ${message.escalationTriggers.join(", ")} decisions.`;
  }
  if (message.escalated) {
    return "Escalation recommended because the retrieved evidence is not strong enough for a final answer.";
  }
  if (message.confidence === "high") {
    return "Retrieved evidence is strong enough for an operator-ready answer.";
  }
  if (message.confidence === "medium") {
    return "Retrieved evidence is usable, but cited sections should be reviewed before acting.";
  }
  return "Retrieved evidence is weak. Narrow the question or route it for review.";
}

function createPill(text, tone = "neutral") {
  const pill = createElement("span", `meta-pill ${tone}`, text);
  return pill;
}

function createContextChip(text) {
  return createElement("span", "context-chip", text);
}

function citationStrengthText(citation) {
  if (typeof citation.hybridScore === "number") {
    return `Hybrid ${citation.hybridScore}`;
  }
  if (typeof citation.score === "number") {
    return `Score ${citation.score}`;
  }
  return "Cited evidence";
}

function renderSessionList() {
  dom.sessionsList.innerHTML = "";

  if (!state.sessions.length) {
    dom.sessionsList.innerHTML = '<div class="empty-state sidebar-empty">No conversations yet.</div>';
    return;
  }

  state.sessions.forEach((session) => {
    const button = createElement("button", "session-btn");
    if (session.id === state.currentSessionId) {
      button.classList.add("active");
    }

    const title = createElement("span", "session-title", session.title);
    const meta = createElement(
      "span",
      "session-meta",
      `${session.messageCount} messages  |  ${session.updatedAt.slice(0, 10)}`
    );

    button.append(title, meta);
    button.addEventListener("click", async () => {
      await loadSession(session.id);
      setActiveTab("chat");
    });
    dom.sessionsList.appendChild(button);
  });
}

function renderContext(session) {
  const scopeLabel =
    session.brand === WORKSPACE_CONTEXT.brand && session.region === WORKSPACE_CONTEXT.region
      ? "IHG + Hilton  |  Global corpus"
      : `${session.brand}  |  ${session.region} corpus`;

  dom.headerProperty.textContent = session.property;
  dom.headerRole.textContent = session.role;
  dom.headerScope.textContent = scopeLabel;
  dom.briefContext.textContent = `${session.property}  |  ${session.role}`;

  if (dom.contextSummary) {
    dom.contextSummary.textContent = session.property;
  }

  if (dom.contextChips) {
    dom.contextChips.innerHTML = "";
    [session.brand, session.region, session.role].forEach((value) => {
      dom.contextChips.appendChild(createContextChip(value));
    });
  }
}

function renderAssurance(message) {
  dom.assurancePills.innerHTML = "";

  if (!message) {
    dom.assuranceLevel.textContent = "Awaiting question";
    dom.assuranceLevel.className = "assurance-title";
    dom.assuranceCopy.textContent = "Submit a question to review evidence strength and escalation status.";
    dom.briefAssurance.textContent = "Awaiting retrieval";
    dom.briefAssuranceCopy.textContent = "Evidence strength and escalation status appear here.";
    dom.assurancePills.appendChild(createPill("No response yet", "neutral"));
    return;
  }

  const tone = message.escalated ? "escalated" : message.confidence || "neutral";
  dom.assuranceLevel.textContent = message.assuranceLabel || confidenceLabel(message.confidence);
  dom.assuranceLevel.className = `assurance-title ${tone}`;
  dom.assuranceCopy.textContent = assuranceCopyForMessage(message);
  dom.briefAssurance.textContent = message.assuranceLabel || confidenceLabel(message.confidence);
  dom.briefAssuranceCopy.textContent = assuranceCopyForMessage(message);

  dom.assurancePills.appendChild(createPill(confidenceLabel(message.confidence), tone));
  if (typeof message.latencyMs === "number") {
    dom.assurancePills.appendChild(createPill(`${message.latencyMs} ms`, "neutral"));
  }
  if (message.retrievalSummary?.matchCount) {
    dom.assurancePills.appendChild(
      createPill(`${message.retrievalSummary.matchCount} cited chunk${message.retrievalSummary.matchCount === 1 ? "" : "s"}`, "neutral")
    );
  }
  if (message.escalationTriggers?.length) {
    dom.assurancePills.appendChild(createPill(message.escalationTriggers.join(", "), "escalated"));
  }
}

function renderRetrievalBrief(message) {
  if (!dom.retrievalBrief) {
    return;
  }

  dom.retrievalBrief.innerHTML = "";

  if (!message?.retrievalSummary || !message?.ragTrace) {
    dom.retrievalBrief.innerHTML =
      '<div class="empty-state">Send a question to inspect retrieved sections, match quality, and query coverage.</div>';
    return;
  }

  const metrics = createElement("div", "retrieval-metric-grid");
  const entries = [
    ["Matched chunks", String(message.retrievalSummary.matchCount || 0)],
    ["Ranked", String(message.retrievalSummary.candidatesConsidered || 0)],
    ["Top hybrid score", String(message.retrievalSummary.topHybridScore ?? 0)],
    ["Top semantic score", String(message.retrievalSummary.topSemanticScore ?? 0)]
  ];

  entries.forEach(([label, value]) => {
    const item = createElement("div", "retrieval-metric");
    item.append(createElement("div", "retrieval-metric-value", value));
    item.append(createElement("div", "retrieval-metric-label", label));
    metrics.appendChild(item);
  });
  dom.retrievalBrief.appendChild(metrics);

  const sections = message.ragTrace.retrieval?.retrievedChunks || [];
  if (sections.length) {
    const sectionWrap = createElement("div", "retrieval-section-list");
    sections.forEach((chunk) => {
      const card = createElement("div", "retrieval-section-card");
      card.append(createElement("div", "retrieval-section-title", chunk.section));
      card.append(
        createElement(
          "div",
          "retrieval-section-meta",
          `${chunk.title}  |  Hybrid ${chunk.hybridScore}`
        )
      );
      sectionWrap.appendChild(card);
    });
    dom.retrievalBrief.appendChild(sectionWrap);
  }

  const tokens = (message.retrievalSummary.queryTokens || []).slice(0, 8);
  if (tokens.length) {
    const tokenWrap = createElement("div", "token-row");
    tokens.forEach((token) => {
      tokenWrap.appendChild(createElement("span", "token-chip", token));
    });
    dom.retrievalBrief.appendChild(tokenWrap);
  }
}

function renderInspectorCitations(message) {
  dom.inspectorCitations.innerHTML = "";

  if (!message || !message.citations?.length) {
    dom.inspectorCitations.innerHTML = '<div class="empty-state">Send a question to inspect the cited policy sections.</div>';
    return;
  }

  message.citations.forEach((citation) => {
    const card = createElement("div", "mini-citation");
    card.append(createElement("div", "mini-citation-title", citation.section));
    card.append(
      createElement(
        "div",
        "mini-citation-meta",
        `${citation.sourceOrg || citation.title}  |  ${citationStrengthText(citation)}`
      )
    );
    if (citation.sourceUrl) {
      card.append(createExternalLink(citation.sourceUrl, "View source"));
    }
    dom.inspectorCitations.appendChild(card);
  });
}

function renderRelatedPolicies(message) {
  dom.relatedPoliciesList.innerHTML = "";

  if (!message?.relatedPolicies?.length) {
    dom.relatedPoliciesList.innerHTML =
      '<div class="empty-state">Related policy suggestions appear when adjacent sections are relevant.</div>';
    return;
  }

  message.relatedPolicies.forEach((policy) => {
    const card = createElement("div", "mini-citation");
    card.append(createElement("div", "mini-citation-title", policy.section));
    card.append(
      createElement(
        "div",
        "mini-citation-meta",
        `${policy.sourceOrg || policy.title}  |  Version ${policy.version}`
      )
    );
    card.append(createElement("div", "retrieval-section-meta", policy.reason));
    if (policy.sourceUrl) {
      card.append(createExternalLink(policy.sourceUrl, "View source"));
    }
    dom.relatedPoliciesList.appendChild(card);
  });
}

function renderWorkspaceChrome(session) {
  const lastAssistant = getLastAssistantMessage(session);
  renderContext(session);
  renderAssurance(lastAssistant);
  renderRetrievalBrief(lastAssistant);
  renderInspectorCitations(lastAssistant);
  renderRelatedPolicies(lastAssistant);
}

function appendAssistantResponseMeta(card, message) {
  const meta = createElement("div", "response-meta");
  meta.appendChild(createPill(confidenceLabel(message.confidence), message.escalated ? "escalated" : message.confidence || "neutral"));

  if (typeof message.latencyMs === "number") {
    meta.appendChild(createPill(`${message.latencyMs} ms`, "neutral"));
  }

  if (message.retrievalSummary?.candidatesConsidered) {
    meta.appendChild(createPill(`${message.retrievalSummary.candidatesConsidered} ranked`, "neutral"));
  }

  if (message.escalated) {
    meta.appendChild(createPill("Needs field support review", "escalated"));
  }

  if (message.piiDetected?.length) {
    meta.appendChild(createPill(`PII redacted: ${message.piiDetected.join(", ")}`, "medium"));
  }

  if (meta.children.length) {
    card.appendChild(meta);
  }
}

function appendAssistantCitations(card, message) {
  if (!message.citations?.length) {
    return;
  }

  const citations = createElement("div", "citation-list");
  message.citations.forEach((citation) => {
    const item = createElement("div", "citation-card");
    item.append(createElement("div", "citation-title", citation.section));
    item.append(
      createElement(
        "div",
        "citation-meta",
        `${citation.sourceOrg || citation.title}  |  Version ${citation.version}  |  ${citationStrengthText(citation)}`
      )
    );
    item.append(createElement("div", "citation-excerpt", citation.excerpt));
    if (citation.sourceUrl) {
      item.append(createExternalLink(citation.sourceUrl, "View source"));
    }
    citations.appendChild(item);
  });
  card.appendChild(citations);
}

function appendAssistantDisclaimer(card, message) {
  if (!message.disclaimer) {
    return;
  }
  card.appendChild(createElement("p", "disclaimer", message.disclaimer));
}

function renderChatSession(session) {
  state.activeSession = session;
  state.currentSessionId = session.id;
  dom.workspaceTitle.textContent = session.title;
  dom.chatStream.innerHTML = "";

  if (!session.messages.length) {
    dom.chatStream.appendChild(
      createMessageCard("assistant", "Assistant", "Ready for public-source policy questions. Responses will cite the active source corpus.")
    );
    renderWorkspaceChrome(session);
    return;
  }

  session.messages.forEach((message) => {
    const roleClass = message.role === "assistant" ? "assistant" : "user";
    const title = message.role === "assistant" ? "Assistant" : "You";
    const card = createMessageCard(roleClass, title, message.content);

    if (message.role === "assistant") {
      appendAssistantResponseMeta(card, message);
      appendAssistantCitations(card, message);
      appendAssistantDisclaimer(card, message);
    }

    dom.chatStream.appendChild(card);
  });

  dom.chatStream.scrollTop = dom.chatStream.scrollHeight;
  renderWorkspaceChrome(session);
}

function renderHealth(health) {
  state.health = health;
  dom.healthChip.textContent = health.ok ? "Runtime healthy" : "Runtime issue";
  dom.healthChip.classList.toggle("healthy", Boolean(health.ok));
}

function renderAnalytics(payload) {
  state.analytics = payload;
  dom.metricsGrid.innerHTML = "";

  const metrics = [
    { label: "Total queries", value: payload.totalQueries },
    { label: "Active sessions", value: payload.totalSessions },
    { label: "Escalation rate", value: `${payload.escalationRate}%` },
    { label: "PII flag rate", value: `${payload.piiFlagRate}%` },
    { label: "Low-confidence rate", value: `${payload.lowConfidenceRate}%` },
    { label: "Source documents", value: payload.corpusDocuments },
    { label: "RAG chunks", value: payload.ragChunks },
    { label: "Last source update", value: payload.corpusLastUpdated }
  ];

  metrics.forEach((metric) => {
    const card = createElement("article", "metric-card");
    card.append(createElement("div", "metric-value", String(metric.value)));
    card.append(createElement("div", "metric-label", metric.label));
    dom.metricsGrid.appendChild(card);
  });

  dom.topicsList.innerHTML = "";
  if (!payload.topTopics.length) {
    dom.topicsList.innerHTML = '<span class="topic-chip">No query topics yet</span>';
  } else {
    payload.topTopics.forEach((topic) => {
      dom.topicsList.appendChild(createElement("span", "topic-chip", `${topic.topic} (${topic.count})`));
    });
  }

  dom.recentLogs.innerHTML = "";
  if (!payload.recentLogs.length) {
    dom.recentLogs.innerHTML = '<div class="empty-state">No recent queries.</div>';
  } else {
    payload.recentLogs.forEach((entry) => {
      const item = createElement("div", "log-item");
      const flags = [];
      if (entry.escalated) {
        flags.push("Escalated");
      }
      if (entry.piiDetected.length) {
        flags.push(`PII: ${entry.piiDetected.join(", ")}`);
      }

      item.append(createElement("div", "log-question", entry.originalQuestionRedacted));
      item.append(
        createElement(
          "div",
          "log-meta",
          `${entry.property}  |  ${entry.role}  |  ${entry.timestamp.slice(0, 10)}${flags.length ? `  |  ${flags.join("  |  ")}` : ""}`
        )
      );
      dom.recentLogs.appendChild(item);
    });
  }

  dom.repeatSearchList.innerHTML = "";
  if (payload.repeatedQuestions?.length) {
    payload.repeatedQuestions.forEach((item) => {
      const card = createElement("div", "log-item");
      card.append(createElement("div", "log-question", item.question));
      card.append(
        createElement(
          "div",
          "log-meta",
          `${item.highConfidenceCount} high-confidence answers  |  ${item.topics.join(", ")}`
        )
      );
      dom.repeatSearchList.appendChild(card);
    });
  } else if (payload.repeatHighConfidenceTopics?.length) {
    payload.repeatHighConfidenceTopics.forEach((item) => {
      const card = createElement("div", "log-item");
      card.append(createElement("div", "log-question", `${item.topic}  |  ${item.count} searches`));
      card.append(
        createElement(
          "div",
          "log-meta",
          `${item.uniqueSessions} sessions  |  ${item.regions.join(", ")}`
        )
      );
      dom.repeatSearchList.appendChild(card);
    });
  } else {
    dom.repeatSearchList.innerHTML = '<div class="empty-state">No repeat high-confidence searches yet.</div>';
  }

  dom.coverageSignalsList.innerHTML = "";
  if (!payload.coverageSignals?.length) {
    dom.coverageSignalsList.innerHTML = '<div class="empty-state">No coverage signals yet.</div>';
  } else {
    payload.coverageSignals.forEach((item) => {
      const card = createElement("div", "log-item");
      card.append(createElement("div", "log-question", item.topic));
      card.append(
        createElement(
          "div",
          "log-meta",
          `${item.count} searches  |  ${item.escalations} escalations  |  ${item.lowConfidence} low confidence`
        )
      );
      dom.coverageSignalsList.appendChild(card);
    });
  }

  dom.versioningList.innerHTML = "";
  if (payload.policyVersioning) {
    const indexed = createElement("div", "log-item");
    indexed.append(createElement("div", "log-question", payload.policyVersioning.indexedPolicySet));
    indexed.append(createElement("div", "log-meta", `${payload.policyVersioning.activeDocuments} active policy documents indexed`));
    dom.versioningList.appendChild(indexed);

    const cadence = createElement("div", "log-item");
    cadence.append(createElement("div", "log-question", payload.policyVersioning.typicalReviewCadence));
    cadence.append(createElement("div", "log-meta", "Newer uploads replace prior indexed versions for the same section."));
    dom.versioningList.appendChild(cadence);
  }

  dom.lowConfidenceReviewList.innerHTML = "";
  if (!payload.lowConfidenceDiagnostics?.length) {
    dom.lowConfidenceReviewList.innerHTML = '<div class="empty-state">No low-confidence queries to review.</div>';
  } else {
    payload.lowConfidenceDiagnostics.forEach((item) => {
      const card = createElement("div", "log-item diagnostic-item");
      card.append(createElement("div", "log-question", item.question));
      card.append(createElement("div", "log-meta", `${item.property}  |  ${item.role}  |  ${item.timestamp.slice(0, 10)}`));
      card.append(createElement("div", "diagnostic-summary", item.summary));

      if (item.reasons?.length) {
        const reasons = createElement("div", "diagnostic-reasons");
        item.reasons.forEach((reason) => {
          reasons.appendChild(createElement("div", "diagnostic-reason", reason));
        });
        card.appendChild(reasons);
      }

      if (item.retrievalSummary) {
        const metrics = createElement("div", "diagnostic-metrics");
        [
          formatDiagnosticMetric("Matches", item.retrievalSummary.matchCount ?? 0),
          formatDiagnosticMetric("Ranked", item.retrievalSummary.candidatesConsidered ?? 0),
          formatDiagnosticMetric("Top hybrid", item.retrievalSummary.topHybridScore ?? 0)
        ].forEach((entry) => {
          metrics.appendChild(createElement("span", "diagnostic-chip", entry));
        });
        card.appendChild(metrics);
      }

      if (item.topics?.length) {
        const topics = createElement("div", "diagnostic-metrics");
        item.topics.forEach((topic) => {
          topics.appendChild(createElement("span", "diagnostic-chip subtle", topic));
        });
        card.appendChild(topics);
      }

      card.append(createElement("div", "diagnostic-action", `Next step: ${item.recommendedAction}`));
      dom.lowConfidenceReviewList.appendChild(card);
    });
  }
}

function renderDocuments(payload) {
  state.documents = payload;
  dom.documentsList.innerHTML = "";

  if (!payload.documents.length) {
    dom.documentsList.innerHTML = '<div class="empty-state">No source documents loaded.</div>';
    return;
  }

  payload.documents.forEach((document) => {
    const card = createElement("article", "document-card");
    card.append(createElement("div", "document-title", document.title));
    card.append(
      createElement(
        "div",
        "document-meta",
        `${document.sourceOrg || document.brand}  |  ${document.section}  |  Version ${document.version}  |  Updated ${document.lastUpdated}`
      )
    );
    card.append(createElement("div", "document-excerpt", truncateText(document.content)));
    if (document.sourceUrl) {
      card.append(createExternalLink(document.sourceUrl, "Open official source"));
    }
    dom.documentsList.appendChild(card);
  });

  if (payload.versioning && !dom.documentStatus.textContent) {
    dom.documentStatus.textContent = `${payload.versioning.indexedPolicySet}. ${payload.versioning.typicalReviewCadence}.`;
  }
}

async function loadHealth() {
  const payload = await fetchJson("/api/health");
  renderHealth(payload);
}

async function loadSessions(selectLatest = false) {
  const payload = await fetchJson("/api/sessions");
  state.sessions = payload.sessions;
  renderSessionList();

  if (selectLatest && payload.sessions.length) {
    await loadSession(payload.sessions[0].id);
  }
}

async function loadSession(sessionId) {
  const payload = await fetchJson(`/api/sessions/${sessionId}`);
  renderChatSession(payload.session);
  renderSessionList();
}

async function createSession(title = "New policy chat") {
  const payload = await fetchJson("/api/sessions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      title,
      brand: WORKSPACE_CONTEXT.brand,
      region: WORKSPACE_CONTEXT.region,
      property: WORKSPACE_CONTEXT.property,
      role: WORKSPACE_CONTEXT.role
    })
  });

  await loadSessions();
  await loadSession(payload.session.id);
}

async function loadGovernance() {
  const payload = await fetchJson("/api/analytics");
  renderAnalytics(payload);
}

async function loadDocuments() {
  const payload = await fetchJson("/api/documents");
  renderDocuments(payload);
}

async function refreshAdminPanels() {
  await Promise.all([loadGovernance(), loadDocuments()]);
}

async function submitQuestion(question) {
  const trimmed = question.trim();
  if (!trimmed) {
    return;
  }

  if (!state.currentSessionId) {
    await createSession();
  }

  const pendingUser = createMessageCard("user", "You", trimmed);
  const pendingAssistant = createMessageCard(
    "assistant",
    "Assistant",
    "Reviewing the active sources and preparing a cited response..."
  );
  pendingAssistant.classList.add("pending");
  dom.chatStream.append(pendingUser, pendingAssistant);
  dom.chatStream.scrollTop = dom.chatStream.scrollHeight;
  dom.sendButton.disabled = true;

  try {
    await fetchJson("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        sessionId: state.currentSessionId,
        brand: WORKSPACE_CONTEXT.brand,
        region: WORKSPACE_CONTEXT.region,
        property: WORKSPACE_CONTEXT.property,
        role: WORKSPACE_CONTEXT.role,
        question: trimmed
      })
    });

    dom.questionInput.value = "";
    await Promise.all([loadSessions(), loadSession(state.currentSessionId), loadGovernance()]);
  } catch (error) {
    dom.chatStream.appendChild(createMessageCard("warning", "Error", error.message));
  } finally {
    dom.sendButton.disabled = false;
  }
}

async function addDocument(formData) {
  const payload = Object.fromEntries(formData.entries());
  payload.brand = WORKSPACE_CONTEXT.brand;
  payload.region = WORKSPACE_CONTEXT.region;

  const response = await fetchJson("/api/documents", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  const actionLabel = response.action === "replaced" ? `Replaced version ${response.replacedVersion}` : "Added new policy section";
  dom.documentForm.reset();
  await refreshAdminPanels();
  dom.documentStatus.textContent = `${actionLabel}. Active version ${response.activeVersion} is now indexed with ${response.chunksCreated} retrieval chunks.`;
}

dom.newChatButton.addEventListener("click", async () => {
  await createSession();
  setActiveTab("chat");
});

dom.navButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setActiveTab(button.dataset.tab);
  });
});

document.querySelectorAll(".prompt-card").forEach((button) => {
  button.addEventListener("click", async () => {
    dom.questionInput.value = button.dataset.question;
    await submitQuestion(button.dataset.question);
  });
});

dom.chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await submitQuestion(dom.questionInput.value);
});

dom.resetLogsButton.addEventListener("click", async () => {
  dom.resetLogsButton.disabled = true;
  try {
    await fetchJson("/api/admin/reset-logs", { method: "POST" });
    await loadGovernance();
  } catch (error) {
    dom.documentStatus.textContent = error.message;
  } finally {
    dom.resetLogsButton.disabled = false;
  }
});

dom.documentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  dom.documentStatus.textContent = "Adding source document...";
  try {
    await addDocument(new FormData(dom.documentForm));
    setActiveTab("corpus");
  } catch (error) {
    dom.documentStatus.textContent = error.message;
  }
});

async function bootstrap() {
  await Promise.all([loadHealth(), refreshAdminPanels(), loadSessions()]);
  if (state.sessions.length) {
    await loadSession(state.sessions[0].id);
  } else {
    await createSession();
  }
}

bootstrap().catch((error) => {
  dom.chatStream.appendChild(createMessageCard("warning", "Startup error", error.message));
});
