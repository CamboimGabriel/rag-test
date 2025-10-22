/**
 * API endpoint for RAG queries
 * Uses hybrid search: BM25 + semantic similarity + reranking
 */

import { NextRequest, NextResponse } from "next/server";
import { getDatabase, getAllChunks } from "@/lib/db";
import { generateEmbedding } from "@/lib/embeddings";
import { loadVectors, searchSimilar } from "@/lib/vector-store";
import { createBM25Index } from "@/lib/bm25";
import { mergeResults, rerank } from "@/lib/reranker";

export async function POST(request: NextRequest) {
  try {
    const { query, topK = 5 } = await request.json();

    if (!query || typeof query !== "string") {
      return NextResponse.json(
        { error: "query is required and must be a string" },
        { status: 400 }
      );
    }

    console.log(`\n=== Hybrid RAG Query ===`);
    console.log(`Query: "${query}"`);
    console.log(`Top K: ${topK}`);

    // Step 1: Load vectors and chunks
    console.log("\n[1/5] Loading vectors and chunks...");
    const embeddings = loadVectors();

    if (embeddings.length === 0) {
      return NextResponse.json(
        { error: "No embeddings found. Please run ingestion first." },
        { status: 404 }
      );
    }

    const db = getDatabase();
    const chunks = getAllChunks(db);
    db.close();

    if (chunks.length === 0) {
      return NextResponse.json(
        { error: "No chunks found. Please run ingestion first." },
        { status: 404 }
      );
    }

    console.log(
      `Loaded ${embeddings.length} embeddings and ${chunks.length} chunks`
    );

    // Step 2: BM25 keyword search
    console.log("\n[2/5] BM25 keyword search...");
    const bm25Index = createBM25Index(
      chunks.map((c) => ({ id: c.id, text: c.text }))
    );
    const bm25Results = bm25Index.search(query, 20);
    console.log(`BM25 found ${bm25Results.length} results`);

    // Step 3: Semantic vector search
    console.log("\n[3/5] Semantic vector search...");
    const queryEmbedding = await generateEmbedding(query);
    const semanticResults = searchSimilar(queryEmbedding, embeddings, 20);
    console.log(`Semantic search found ${semanticResults.length} results`);

    // Step 4: Merge and rerank results
    console.log("\n[4/5] Merging and reranking...");
    const merged = mergeResults(bm25Results, semanticResults, 20);
    const reranked = rerank(merged, 0.4, 0.6);

    // Step 5: Map to response format
    console.log("\n[5/5] Preparing results...");
    const responseResults = reranked.slice(0, topK).map((result) => {
      const chunk = chunks[result.index];
      return {
        id: chunk.id,
        text: chunk.text,
        page: chunk.page,
        chunkIndex: chunk.chunk_index,
        chunkSize: chunk.chunk_size,
        tokenCount: chunk.token_count,
        bm25Score: result.bm25Score,
        semanticScore: result.semanticScore,
        fusedScore: result.fusedScore,
      };
    });

    console.log(`\nTop ${responseResults.length} results:`);
    responseResults.forEach((r, i) => {
      console.log(
        `${i + 1}. Chunk #${r.chunkIndex} (page ${
          r.page
        }) - fused: ${r.fusedScore.toFixed(4)} (BM25: ${r.bm25Score.toFixed(
          4
        )}, Semantic: ${r.semanticScore.toFixed(4)})`
      );
    });

    console.log("\n=== Query Complete ===\n");

    return NextResponse.json({
      query,
      results: responseResults,
      totalChunks: chunks.length,
    });
  } catch (error) {
    console.error("Query error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Query failed" },
      { status: 500 }
    );
  }
}
