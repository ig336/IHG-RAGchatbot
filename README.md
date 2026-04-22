# IHG Policy Compliance Assistant

Merlin-compatible MVP for the Cornell Tech BigCo Studio Team 19 project with IHG Hotels & Resorts.

## What this prototype includes

- Merlin-style chat UI tuned for `Holiday Inn Express — US only`
- Seeded policy corpus for brand standards, safety, privacy, escalation, and Merlin embedding
- Explicit RAG flow: ingestion, chunking, vector-style retrieval, grounded prompt assembly, and cited answer generation
- Guardrails for low-confidence, PIP, construction, and dispute questions
- PII redaction before query logging
- Lightweight governance analytics and corpus admin form
- Visible RAG Trace panel in the UI so you can inspect retrieved chunks and prompt context

## Run locally

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000).

## MVP architecture

- `server.js`: Node HTTP server, retrieval, guardrails, logging, and JSON APIs
- `public/index.html`: Merlin-style frontend shell
- `public/styles.css`: UI styling aligned to the deck palette
- `public/app.js`: chat, analytics, and corpus admin interactions
- `data/policies.json`: seeded prototype corpus
- `data/query-log.json`: redacted analytics log
- `docs/architecture.md`: production expansion path

## Where the RAG implementation lives

- Ingestion and chunking: [server.js](/Users/ishitagupta/Documents/IHG/server.js) in `chunkDocument()` and `buildRagIndex()`
- Vector-style retrieval: [server.js](/Users/ishitagupta/Documents/IHG/server.js) in `vectorizeQuery()`, `cosineSimilarity()`, and `retrieveChunks()`
- Grounded generation: [server.js](/Users/ishitagupta/Documents/IHG/server.js) in `buildGroundingPrompt()` and `generateGroundedAnswer()`
- Inspectable UI trace: [public/app.js](/Users/ishitagupta/Documents/IHG/public/app.js) in `renderRagTrace()`

## Important prototype constraints

- This is a self-contained MVP with local vector-style scoring and grounded generation, not a hosted enterprise LLM stack yet
- Seeded document chunks are demo content and should be replaced with actual Merlin-authorized policy documents
- Production deployment should move to private-cloud hosting, enterprise auth, vector search, and formal governance controls
