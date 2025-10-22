"use client";
import { useState, useEffect } from "react";

interface QueryResult {
  id: number;
  text: string;
  page: number;
  chunkIndex: number;
  chunkSize: number;
  tokenCount: number;
  bm25Score?: number;
  semanticScore?: number;
  fusedScore?: number;
  // Legacy support
  similarity?: number;
}

interface IngestStats {
  pdfPages: number;
  chunksCreated: number;
  totalTokens: number;
  embeddingsGenerated: number;
  embeddingDimension: number;
}

export default function Home() {
  const [query, setQuery] = useState("");
  const [pdfPath, setPdfPath] = useState("public/root-rules.pdf");
  const [loading, setLoading] = useState(false);
  const [ingesting, setIngesting] = useState(false);
  const [results, setResults] = useState<QueryResult[]>([]);
  const [ingestStats, setIngestStats] = useState<IngestStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasData, setHasData] = useState(false);

  // Check if data exists on mount
  useEffect(() => {
    checkDataStatus();
  }, []);

  async function checkDataStatus() {
    try {
      const res = await fetch("/api/ingest");
      const data = await res.json();
      setHasData(data.hasData);
    } catch (e) {
      console.error("Failed to check data status:", e);
    }
  }

  async function runIngest() {
    setIngesting(true);
    setError(null);
    setIngestStats(null);
    try {
      const res = await fetch("/api/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pdfPath }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ingestion failed");
      setIngestStats(data.stats);
      setHasData(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setIngesting(false);
    }
  }

  async function runQuery() {
    setLoading(true);
    setError(null);
    setResults([]);
    try {
      const res = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, topK: 5 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Query failed");
      setResults(data.results);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-zinc-950">
      <main className="flex min-h-screen w-full max-w-4xl flex-col py-12 px-6 bg-white dark:bg-zinc-900">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-black dark:text-zinc-50">
            Local RAG System
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400 mt-2">
            Fully local document retrieval with embeddings (no external APIs)
          </p>
          <div className="mt-2 text-sm">
            <span
              className={`inline-block px-2 py-1 rounded ${
                hasData
                  ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100"
                  : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-100"
              }`}
            >
              {hasData ? "✓ Data loaded" : "⚠ No data - ingest PDF first"}
            </span>
          </div>
        </div>

        {/* Ingestion Section */}
        <section className="mb-8 border rounded-lg p-6 bg-zinc-50 dark:bg-zinc-900">
          <h2 className="text-xl font-semibold mb-4 text-black dark:text-zinc-50">
            1. Ingest PDF
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
            Process a PDF (must be &gt;5 pages), extract text, chunk it,
            generate embeddings, and store locally in SQLite + vector store.
          </p>
          <div className="flex gap-2 mb-4">
            <input
              className="flex-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-black dark:text-zinc-100 text-sm"
              placeholder="Path to PDF (e.g., public/root-rules.pdf)"
              value={pdfPath}
              onChange={(e) => setPdfPath(e.target.value)}
              disabled={ingesting}
            />
            <button
              className="rounded bg-blue-600 text-white px-6 py-2 text-sm font-medium disabled:opacity-50 hover:bg-blue-700 transition"
              onClick={runIngest}
              disabled={ingesting || !pdfPath.trim()}
            >
              {ingesting ? "Processing..." : "Ingest PDF"}
            </button>
          </div>
          {ingestStats && (
            <div className="bg-white dark:bg-zinc-800 rounded border border-zinc-200 dark:border-zinc-700 p-4 text-sm">
              <div className="font-semibold mb-2 text-black dark:text-zinc-50">
                ✓ Ingestion Complete
              </div>
              <div className="grid grid-cols-2 gap-2 text-zinc-600 dark:text-zinc-300">
                <div>PDF Pages: {ingestStats.pdfPages}</div>
                <div>Chunks Created: {ingestStats.chunksCreated}</div>
                <div>
                  Total Tokens: {ingestStats.totalTokens.toLocaleString()}
                </div>
                <div>Embeddings: {ingestStats.embeddingsGenerated}</div>
                <div>Embedding Dim: {ingestStats.embeddingDimension}</div>
              </div>
            </div>
          )}
        </section>

        {/* Query Section */}
        <section className="border rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4 text-black dark:text-zinc-50">
            2. Query Documents
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
            Enter a query to retrieve relevant chunks using hybrid search (BM25
            + semantic embeddings + reranking).
          </p>
          <div className="flex gap-2 mb-6">
            <input
              className="flex-1 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-3 py-2 text-black dark:text-zinc-100"
              placeholder="e.g., What are the main rules?"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={loading}
              onKeyPress={(e) =>
                e.key === "Enter" && !loading && query.trim() && runQuery()
              }
            />
            <button
              className="rounded bg-blue-600 dark:bg-blue-500 text-white px-6 py-2 font-medium disabled:opacity-50 hover:bg-blue-700 dark:hover:bg-blue-600 transition"
              onClick={runQuery}
              disabled={loading || !query.trim() || !hasData}
            >
              {loading ? "Searching..." : "Search"}
            </button>
          </div>

          {error && (
            <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {results.length > 0 && (
            <div>
              <div className="text-sm font-medium mb-3 text-zinc-600 dark:text-zinc-400">
                Found {results.length} relevant chunks:
              </div>
              <div className="space-y-4">
                {results.map((r, idx) => (
                  <div
                    key={r.id}
                    className="border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 rounded-lg p-4 hover:border-zinc-400 dark:hover:border-zinc-500 transition"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="font-semibold">#{idx + 1}</span> • Page{" "}
                        {r.page} • Chunk {r.chunkIndex} • {r.tokenCount} tokens
                        {r.bm25Score !== undefined &&
                          r.semanticScore !== undefined && (
                            <div className="mt-1 text-[10px] opacity-70">
                              BM25: {r.bm25Score.toFixed(3)} | Semantic:{" "}
                              {r.semanticScore.toFixed(3)}
                            </div>
                          )}
                      </div>
                      <div className="text-xs font-mono bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-1 rounded">
                        {r.fusedScore !== undefined
                          ? `${(r.fusedScore * 100).toFixed(1)}%`
                          : r.similarity !== undefined
                          ? `${(r.similarity * 100).toFixed(1)}%`
                          : "N/A"}
                      </div>
                    </div>
                    <div className="text-sm whitespace-pre-wrap text-black dark:text-zinc-100 leading-relaxed">
                      {r.text}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="mt-8 text-xs text-zinc-500 dark:text-zinc-400 border-t border-zinc-200 dark:border-zinc-700 pt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="font-semibold mb-1">Tech Stack:</div>
              <ul className="space-y-0.5">
                <li>• Next.js 16 (App Router)</li>
                <li>• @xenova/transformers (Xenova/all-MiniLM-L6-v2)</li>
                <li>• better-sqlite3 (local database)</li>
                <li>• pdf2json (Node.js native)</li>
              </ul>
            </div>
            <div>
              <div className="font-semibold mb-1">Features:</div>
              <ul className="space-y-0.5">
                <li>• Hybrid search (BM25 + embeddings)</li>
                <li>• Score fusion & reranking</li>
                <li>• Binary vector storage</li>
                <li>• No external API calls</li>
              </ul>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
