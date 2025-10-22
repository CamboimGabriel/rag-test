# Local RAG System - Next.js

A fully local Retrieval-Augmented Generation (RAG) system with hybrid search (BM25 + embeddings).

## Features

- ✅ **Hybrid Search** - BM25 keyword + semantic embeddings (40/60 weighted)
- ✅ **Fully Local** - No external APIs, everything runs on your machine
- ✅ **SQLite Database** - Fast local storage with better-sqlite3
- ✅ **Local Embeddings** - Xenova/all-MiniLM-L6-v2 (384-dim)
- ✅ **Binary Vector Store** - Efficient Float32Array storage
- ✅ **PDF Support** - Extracts and indexes PDF documents

## Tech Stack

- Next.js 16 (App Router)
- @xenova/transformers (local embeddings)
- better-sqlite3 (database)
- pdf2json (PDF extraction)
- Custom BM25 + reranking (740 lines)

## Quick Start

```bash
# Install
npm install

# Run
npm run dev

# Open browser
http://localhost:3000
```

## Usage

### 1. Ingest PDF

1. Enter PDF path (e.g., `public/root-rules.pdf`)
2. Click "Ingest PDF"
3. Wait 2-3 minutes (first run downloads model)

### 2. Query

Enter a natural language query and get results ranked by hybrid search.

## How It Works

```
Query
  ↓
├─→ BM25 Search (keyword matching)
│
├─→ Vector Search (semantic similarity)
│
└─→ Merge & Rerank (fusion)
      ↓
    Results
```

## API Endpoints

### POST `/api/ingest`

```json
{
  "pdfPath": "public/document.pdf",
  "chunkSize": 500,
  "overlap": 100
}
```

### POST `/api/query`

```json
{
  "query": "What are the rules?",
  "topK": 5
}
```

## Project Structure

```
rag/
├── app/
│   ├── api/
│   │   ├── ingest/route.ts    # PDF ingestion
│   │   └── query/route.ts     # Hybrid search
│   └── page.tsx               # UI
├── lib/
│   ├── bm25.ts               # BM25 implementation (66 lines)
│   ├── reranker.ts           # Score fusion (41 lines)
│   ├── vector-store.ts       # Vector ops (178 lines)
│   ├── embeddings.ts         # Local embeddings (100 lines)
│   ├── pdf-extractor.ts      # PDF parsing (81 lines)
│   ├── db.ts                 # SQLite (175 lines)
│   └── chunking.ts           # Text chunking (98 lines)
├── db/                       # SQLite database
└── data/                     # Vector storage
```

**Total:** 740 lines of library code, 32KB

## Configuration

Adjust search weights in `app/api/query/route.ts`:

```typescript
const reranked = rerank(merged, 0.4, 0.6); // 40% BM25, 60% semantic
```

## Performance

- **First run:** ~3-4 minutes (model download + ingestion)
- **Subsequent runs:** ~30-60 seconds (ingestion only)
- **Query time:** ~200-500ms
  - BM25: ~50ms
  - Embeddings: ~150-200ms
  - Reranking: ~10ms

## Data Storage

- `db/rag.db` - SQLite database with chunks
- `data/vectors.bin` - Binary embeddings (Float32Array)
- `data/metadata.json` - Vector metadata

## Requirements

- Node.js 18+
- ~1GB disk space for model cache
- PDF with 5+ pages

## License

MIT
