const state = {
  activeTab: "chat",
  currentSessionId: null,
  sessions: [],
  activeSession: null,
  analytics: null,
  documents: null,
  health: null,
  policySignalsOpen: false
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
  inspectorCitations: document.getElementById("inspectorCitations"),
  metricsGrid: document.getElementById("metricsGrid"),
  topicsList: document.getElementById("topicsList"),
  policySignalsToggle: document.getElementById("policySignalsToggle"),
  policySignalsCount: document.getElementById("policySignalsCount"),
  policySignalsBody: document.getElementById("policySignalsBody"),
  policySignalsList: document.getElementById("policySignalsList"),
  recentLogs: document.getElementById("recentLogs"),
  resetLogsButton: document.getElementById("resetLogsButton"),
  documentForm: document.getElementById("documentForm"),
  documentStatus: document.getElementById("documentStatus"),
  documentsList: document.getElementById("documentsList")
};

async function fetchJson(url, options) {
  const response = await fetch(url, options);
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

function createMessageCard(kind, title, body) {
  const card = document.createElement("article");
  card.className = `message ${kind}`;
  const cardTitle = document.createElement("div");
  cardTitle.className = "message-title";
  cardTitle.textContent = title;
  const paragraph = document.createElement("p");
  paragraph.textContent = body;
  card.append(cardTitle, paragraph);
  return card;
}

function renderSessionList() {
  dom.sessionsList.innerHTML = "";

  if (!state.sessions.length) {
    dom.sessionsList.innerHTML = '<div class="empty-state sidebar-empty">No conversations yet.</div>';
    return;
  }

  state.sessions.forEach((session) => {
    const button = document.createElement("button");
    button.className = "session-btn";
    if (session.id === state.currentSessionId) {
      button.classList.add("active");
    }
    button.innerHTML = `
      <span class="session-title">${session.title}</span>
      <span class="session-meta">${session.messageCount} messages  |  ${session.updatedAt.slice(0, 10)}</span>
    `;
    button.addEventListener("click", async () => {
      await loadSession(session.id);
      setActiveTab("chat");
    });
    dom.sessionsList.appendChild(button);
  });
}

function renderInspectorFromSession(session) {
  dom.contextSummary.textContent = `${session.brand}  |  ${session.region}  |  ${session.role}`;
  dom.inspectorCitations.innerHTML = "";

  const lastAssistant = [...session.messages].reverse().find((message) => message.role === "assistant");
  if (!lastAssistant || !lastAssistant.citations || !lastAssistant.citations.length) {
    dom.inspectorCitations.innerHTML = '<div class="empty-state">Send a question to inspect the cited policy sections.</div>';
    return;
  }

  lastAssistant.citations.forEach((citation) => {
    const card = document.createElement("div");
    card.className = "mini-citation";
    card.innerHTML = `
      <div class="mini-citation-title">${citation.section}</div>
      <div class="mini-citation-meta">${citation.title}</div>
    `;
    dom.inspectorCitations.appendChild(card);
  });
}

function renderChatSession(session) {
  state.activeSession = session;
  state.currentSessionId = session.id;
  dom.workspaceTitle.textContent = session.title;
  dom.chatStream.innerHTML = "";

  if (!session.messages.length) {
    dom.chatStream.appendChild(
      createMessageCard(
        "assistant",
        "Assistant",
        "I’m ready for policy questions about Holiday Inn Express US brand standards and safety standards. I’ll answer from the current policy corpus and cite the relevant source sections."
      )
    );
    renderInspectorFromSession(session);
    return;
  }

  session.messages.forEach((message) => {
    const roleClass = message.role === "assistant" ? "assistant" : "user";
    const title = message.role === "assistant" ? "Assistant" : "You";
    const card = createMessageCard(roleClass, title, message.content);

    if (message.role === "assistant" && message.citations?.length) {
      const citations = document.createElement("div");
      citations.className = "citation-list";
      message.citations.forEach((citation) => {
        const item = document.createElement("div");
        item.className = "citation-card";
        item.innerHTML = `
          <div class="citation-title">${citation.section}</div>
          <div class="citation-meta">${citation.title}  |  Version ${citation.version}</div>
          <div class="citation-excerpt">${citation.excerpt}</div>
        `;
        citations.appendChild(item);
      });
      card.appendChild(citations);
    }

    if (message.role === "assistant" && (message.escalated || message.piiDetected?.length)) {
      const meta = document.createElement("div");
      meta.className = "response-meta";

      if (message.escalated) {
        const escalated = document.createElement("span");
        escalated.className = "meta-pill escalated";
        escalated.textContent = "Needs field support review";
        meta.appendChild(escalated);
      }

      if (message.piiDetected?.length) {
        const pii = document.createElement("span");
        pii.className = "meta-pill medium";
        pii.textContent = `PII redacted: ${message.piiDetected.join(", ")}`;
        meta.appendChild(pii);
      }

      card.appendChild(meta);
    }

    if (message.role === "assistant" && message.disclaimer) {
      const disclaimer = document.createElement("p");
      disclaimer.className = "disclaimer";
      disclaimer.textContent = message.disclaimer;
      card.appendChild(disclaimer);
    }

    dom.chatStream.appendChild(card);
  });

  dom.chatStream.scrollTop = dom.chatStream.scrollHeight;
  renderInspectorFromSession(session);
}

function renderHealth(health) {
  state.health = health;
  dom.healthChip.textContent = health.ok ? "Runtime healthy" : "Runtime issue";
  dom.healthChip.classList.toggle("healthy", Boolean(health.ok));
}

function renderPolicyFrictionSignals(signals) {
  const signalCount = signals.length;
  dom.policySignalsCount.textContent = `${signalCount} ${signalCount === 1 ? "cluster" : "clusters"}`;
  dom.policySignalsToggle.setAttribute("aria-expanded", String(state.policySignalsOpen));
  dom.policySignalsBody.hidden = !state.policySignalsOpen;
  dom.policySignalsList.innerHTML = "";

  if (!signalCount) {
    dom.policySignalsList.innerHTML =
      '<div class="empty-state">No repeated question patterns yet. Ask a few related policy questions to surface friction signals.</div>';
    return;
  }

  signals.forEach((signal) => {
    const item = document.createElement("article");
    item.className = "signal-item";

    const topProperties = signal.propertyBreakdown
      .slice(0, 2)
      .map((entry) => `${entry.name} (${entry.count})`)
      .join("  |  ");
    const topRoles = signal.roleBreakdown
      .slice(0, 2)
      .map((entry) => `${entry.name} (${entry.count})`)
      .join("  |  ");

    item.innerHTML = `
      <div class="signal-header">
        <div class="signal-question">${signal.representativeQuestion}</div>
        <span class="signal-pill ${signal.insightLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-")}">${signal.insightLabel}</span>
      </div>
      <div class="signal-summary">${signal.insightSummary}</div>
      <div class="signal-meta-grid">
        <div class="signal-meta-card">
          <div class="signal-meta-label">Repeat Count</div>
          <div class="signal-meta-value">${signal.repeatCount}</div>
        </div>
        <div class="signal-meta-card">
          <div class="signal-meta-label">Confidence Mix</div>
          <div class="signal-meta-copy">H ${signal.confidenceMix.high}  |  M ${signal.confidenceMix.medium}  |  L ${signal.confidenceMix.low}</div>
        </div>
        <div class="signal-meta-card">
          <div class="signal-meta-label">Top Properties</div>
          <div class="signal-meta-copy">${topProperties || "No property data"}</div>
        </div>
        <div class="signal-meta-card">
          <div class="signal-meta-label">Top Roles</div>
          <div class="signal-meta-copy">${topRoles || "No role data"}</div>
        </div>
      </div>
      <div class="signal-footer">Last seen ${signal.lastSeen.slice(0, 10)}</div>
    `;

    dom.policySignalsList.appendChild(item);
  });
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
    { label: "Last corpus update", value: payload.corpusLastUpdated }
  ];

  metrics.forEach((metric) => {
    const card = document.createElement("article");
    card.className = "metric-card";
    card.innerHTML = `
      <div class="metric-value">${metric.value}</div>
      <div class="metric-label">${metric.label}</div>
    `;
    dom.metricsGrid.appendChild(card);
  });

  dom.topicsList.innerHTML = "";
  if (!payload.topTopics.length) {
    dom.topicsList.innerHTML = '<span class="topic-chip">No query topics yet</span>';
  } else {
    payload.topTopics.forEach((topic) => {
      const chip = document.createElement("span");
      chip.className = "topic-chip";
      chip.textContent = `${topic.topic} (${topic.count})`;
      dom.topicsList.appendChild(chip);
    });
  }

  renderPolicyFrictionSignals(payload.policyFrictionSignals || []);

  dom.recentLogs.innerHTML = "";
  if (!payload.recentLogs.length) {
    dom.recentLogs.innerHTML = '<div class="empty-state">No query logs yet.</div>';
    return;
  }

  payload.recentLogs.forEach((entry) => {
    const item = document.createElement("div");
    item.className = "log-item";
    const flags = [];
    if (entry.escalated) {
      flags.push("Escalated");
    }
    if (entry.piiDetected.length) {
      flags.push(`PII: ${entry.piiDetected.join(", ")}`);
    }

    item.innerHTML = `
      <div class="log-question">${entry.originalQuestionRedacted}</div>
      <div class="log-meta">${entry.property}  |  ${entry.role}  |  ${entry.timestamp.slice(0, 10)}${flags.length ? `  |  ${flags.join("  |  ")}` : ""}</div>
    `;
    dom.recentLogs.appendChild(item);
  });
}

function renderDocuments(payload) {
  state.documents = payload;
  dom.documentsList.innerHTML = "";

  if (!payload.documents.length) {
    dom.documentsList.innerHTML = '<div class="empty-state">No source documents loaded.</div>';
    return;
  }

  payload.documents.forEach((doc) => {
    const card = document.createElement("article");
    card.className = "document-card";
    card.innerHTML = `
      <div class="document-title">${doc.title}</div>
      <div class="document-meta">${doc.section}  |  ${doc.docType}  |  Version ${doc.version}  |  Updated ${doc.lastUpdated}</div>
      <div class="document-excerpt">${doc.content}</div>
    `;
    dom.documentsList.appendChild(card);
  });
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

async function createSession(title = "New compliance chat") {
  const payload = await fetchJson("/api/sessions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      title,
      brand: "Holiday Inn Express",
      region: "US",
      property: "Holiday Inn Express Columbus North",
      role: "General Manager"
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
  const pendingAssistant = createMessageCard("assistant", "Assistant", "Reviewing the policy corpus and preparing a cited answer...");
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
        brand: "Holiday Inn Express",
        region: "US",
        property: "Holiday Inn Express Columbus North",
        role: "General Manager",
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
  payload.brand = "Holiday Inn Express";
  payload.region = "US";

  const response = await fetchJson("/api/documents", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  dom.documentStatus.textContent = `Ingested document ${response.documentId} and created ${response.chunksCreated} retrieval chunks.`;
  dom.documentForm.reset();
  dom.documentForm.elements.title.value = "Holiday Inn Express Brand Standards Manual";
  dom.documentForm.elements.version.value = "2026.03";
  dom.documentForm.elements.docType.value = "brand-standard";
  await refreshAdminPanels();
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

dom.policySignalsToggle.addEventListener("click", () => {
  state.policySignalsOpen = !state.policySignalsOpen;
  renderPolicyFrictionSignals(state.analytics?.policyFrictionSignals || []);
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
  dom.documentStatus.textContent = "Ingesting source document...";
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
