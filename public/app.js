const state = {
  activeTab: "chat",
  currentSessionId: null,
  sessions: [],
  activeSession: null,
  analytics: null,
  documents: null,
  health: null,
  config: null,
  activeWorkflow: "owner",
  isListening: false
};

const API_BASE = window.location.protocol === "file:" ? "http://127.0.0.1:3000" : "";
const WORKSPACE_CONTEXT = {
  brand: "IHG",
  region: "Global",
  property: "Owner workspace",
  role: "Owner",
  sourceSet: "IHG Approved Sources",
  language: "English",
  benchmarkMode: false
};

const LANGUAGE_META = {
  English: "en",
  Spanish: "es",
  French: "fr"
};

const UI_COPY = {
  en: {
    newQuestion: "+ New Policy Question",
    questionPlaceholder: "Ask a policy question...",
    composerNote: "Sensitive data is redacted before logging.",
    voice: "Voice input",
    listening: "Listening...",
    benchmark: "Compare against Hilton reference",
    routeDefault: "Ask a question to see whether the answer is ready to use, needs validation, or should be escalated.",
    noNotifications: "Proactive notifications will appear here.",
    noComparison: "Compare cited sources side by side or enable benchmarking for IHG vs. Hilton reference guidance.",
    noTraining: "Training-ready output appears after an answer is generated.",
    brandKicker: "Merlin-style workflow",
    brandTitle: "Policy Assistant",
    brandSubtitle: "Faster owner and operator decisions with governed retrieval.",
    workspaceLabel: "Workspace",
    navAsk: "Ask",
    navInsights: "Insights",
    navSources: "Sources",
    recentConversations: "Recent Conversations",
    ownerWorkflow: "Owner workflow",
    merlinReady: "Merlin-ready",
    workspaceKicker: "IHG Merlin decision support",
    workspaceSummary: "Ask policy questions, review cited guidance, and route unclear issues into a controlled workflow.",
    merlinReadyFlow: "Merlin-ready flow",
    property: "Property",
    sourceSet: "Source set",
    mode: "Mode",
    askPolicyQuestion: "Ask a policy question",
    chatHeading: "Decision support built for owners and operators.",
    chatIntro: "Use Merlin-style context, retrieve cited guidance, and escalate unclear answers before acting.",
    role: "Role",
    language: "Language",
    benchmarking: "Benchmarking",
    currentContext: "Current context",
    contextApplied: "This context is applied to the next question.",
    decisionStatus: "Decision status",
    workflow: "Workflow",
    send: "Send",
    answerStatus: "Answer status",
    merlinRoute: "Merlin route",
    notifications: "Notifications",
    sources: "Sources",
    relatedPolicies: "Related policies",
    policyComparison: "Policy comparison",
    trainingPack: "Training pack",
    insightsTitle: "Insights",
    insightsSummary: "Adoption, training signals, escalation demand, and source health.",
    resetLogs: "Reset Logs",
    topPolicyTopics: "Top policy topics",
    trainingOpportunities: "Training opportunities",
    potentialPolicyGaps: "Potential policy gaps",
    versionGovernance: "Version governance",
    escalationsReview: "Escalations needing review",
    fieldFeedback: "Field feedback",
    lowConfidenceReview: "Low-confidence review",
    recentQueries: "Recent queries",
    sourceRegisterTitle: "Admin Source Register",
    sourceRegisterSummary: "Approved source metadata and active indexed versions.",
    registerSource: "Register source",
    registerSourceNote: "Admin-only pattern: a newer version replaces the older indexed version for the same title and section.",
    activeSources: "Active sources",
    addSource: "Add source",
    documentTitle: "Document title",
    section: "Section",
    version: "Version",
    documentType: "Document type",
    sourceSectionPlaceholder: "Paste a public source section summary for retrieval.",
    sourceIhg: "IHG Approved Sources",
    sourceAll: "All Approved Sources",
    sourceHilton: "Hilton Reference Set",
    roleOwner: "Owner",
    roleGeneralManager: "General Manager",
    roleOperations: "Operations",
    roleProcurement: "Procurement",
    roleHrPartner: "HR Partner",
    languageEnglish: "English",
    languageSpanish: "Spanish",
    languageFrench: "French",
    ihgAnswer: "IHG answer",
    hiltonReference: "Hilton reference",
    citedSections: "cited sections",
    runtimeHealthy: "Runtime healthy",
    runtimeIssue: "Runtime issue",
    metricPolicyQuestions: "Policy questions",
    metricActiveWorkstreams: "Active workstreams",
    metricEscalationRate: "Escalation rate",
    metricOpenEscalations: "Open escalations",
    metricLowConfidenceRate: "Low-confidence rate",
    metricApprovedSources: "Approved sources",
    metricIndexedSections: "Indexed sections",
    metricLastSourceUpdate: "Last source update",
    workflowLabels: {
      owner: "Owner",
      operations: "Operations",
      procurement: "Procurement",
      hr: "HR"
    },
    workflowTemplates: {
      "Brand compliance": ["Brand compliance", "Does this require owner-level escalation or local action?"],
      "Policy change impact": ["Policy change impact", "What should an owner team review after a policy update?"],
      "Operating guidance": ["Operating guidance", "Use cited policy language to brief the property team."],
      "Escalation path": ["Escalation path", "When should a property team escalate instead of proceeding?"],
      "Supplier obligations": ["Supplier obligations", "Review sourcing, supplier, and remediation standards."],
      "Reporting concerns": ["Reporting concerns", "Clarify reporting and audit expectations."],
      "Human rights": ["Human rights", "Review labour, trafficking, and workplace protections."],
      "Sensitive action check": ["Sensitive action check", "Know when HR leadership should review first."]
    }
  },
  es: {
    newQuestion: "+ Nueva pregunta de politica",
    questionPlaceholder: "Haz una pregunta de politica...",
    composerNote: "Los datos sensibles se ocultan antes del registro.",
    voice: "Entrada por voz",
    listening: "Escuchando...",
    benchmark: "Comparar con referencia de Hilton",
    routeDefault: "Haz una pregunta para ver si la respuesta puede usarse, necesita validacion o debe escalarse.",
    noNotifications: "Las notificaciones proactivas apareceran aqui.",
    noComparison: "Compara fuentes citadas lado a lado o activa benchmarking para IHG vs. Hilton.",
    noTraining: "El contenido de capacitacion aparecera despues de generar una respuesta.",
    brandKicker: "Flujo estilo Merlin",
    brandTitle: "Asistente de politicas",
    brandSubtitle: "Decisiones mas rapidas para propietarios y operadores con recuperacion gobernada.",
    workspaceLabel: "Espacio de trabajo",
    navAsk: "Preguntar",
    navInsights: "Analitica",
    navSources: "Fuentes",
    recentConversations: "Conversaciones recientes",
    ownerWorkflow: "Flujo de propietarios",
    merlinReady: "Listo para Merlin",
    workspaceKicker: "Soporte de decision IHG Merlin",
    workspaceSummary: "Haga preguntas de politica, revise guias citadas y escale temas poco claros en un flujo controlado.",
    merlinReadyFlow: "Flujo listo para Merlin",
    property: "Propiedad",
    sourceSet: "Conjunto de fuentes",
    mode: "Modo",
    askPolicyQuestion: "Hacer una pregunta de politica",
    chatHeading: "Soporte de decision para propietarios y operadores.",
    chatIntro: "Use contexto estilo Merlin, recupere guias citadas y escale respuestas poco claras antes de actuar.",
    role: "Rol",
    language: "Idioma",
    benchmarking: "Benchmarking",
    currentContext: "Contexto actual",
    contextApplied: "Este contexto se aplica a la siguiente pregunta.",
    decisionStatus: "Estado de decision",
    workflow: "Flujo",
    send: "Enviar",
    answerStatus: "Estado de respuesta",
    merlinRoute: "Ruta Merlin",
    notifications: "Notificaciones",
    sources: "Fuentes",
    relatedPolicies: "Politicas relacionadas",
    policyComparison: "Comparacion de politicas",
    trainingPack: "Paquete de capacitacion",
    insightsTitle: "Analitica",
    insightsSummary: "Adopcion, senales de capacitacion, demanda de escalaciones y salud de fuentes.",
    resetLogs: "Restablecer registros",
    topPolicyTopics: "Principales temas de politica",
    trainingOpportunities: "Oportunidades de capacitacion",
    potentialPolicyGaps: "Posibles brechas de politica",
    versionGovernance: "Gobernanza de versiones",
    escalationsReview: "Escalaciones por revisar",
    fieldFeedback: "Comentarios de campo",
    lowConfidenceReview: "Revision de baja confianza",
    recentQueries: "Consultas recientes",
    sourceRegisterTitle: "Registro administrativo de fuentes",
    sourceRegisterSummary: "Metadatos de fuentes aprobadas y versiones activas indexadas.",
    registerSource: "Registrar fuente",
    registerSourceNote: "Patron solo administrativo: una version nueva reemplaza la version indexada anterior para el mismo titulo y seccion.",
    activeSources: "Fuentes activas",
    addSource: "Agregar fuente",
    documentTitle: "Titulo del documento",
    section: "Seccion",
    version: "Version",
    documentType: "Tipo de documento",
    sourceSectionPlaceholder: "Pegue un resumen de seccion de fuente publica para recuperacion.",
    sourceIhg: "Fuentes aprobadas de IHG",
    sourceAll: "Todas las fuentes aprobadas",
    sourceHilton: "Conjunto de referencia Hilton",
    roleOwner: "Propietario",
    roleGeneralManager: "Gerente general",
    roleOperations: "Operaciones",
    roleProcurement: "Compras",
    roleHrPartner: "Socio de RR. HH.",
    languageEnglish: "Ingles",
    languageSpanish: "Espanol",
    languageFrench: "Frances",
    ihgAnswer: "Respuesta de IHG",
    hiltonReference: "Referencia Hilton",
    citedSections: "secciones citadas",
    runtimeHealthy: "Sistema operativo",
    runtimeIssue: "Problema del sistema",
    metricPolicyQuestions: "Preguntas de politica",
    metricActiveWorkstreams: "Flujos activos",
    metricEscalationRate: "Tasa de escalacion",
    metricOpenEscalations: "Escalaciones abiertas",
    metricLowConfidenceRate: "Tasa de baja confianza",
    metricApprovedSources: "Fuentes aprobadas",
    metricIndexedSections: "Secciones indexadas",
    metricLastSourceUpdate: "Ultima actualizacion",
    workflowLabels: {
      owner: "Propietario",
      operations: "Operaciones",
      procurement: "Compras",
      hr: "RR. HH."
    },
    workflowTemplates: {
      "Brand compliance": ["Cumplimiento de marca", "Requiere escalacion del propietario o accion local?"],
      "Policy change impact": ["Impacto de cambio de politica", "Que debe revisar el equipo propietario despues de una actualizacion?"],
      "Operating guidance": ["Guia operativa", "Use lenguaje de politica citado para informar al equipo de la propiedad."],
      "Escalation path": ["Ruta de escalacion", "Cuando debe escalar el equipo en lugar de proceder?"],
      "Supplier obligations": ["Obligaciones de proveedores", "Revise estandares de compras, proveedores y remediacion."],
      "Reporting concerns": ["Reporte de inquietudes", "Aclare expectativas de reporte y auditoria."],
      "Human rights": ["Derechos humanos", "Revise protecciones laborales, trata y lugar de trabajo."],
      "Sensitive action check": ["Revision de accion sensible", "Sepa cuando RR. HH. debe revisar primero."]
    }
  },
  fr: {
    newQuestion: "+ Nouvelle question de politique",
    questionPlaceholder: "Posez une question de politique...",
    composerNote: "Les donnees sensibles sont masquees avant journalisation.",
    voice: "Saisie vocale",
    listening: "Ecoute...",
    benchmark: "Comparer avec la reference Hilton",
    routeDefault: "Posez une question pour voir si la reponse peut etre utilisee, doit etre validee ou doit etre escaladee.",
    noNotifications: "Les notifications proactives apparaitront ici.",
    noComparison: "Comparez les sources citees cote a cote ou activez le benchmarking IHG vs Hilton.",
    noTraining: "Le contenu de formation apparaitra apres generation d'une reponse.",
    brandKicker: "Flux de travail type Merlin",
    brandTitle: "Assistant de politiques",
    brandSubtitle: "Des decisions plus rapides pour proprietaires et exploitants avec une recherche gouvernee.",
    workspaceLabel: "Espace de travail",
    navAsk: "Demander",
    navInsights: "Analyses",
    navSources: "Sources",
    recentConversations: "Conversations recentes",
    ownerWorkflow: "Flux proprietaire",
    merlinReady: "Pret pour Merlin",
    workspaceKicker: "Aide a la decision IHG Merlin",
    workspaceSummary: "Posez des questions de politique, examinez les references citees et escaladez les points incertains dans un flux controle.",
    merlinReadyFlow: "Flux pret pour Merlin",
    property: "Etablissement",
    sourceSet: "Jeu de sources",
    mode: "Mode",
    askPolicyQuestion: "Poser une question de politique",
    chatHeading: "Aide a la decision pour proprietaires et exploitants.",
    chatIntro: "Utilisez le contexte type Merlin, recuperez les references citees et escaladez les reponses incertaines avant d'agir.",
    role: "Role",
    language: "Langue",
    benchmarking: "Benchmarking",
    currentContext: "Contexte actuel",
    contextApplied: "Ce contexte s'applique a la prochaine question.",
    decisionStatus: "Statut de decision",
    workflow: "Flux",
    send: "Envoyer",
    answerStatus: "Statut de reponse",
    merlinRoute: "Route Merlin",
    notifications: "Notifications",
    sources: "Sources",
    relatedPolicies: "Politiques associees",
    policyComparison: "Comparaison de politiques",
    trainingPack: "Pack de formation",
    insightsTitle: "Analyses",
    insightsSummary: "Adoption, signaux de formation, demandes d'escalade et sante des sources.",
    resetLogs: "Reinitialiser les journaux",
    topPolicyTopics: "Principaux sujets de politique",
    trainingOpportunities: "Opportunites de formation",
    potentialPolicyGaps: "Lacunes potentielles",
    versionGovernance: "Gouvernance des versions",
    escalationsReview: "Escalades a examiner",
    fieldFeedback: "Retour terrain",
    lowConfidenceReview: "Revue de faible confiance",
    recentQueries: "Requetes recentes",
    sourceRegisterTitle: "Registre admin des sources",
    sourceRegisterSummary: "Metadonnees des sources approuvees et versions actives indexees.",
    registerSource: "Enregistrer une source",
    registerSourceNote: "Modele admin: une nouvelle version remplace l'ancienne version indexee pour le meme titre et la meme section.",
    activeSources: "Sources actives",
    addSource: "Ajouter une source",
    documentTitle: "Titre du document",
    section: "Section",
    version: "Version",
    documentType: "Type de document",
    sourceSectionPlaceholder: "Collez un resume de section de source publique pour la recherche.",
    sourceIhg: "Sources approuvees IHG",
    sourceAll: "Toutes les sources approuvees",
    sourceHilton: "Jeu de reference Hilton",
    roleOwner: "Proprietaire",
    roleGeneralManager: "Directeur general",
    roleOperations: "Operations",
    roleProcurement: "Achats",
    roleHrPartner: "Partenaire RH",
    languageEnglish: "Anglais",
    languageSpanish: "Espagnol",
    languageFrench: "Francais",
    ihgAnswer: "Reponse IHG",
    hiltonReference: "Reference Hilton",
    citedSections: "sections citees",
    runtimeHealthy: "Systeme operationnel",
    runtimeIssue: "Probleme systeme",
    metricPolicyQuestions: "Questions de politique",
    metricActiveWorkstreams: "Flux actifs",
    metricEscalationRate: "Taux d'escalade",
    metricOpenEscalations: "Escalades ouvertes",
    metricLowConfidenceRate: "Taux de faible confiance",
    metricApprovedSources: "Sources approuvees",
    metricIndexedSections: "Sections indexees",
    metricLastSourceUpdate: "Derniere mise a jour",
    workflowLabels: {
      owner: "Proprietaire",
      operations: "Operations",
      procurement: "Achats",
      hr: "RH"
    },
    workflowTemplates: {
      "Brand compliance": ["Conformite marque", "Cela necessite-t-il une escalade proprietaire ou une action locale?"],
      "Policy change impact": ["Impact du changement", "Que doit examiner l'equipe proprietaire apres une mise a jour?"],
      "Operating guidance": ["Guide operationnel", "Utilisez le texte cite pour informer l'equipe de l'etablissement."],
      "Escalation path": ["Chemin d'escalade", "Quand l'equipe doit-elle escalader plutot que continuer?"],
      "Supplier obligations": ["Obligations fournisseurs", "Examinez les exigences d'achat, fournisseurs et remediation."],
      "Reporting concerns": ["Signalement des inquietudes", "Clarifiez les attentes de signalement et d'audit."],
      "Human rights": ["Droits humains", "Examinez les protections travail, traite et lieu de travail."],
      "Sensitive action check": ["Controle d'action sensible", "Sachez quand les RH doivent examiner d'abord."]
    }
  }
};

const WORKFLOW_TEMPLATES = {
  owner: [
    {
      title: "Brand compliance",
      copy: "Does this require owner-level escalation or local action?",
      question: "What does IHG policy suggest when a property-level question may require owner review?"
    },
    {
      title: "Policy change impact",
      copy: "What should an owner team review after a policy update?",
      question: "How should owner teams respond when an approved policy version changes?"
    }
  ],
  operations: [
    {
      title: "Operating guidance",
      copy: "Use cited policy language to brief the property team.",
      question: "What is the approved process when operations teams need current policy guidance before acting?"
    },
    {
      title: "Escalation path",
      copy: "When should a property team escalate instead of proceeding?",
      question: "When should an operations team escalate a question instead of relying on local interpretation?"
    }
  ],
  procurement: [
    {
      title: "Supplier obligations",
      copy: "Review sourcing, supplier, and remediation standards.",
      question: "What does IHG say about supplier obligations, recruitment fees, and remediation responsibilities?"
    },
    {
      title: "Reporting concerns",
      copy: "Clarify reporting and audit expectations.",
      question: "How should suppliers or procurement teams report concerns under approved hospitality sourcing policies?"
    }
  ],
  hr: [
    {
      title: "Human rights",
      copy: "Review labour, trafficking, and workplace protections.",
      question: "What do approved hospitality policies say about forced labour, child labour, and employee protections?"
    },
    {
      title: "Sensitive action check",
      copy: "Know when HR leadership should review first.",
      question: "When should an HR-sensitive policy question be escalated instead of answered locally?"
    }
  ]
};

const dom = {
  newChatButton: document.getElementById("newChatButton"),
  navButtons: Array.from(document.querySelectorAll(".nav-btn")),
  tabPanels: Array.from(document.querySelectorAll(".tab-panel")),
  sessionsList: document.getElementById("sessionsList"),
  workspaceTitle: document.getElementById("workspaceTitle"),
  healthChip: document.getElementById("healthChip"),
  contextForm: document.getElementById("contextForm"),
  contextPropertyInput: document.getElementById("contextPropertyInput"),
  contextRoleSelect: document.getElementById("contextRoleSelect"),
  contextSourceSetSelect: document.getElementById("contextSourceSetSelect"),
  contextLanguageSelect: document.getElementById("contextLanguageSelect"),
  benchmarkModeToggle: document.getElementById("benchmarkModeToggle"),
  benchmarkToggleLabel: document.getElementById("benchmarkToggleLabel"),
  workflowFilters: document.getElementById("workflowFilters"),
  promptStrip: document.getElementById("promptStrip"),
  chatForm: document.getElementById("chatForm"),
  questionInput: document.getElementById("questionInput"),
  chatStream: document.getElementById("chatStream"),
  sendButton: document.getElementById("sendButton"),
  voiceInputButton: document.getElementById("voiceInputButton"),
  composerNote: document.getElementById("composerNote"),
  contextSummary: document.getElementById("contextSummary"),
  contextChips: document.getElementById("contextChips"),
  inspectorCitations: document.getElementById("inspectorCitations"),
  relatedPoliciesList: document.getElementById("relatedPoliciesList"),
  notificationsPanel: document.getElementById("notificationsPanel"),
  comparisonPanel: document.getElementById("comparisonPanel"),
  trainingPackPanel: document.getElementById("trainingPackPanel"),
  metricsGrid: document.getElementById("metricsGrid"),
  topicsList: document.getElementById("topicsList"),
  recentLogs: document.getElementById("recentLogs"),
  repeatSearchList: document.getElementById("repeatSearchList"),
  coverageSignalsList: document.getElementById("coverageSignalsList"),
  versioningList: document.getElementById("versioningList"),
  escalationsList: document.getElementById("escalationsList"),
  feedbackSummaryList: document.getElementById("feedbackSummaryList"),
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
  retrievalBrief: document.getElementById("retrievalBrief"),
  nextActionPanel: document.getElementById("nextActionPanel")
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
  card.append(cardTitle);
  if (body) {
    const paragraph = createElement("p", "", body);
    card.append(paragraph);
  }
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

function workflowFromRole(role) {
  const normalized = String(role || "").toLowerCase();
  if (normalized.includes("procurement")) {
    return "procurement";
  }
  if (normalized.includes("hr")) {
    return "hr";
  }
  if (normalized.includes("general manager") || normalized.includes("operations")) {
    return "operations";
  }
  return "owner";
}

function currentLocale() {
  return LANGUAGE_META[WORKSPACE_CONTEXT.language] || "en";
}

function uiCopy(key) {
  return UI_COPY[currentLocale()][key] || UI_COPY.en[key] || key;
}

function workflowCopy(template) {
  const translated = uiCopy("workflowTemplates")?.[template.title];
  if (!translated) {
    return template;
  }
  return {
    ...template,
    title: translated[0],
    copy: translated[1]
  };
}

function updateWorkspaceContext(nextContext = {}) {
  Object.assign(WORKSPACE_CONTEXT, nextContext);
  state.activeWorkflow = workflowFromRole(WORKSPACE_CONTEXT.role);
  renderPromptTemplates();
  applyUICopy();
  if (state.analytics) {
    renderAnalytics(state.analytics);
  }
  if (state.activeSession) {
    renderWorkspaceChrome({
      ...state.activeSession,
      property: WORKSPACE_CONTEXT.property,
      role: WORKSPACE_CONTEXT.role,
      sourceSet: WORKSPACE_CONTEXT.sourceSet,
      language: WORKSPACE_CONTEXT.language,
      benchmarkMode: WORKSPACE_CONTEXT.benchmarkMode
    });
  }
}

function applyUICopy() {
  document.documentElement.lang = currentLocale();
  document.querySelectorAll("[data-i18n]").forEach((element) => {
    element.textContent = uiCopy(element.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
    element.placeholder = uiCopy(element.dataset.i18nPlaceholder);
  });
  if (dom.newChatButton) {
    dom.newChatButton.textContent = uiCopy("newQuestion");
  }
  if (dom.questionInput) {
    dom.questionInput.placeholder = uiCopy("questionPlaceholder");
  }
  if (dom.composerNote) {
    dom.composerNote.textContent = uiCopy("composerNote");
  }
  if (dom.voiceInputButton) {
    dom.voiceInputButton.textContent = state.isListening ? uiCopy("listening") : uiCopy("voice");
  }
  if (dom.voiceInputButton?.dataset.unsupported === "true") {
    dom.voiceInputButton.textContent = "Voice unavailable";
  }
  if (dom.benchmarkToggleLabel) {
    dom.benchmarkToggleLabel.textContent = uiCopy("benchmark");
  }
  if (dom.healthChip && state.health) {
    dom.healthChip.textContent = state.health.ok ? uiCopy("runtimeHealthy") : uiCopy("runtimeIssue");
  }
  if (dom.nextActionPanel && !state.activeSession?.messages?.length) {
    dom.nextActionPanel.textContent = uiCopy("routeDefault");
  }
  if (dom.notificationsPanel && !state.analytics?.notifications?.length) {
    dom.notificationsPanel.innerHTML = `<div class="empty-state">${uiCopy("noNotifications")}</div>`;
  }
  if (dom.comparisonPanel && !getLastAssistantMessage(state.activeSession || { messages: [] })) {
    dom.comparisonPanel.innerHTML = `<div class="empty-state">${uiCopy("noComparison")}</div>`;
  }
  if (dom.trainingPackPanel && !getLastAssistantMessage(state.activeSession || { messages: [] })) {
    dom.trainingPackPanel.innerHTML = `<div class="empty-state">${uiCopy("noTraining")}</div>`;
  }
}

function renderPromptTemplates() {
  if (!dom.promptStrip || !dom.workflowFilters) {
    return;
  }

  dom.workflowFilters.innerHTML = "";
  Object.keys(WORKFLOW_TEMPLATES).forEach((key) => {
    const button = createElement("button", "workflow-filter");
    if (state.activeWorkflow === key) {
      button.classList.add("active");
    }
    button.type = "button";
    button.textContent = uiCopy("workflowLabels")?.[key] || key.charAt(0).toUpperCase() + key.slice(1);
    button.addEventListener("click", () => {
      state.activeWorkflow = key;
      renderPromptTemplates();
    });
    dom.workflowFilters.appendChild(button);
  });

  dom.promptStrip.innerHTML = "";
  const templates = (WORKFLOW_TEMPLATES[state.activeWorkflow] || []).map(workflowCopy);
  templates.forEach((template) => {
    const button = createElement("button", "prompt-card");
    button.type = "button";
    button.dataset.question = template.question;
    button.append(createElement("span", "prompt-title", template.title));
    button.append(createElement("span", "prompt-copy", template.copy));
    button.addEventListener("click", async () => {
      dom.questionInput.value = template.question;
      await submitQuestion(template.question);
    });
    dom.promptStrip.appendChild(button);
  });
}

function speechRecognitionLanguage() {
  const locale = currentLocale();
  if (locale === "es") {
    return "es-US";
  }
  if (locale === "fr") {
    return "fr-FR";
  }
  return "en-US";
}

function setupVoiceInput() {
  if (!dom.voiceInputButton) {
    return;
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    dom.voiceInputButton.disabled = true;
    dom.voiceInputButton.dataset.unsupported = "true";
    applyUICopy();
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = true;

  recognition.addEventListener("start", () => {
    state.isListening = true;
    applyUICopy();
  });

  recognition.addEventListener("end", () => {
    state.isListening = false;
    applyUICopy();
  });

  recognition.addEventListener("error", () => {
    state.isListening = false;
    applyUICopy();
  });

  recognition.addEventListener("result", (event) => {
    const transcript = Array.from(event.results)
      .map((result) => result[0]?.transcript || "")
      .join(" ")
      .trim();
    if (transcript) {
      dom.questionInput.value = transcript;
    }
  });

  dom.voiceInputButton.addEventListener("click", () => {
    if (state.isListening) {
      recognition.stop();
      return;
    }
    recognition.lang = speechRecognitionLanguage();
    recognition.start();
  });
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

function displayContextValue(value) {
  const maps = {
    "IHG Approved Sources": "sourceIhg",
    "All Approved Sources": "sourceAll",
    "Hilton Reference Set": "sourceHilton",
    Owner: "roleOwner",
    "General Manager": "roleGeneralManager",
    Operations: "roleOperations",
    Procurement: "roleProcurement",
    "HR Partner": "roleHrPartner"
  };
  return maps[value] ? uiCopy(maps[value]) : value;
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
  Object.assign(WORKSPACE_CONTEXT, {
    brand: session.brand || WORKSPACE_CONTEXT.brand,
    region: session.region || WORKSPACE_CONTEXT.region,
    property: session.property || WORKSPACE_CONTEXT.property,
    role: session.role || WORKSPACE_CONTEXT.role,
    sourceSet: session.sourceSet || WORKSPACE_CONTEXT.sourceSet,
    language: session.language || WORKSPACE_CONTEXT.language,
    benchmarkMode: Boolean(session.benchmarkMode)
  });
  state.activeWorkflow = workflowFromRole(WORKSPACE_CONTEXT.role);
  renderPromptTemplates();

  dom.headerProperty.textContent = session.property;
  dom.headerRole.textContent = displayContextValue(session.role);
  dom.headerScope.textContent = displayContextValue(session.sourceSet || WORKSPACE_CONTEXT.sourceSet);
  dom.briefContext.textContent = `${session.property}  |  ${displayContextValue(session.role)}`;
  if (dom.contextPropertyInput) {
    dom.contextPropertyInput.value = session.property;
  }
  if (dom.contextRoleSelect) {
    dom.contextRoleSelect.value = session.role;
  }
  if (dom.contextSourceSetSelect) {
    dom.contextSourceSetSelect.value = session.sourceSet || WORKSPACE_CONTEXT.sourceSet;
  }
  if (dom.contextLanguageSelect) {
    dom.contextLanguageSelect.value = session.language || WORKSPACE_CONTEXT.language;
  }
  if (dom.benchmarkModeToggle) {
    dom.benchmarkModeToggle.checked = Boolean(session.benchmarkMode);
  }

  if (dom.contextSummary) {
    dom.contextSummary.textContent = session.property;
  }

  if (dom.contextChips) {
    dom.contextChips.innerHTML = "";
    [session.brand, session.region, displayContextValue(session.role)].forEach((value) => {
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

function renderNotifications() {
  if (!dom.notificationsPanel) {
    return;
  }

  dom.notificationsPanel.innerHTML = "";
  const notifications = state.analytics?.notifications || [];
  if (!notifications.length) {
    dom.notificationsPanel.innerHTML = `<div class="empty-state">${uiCopy("noNotifications")}</div>`;
    return;
  }

  notifications.forEach((notification) => {
    const card = createElement("div", `mini-citation notification-card ${notification.tone || "neutral"}`);
    card.append(createElement("div", "mini-citation-title", notification.title));
    card.append(createElement("div", "retrieval-section-meta", notification.detail));
    dom.notificationsPanel.appendChild(card);
  });
}

function renderComparisonPanel(message) {
  if (!dom.comparisonPanel) {
    return;
  }

  dom.comparisonPanel.innerHTML = "";
  if (!message) {
    dom.comparisonPanel.innerHTML = `<div class="empty-state">${uiCopy("noComparison")}</div>`;
    return;
  }

  const wrap = createElement("div", "comparison-grid");

  if (message.benchmarkComparison) {
    const primary = createElement("div", "comparison-card");
    primary.append(createElement("div", "comparison-title", uiCopy("ihgAnswer")));
    primary.append(createElement("div", "comparison-meta", `${message.assuranceLabel || confidenceLabel(message.confidence)}  |  ${message.retrievalSummary?.matchCount || 0} ${uiCopy("citedSections")}`));
    primary.append(createElement("div", "comparison-copy", truncateText(message.content, 280)));
    wrap.appendChild(primary);

    const benchmark = createElement("div", "comparison-card");
    benchmark.append(createElement("div", "comparison-title", uiCopy("hiltonReference")));
    benchmark.append(createElement("div", "comparison-meta", `${message.benchmarkComparison.assuranceLabel || confidenceLabel(message.benchmarkComparison.confidence)}  |  ${message.benchmarkComparison.retrievalSummary?.matchCount || 0} ${uiCopy("citedSections")}`));
    benchmark.append(createElement("div", "comparison-copy", truncateText(message.benchmarkComparison.answer, 280)));
    wrap.appendChild(benchmark);

    dom.comparisonPanel.appendChild(wrap);
    return;
  }

  const citations = message.citations || [];
  if (citations.length < 2) {
    dom.comparisonPanel.innerHTML = `<div class="empty-state">${uiCopy("noComparison")}</div>`;
    return;
  }

  citations.slice(0, 2).forEach((citation) => {
    const card = createElement("div", "comparison-card");
    card.append(createElement("div", "comparison-title", citation.section));
    card.append(createElement("div", "comparison-meta", `${citation.sourceOrg || citation.title}  |  Version ${citation.version}`));
    card.append(createElement("div", "comparison-copy", truncateText(citation.excerpt, 240)));
    wrap.appendChild(card);
  });
  dom.comparisonPanel.appendChild(wrap);
}

function renderTrainingPack(message) {
  if (!dom.trainingPackPanel) {
    return;
  }

  dom.trainingPackPanel.innerHTML = "";
  if (!message?.trainingPack) {
    dom.trainingPackPanel.innerHTML = `<div class="empty-state">${uiCopy("noTraining")}</div>`;
    return;
  }

  const card = createElement("div", "training-pack");
  card.append(createElement("div", "mini-citation-title", message.trainingPack.title));
  card.append(createElement("div", "retrieval-section-meta", `${message.trainingPack.labels.huddle}: ${message.trainingPack.huddleSummary}`));

  const checklist = createElement("div", "training-list");
  message.trainingPack.checklist.forEach((item) => {
    checklist.appendChild(createElement("div", "diagnostic-reason", item));
  });
  card.appendChild(checklist);

  const prompts = createElement("div", "training-list");
  message.trainingPack.prompts.forEach((item) => {
    prompts.appendChild(createElement("div", "diagnostic-reason", item));
  });
  card.appendChild(createElement("div", "retrieval-section-meta", message.trainingPack.labels.prompts));
  card.appendChild(prompts);

  dom.trainingPackPanel.appendChild(card);
}

function renderWorkspaceChrome(session) {
  const lastAssistant = getLastAssistantMessage(session);
  renderContext(session);
  renderAssurance(lastAssistant);
  renderRetrievalBrief(lastAssistant);
  renderInspectorCitations(lastAssistant);
  renderRelatedPolicies(lastAssistant);
  renderNotifications();
  renderComparisonPanel(lastAssistant);
  renderTrainingPack(lastAssistant);
  dom.nextActionPanel.textContent = lastAssistant?.roleGuidance || uiCopy("routeDefault");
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
    item.append(createElement("div", "freshness-badge", "Latest active source"));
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

function createDetailBlock(label, value, className = "message-detail") {
  const block = createElement("div", className);
  block.append(createElement("div", "message-detail-label", label));
  block.append(createElement("div", "message-detail-value", value));
  return block;
}

function buildOwnerSummaryText(message, session) {
  return [
    `Property: ${session.property}`,
    `Role: ${session.role}`,
    `Source set: ${session.sourceSet || WORKSPACE_CONTEXT.sourceSet}`,
    `Confidence: ${message.assuranceLabel || confidenceLabel(message.confidence)}`,
    "",
    message.content,
    "",
    `Next step: ${message.confidenceDiagnostics?.recommendedAction || message.roleGuidance || "Review the cited source before acting."}`
  ].join("\n");
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      // Fall through to the selection-based copy path for restricted browser contexts.
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "-1000px";
  textarea.style.left = "-1000px";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();
  return copied;
}

async function submitFeedback(message, type) {
  const latestQuestion =
    [...(state.activeSession?.messages || [])].reverse().find((entry) => entry.role === "user")?.content || null;

  await fetchJson("/api/feedback", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      sessionId: state.currentSessionId,
      messageId: message.id,
      question: latestQuestion,
      type
    })
  });
  await loadGovernance();
}

async function submitEscalation(message) {
  const latestQuestion =
    [...(state.activeSession?.messages || [])].reverse().find((entry) => entry.role === "user")?.content || "";

  await fetchJson("/api/escalations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      sessionId: state.currentSessionId,
      messageId: message.id,
      question: latestQuestion,
      answer: message.content,
      confidence: message.confidence,
      reason: message.confidenceDiagnostics?.summary || message.roleGuidance || "Needs Merlin review",
      property: state.activeSession?.property || WORKSPACE_CONTEXT.property,
      role: state.activeSession?.role || WORKSPACE_CONTEXT.role,
      sourceSet: state.activeSession?.sourceSet || WORKSPACE_CONTEXT.sourceSet
    })
  });
  await loadGovernance();
}

function appendAssistantActions(card, message, session) {
  const actions = createElement("div", "message-actions");

  const copyButton = createElement("button", "message-action-btn", "Copy owner brief");
  copyButton.type = "button";
  copyButton.addEventListener("click", async () => {
    const briefText = buildOwnerSummaryText(message, session);
    const copied = await copyTextToClipboard(briefText);
    if (copied) {
      copyButton.textContent = "Copied";
      copyButton.disabled = true;
      return;
    }

    let fallback = actions.querySelector(".copy-fallback");
    if (!fallback) {
      fallback = document.createElement("textarea");
      fallback.className = "copy-fallback";
      fallback.setAttribute("readonly", "");
      actions.appendChild(fallback);
    }
    fallback.value = briefText;
    fallback.hidden = false;
    fallback.focus();
    fallback.select();
    copyButton.textContent = "Brief selected";
  });
  actions.appendChild(copyButton);

  [
    ["Helpful", "helpful"],
    ["Needs detail", "needs-detail"],
    ["Looks outdated", "looks-outdated"],
    ["Wrong source", "wrong-source"]
  ].forEach(([label, type]) => {
    const button = createElement("button", "message-action-btn secondary", label);
    button.type = "button";
    button.addEventListener("click", async () => {
      await submitFeedback(message, type);
      button.textContent = "Saved";
      button.disabled = true;
    });
    actions.appendChild(button);
  });

  const escalateButton = createElement("button", "message-action-btn danger", "Escalate in Merlin flow");
  escalateButton.type = "button";
  escalateButton.addEventListener("click", async () => {
    await submitEscalation(message);
    escalateButton.textContent = "Escalated";
    escalateButton.disabled = true;
  });
  actions.appendChild(escalateButton);

  card.appendChild(actions);
}

function appendAssistantDecisionSupport(card, message) {
  const support = createElement("div", "message-support-grid");
  support.append(createDetailBlock("Decision support", message.content));
  support.append(
    createDetailBlock(
      "Recommended next step",
      message.confidenceDiagnostics?.recommendedAction || message.roleGuidance || "Review the cited source before acting."
    )
  );
  if (message.roleGuidance) {
    support.append(createDetailBlock("Role guidance", message.roleGuidance));
  }
  card.appendChild(support);
}

function appendAssistantDiagnostics(card, message) {
  if (message.confidence === "high" && !message.escalated) {
    return;
  }

  const diag = createElement("div", "message-diagnostic");
  diag.append(createElement("div", "message-detail-label", "Why confidence is limited"));
  diag.append(
    createElement(
      "div",
      "message-detail-value",
      message.confidenceDiagnostics?.summary || "This answer needs additional review before action."
    )
  );

  if (message.confidenceDiagnostics?.reasons?.length) {
    const list = createElement("div", "diagnostic-reasons");
    message.confidenceDiagnostics.reasons.forEach((reason) => {
      list.appendChild(createElement("div", "diagnostic-reason", reason));
    });
    diag.appendChild(list);
  }

  card.appendChild(diag);
}

function renderChatSession(session) {
  state.activeSession = session;
  state.currentSessionId = session.id || null;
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
    const card = createMessageCard(roleClass, title, message.role === "assistant" ? "" : message.content);

    if (message.role === "assistant") {
      appendAssistantDecisionSupport(card, message);
      appendAssistantDiagnostics(card, message);
      appendAssistantResponseMeta(card, message);
      appendAssistantCitations(card, message);
      appendAssistantActions(card, message, session);
      appendAssistantDisclaimer(card, message);
    }

    dom.chatStream.appendChild(card);
  });

  dom.chatStream.scrollTop = dom.chatStream.scrollHeight;
  renderWorkspaceChrome(session);
}

function renderHealth(health) {
  state.health = health;
  dom.healthChip.textContent = health.ok ? uiCopy("runtimeHealthy") : uiCopy("runtimeIssue");
  dom.healthChip.classList.toggle("healthy", Boolean(health.ok));
}

function renderAnalytics(payload) {
  state.analytics = payload;
  dom.metricsGrid.innerHTML = "";

  const metrics = [
    { label: uiCopy("metricPolicyQuestions"), value: payload.totalQueries },
    { label: uiCopy("metricActiveWorkstreams"), value: payload.totalSessions },
    { label: uiCopy("metricEscalationRate"), value: `${payload.escalationRate}%` },
    { label: uiCopy("metricOpenEscalations"), value: payload.openEscalations || 0 },
    { label: uiCopy("metricLowConfidenceRate"), value: `${payload.lowConfidenceRate}%` },
    { label: uiCopy("metricApprovedSources"), value: payload.corpusDocuments },
    { label: uiCopy("metricIndexedSections"), value: payload.ragChunks },
    { label: uiCopy("metricLastSourceUpdate"), value: payload.corpusLastUpdated }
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
          `${item.highConfidenceCount} repeated successful lookups  |  ${item.topics.join(", ")}`
        )
      );
      dom.repeatSearchList.appendChild(card);
    });
  } else if (payload.repeatHighConfidenceTopics?.length) {
    payload.repeatHighConfidenceTopics.forEach((item) => {
      const card = createElement("div", "log-item");
      card.append(createElement("div", "log-question", `${item.topic}  |  ${item.count} repeat searches`));
      card.append(
        createElement(
          "div",
          "log-meta",
          `${item.uniqueSessions} workstreams  |  ${item.regions.join(", ")}`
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
          `${item.count} searches  |  ${item.escalations} escalations  |  ${item.lowConfidence} low confidence signals`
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

  dom.escalationsList.innerHTML = "";
  if (!payload.recentEscalations?.length) {
    dom.escalationsList.innerHTML = '<div class="empty-state">No open escalations.</div>';
  } else {
    payload.recentEscalations.forEach((item) => {
      const card = createElement("div", "log-item");
      card.append(createElement("div", "log-question", item.question));
      card.append(
        createElement(
          "div",
          "log-meta",
          `${item.property}  |  ${item.role}  |  ${item.confidence} confidence`
        )
      );
      card.append(createElement("div", "diagnostic-action", `Routing reason: ${item.reason}`));
      dom.escalationsList.appendChild(card);
    });
  }

  dom.feedbackSummaryList.innerHTML = "";
  if (!payload.feedbackSummary) {
    dom.feedbackSummaryList.innerHTML = '<div class="empty-state">No field feedback yet.</div>';
  } else {
    [
      ["Helpful", payload.feedbackSummary.helpful],
      ["Needs detail", payload.feedbackSummary.needsDetail],
      ["Looks outdated", payload.feedbackSummary.looksOutdated],
      ["Wrong source", payload.feedbackSummary.wrongSource]
    ].forEach(([label, value]) => {
      const card = createElement("div", "log-item");
      card.append(createElement("div", "log-question", label));
      card.append(createElement("div", "log-meta", `${value} response${value === 1 ? "" : "s"}`));
      dom.feedbackSummaryList.appendChild(card);
    });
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
    card.append(createElement("div", "freshness-badge", "Active indexed version"));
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

async function loadConfig() {
  const payload = await fetchJson("/api/config");
  state.config = payload;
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

async function createSession(title = "New policy question") {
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
      role: WORKSPACE_CONTEXT.role,
      sourceSet: WORKSPACE_CONTEXT.sourceSet,
      language: WORKSPACE_CONTEXT.language,
      benchmarkMode: WORKSPACE_CONTEXT.benchmarkMode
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
        sourceSet: WORKSPACE_CONTEXT.sourceSet,
        language: WORKSPACE_CONTEXT.language,
        benchmarkMode: WORKSPACE_CONTEXT.benchmarkMode,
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

dom.chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await submitQuestion(dom.questionInput.value);
});

dom.contextForm?.addEventListener("input", () => {
  updateWorkspaceContext({
    property: dom.contextPropertyInput.value.trim() || "Owner workspace",
    role: dom.contextRoleSelect.value,
    sourceSet: dom.contextSourceSetSelect.value,
    language: dom.contextLanguageSelect.value,
    benchmarkMode: dom.benchmarkModeToggle.checked
  });

  if (state.activeSession) {
    const previewSession = {
      ...state.activeSession,
      property: WORKSPACE_CONTEXT.property,
      role: WORKSPACE_CONTEXT.role,
      sourceSet: WORKSPACE_CONTEXT.sourceSet,
      language: WORKSPACE_CONTEXT.language,
      benchmarkMode: WORKSPACE_CONTEXT.benchmarkMode
    };
    renderContext(previewSession);
  }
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
  setupVoiceInput();
  applyUICopy();
  renderPromptTemplates();
  await Promise.all([loadHealth(), loadConfig(), refreshAdminPanels(), loadSessions()]);
  if (state.sessions.length) {
    await loadSession(state.sessions[0].id);
  } else {
    renderChatSession({
      title: "Policy Assistant",
      brand: WORKSPACE_CONTEXT.brand,
      region: WORKSPACE_CONTEXT.region,
      property: WORKSPACE_CONTEXT.property,
      role: WORKSPACE_CONTEXT.role,
      sourceSet: WORKSPACE_CONTEXT.sourceSet,
      language: WORKSPACE_CONTEXT.language,
      benchmarkMode: WORKSPACE_CONTEXT.benchmarkMode,
      messages: []
    });
  }
}

bootstrap().catch((error) => {
  dom.chatStream.appendChild(createMessageCard("warning", "Startup error", error.message));
});
