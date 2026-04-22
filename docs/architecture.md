# Production Architecture Path

## Merlin integration

- Embed the web client inside Merlin with existing SSO
- Pass `user_id`, `role`, `property_id`, `brand`, and `region` as signed session context
- Use role-based controls so franchisee users only access permitted content and history

## Retrieval pipeline

- Ingest approved IHG documents from Merlin or a controlled document repository
- Normalize PDFs into section-aware chunks with document version metadata
- Store embeddings in `pgvector` or `Pinecone`
- Filter retrieval by brand, region, document type, and current version before generation
- Return answer plus exact source citation for every response

## Guardrail policy

- Block uncited answers
- Auto-escalate `PIP`, `construction`, `dispute`, and low-confidence retrievals
- Require freshness governance on every document source
- Maintain eval sets for citation accuracy, brand separation, and refusal behavior

## Privacy and compliance

- Redact emails, phone numbers, payment card data, and government identifiers before logging
- Retain only the minimum operational history needed for governance and analytics
- Add AI self-identification, privacy notice, and retention notice in the UI
- Keep proprietary policy documents in IHG-controlled or contractually isolated infrastructure

## Suggested production stack

- Frontend: `Next.js` with Merlin embed shell
- Backend: `FastAPI` or `Next.js` server routes
- Retrieval: `LangChain` or `Haystack`
- LLM: `GPT-4o` or `Claude Sonnet`
- Vector DB: `pgvector` or `Pinecone`
- Monitoring: query analytics, escalation audit logs, prompt and retrieval evaluation
