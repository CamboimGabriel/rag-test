/**
 * API endpoint for ingesting PDF documents
 * Processes PDF, generates embeddings, and stores in SQLite + vector store
 */

import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { extractTextFromPDF } from "@/lib/pdf-extractor";
import { processPages } from "@/lib/chunking";
import {
  initDatabase,
  insertChunks,
  clearChunks,
  getStats,
} from "@/lib/db";
import { generateEmbeddings } from "@/lib/embeddings";
import { saveVectors, clearVectors } from "@/lib/vector-store";

export async function POST(request: NextRequest) {
  try {
    const { pdfPath, chunkSize = 500, overlap = 100 } = await request.json();

    if (!pdfPath) {
      return NextResponse.json(
        { error: "pdfPath is required" },
        { status: 400 }
      );
    }

    // Resolve PDF path
    const resolvedPath = path.isAbsolute(pdfPath)
      ? pdfPath
      : path.join(process.cwd(), pdfPath);

    if (!fs.existsSync(resolvedPath)) {
      return NextResponse.json(
        { error: `PDF file not found: ${resolvedPath}` },
        { status: 404 }
      );
    }

    console.log(`\n=== Starting PDF Ingestion ===`);
    console.log(`PDF: ${resolvedPath}`);
    console.log(`Chunk size: ${chunkSize}, Overlap: ${overlap}`);

    // Step 1: Extract text from PDF using pdf2json (Node.js friendly)
    console.log("\n[1/5] Extracting text from PDF...");
    const { pages, numPages } = await extractTextFromPDF(resolvedPath);

    console.log(`Total pages: ${numPages}`);

    if (numPages < 5) {
      return NextResponse.json(
        { error: "PDF must have at least 5 pages" },
        { status: 400 }
      );
    }

    console.log(`Extracted text from all ${numPages} pages`);

    // Step 2: Chunk the text
    console.log("\n[2/5] Chunking text...");
    const chunks = processPages(pages, chunkSize, overlap);
    console.log(`Created ${chunks.length} chunks`);

    // Step 3: Initialize database and store chunks
    console.log("\n[3/5] Storing chunks in SQLite...");
    const db = initDatabase();
    clearChunks(db); // Clear existing data

    insertChunks(db, chunks);

    const stats = getStats(db);
    console.log(
      `Stored ${stats.totalChunks} chunks, ${stats.totalTokens} tokens, ${stats.totalPages} pages`
    );

    // Step 4: Generate embeddings
    console.log("\n[4/5] Generating embeddings...");
    const texts = chunks.map((c) => c.text);
    const embeddings = await generateEmbeddings(texts);
    console.log(`Generated ${embeddings.length} embeddings`);

    // Step 5: Save embeddings to vector store
    console.log("\n[5/5] Saving embeddings to vector store...");
    clearVectors(); // Clear existing vectors
    saveVectors(embeddings);

    db.close();

    console.log("\n=== Ingestion Complete ===\n");

    return NextResponse.json({
      success: true,
      stats: {
        pdfPages: numPages,
        chunksCreated: chunks.length,
        totalTokens: stats.totalTokens,
        embeddingsGenerated: embeddings.length,
        embeddingDimension: embeddings[0].length,
      },
    });
  } catch (error) {
    console.error("Ingestion error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Ingestion failed" },
      { status: 500 }
    );
  }
}

// GET endpoint to check ingestion status
export async function GET() {
  try {
    const { getDatabase, getStats } = await import("@/lib/db");
    const { getVectorStats } = await import("@/lib/vector-store");
    
    const db = getDatabase();
    const stats = getStats(db);
    const vectorStats = getVectorStats();

    db.close();

    return NextResponse.json({
      hasData: stats.totalChunks > 0 && vectorStats !== null,
      database: stats,
      vectors: vectorStats,
    });
  } catch (error) {
    return NextResponse.json(
      {
        hasData: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 200 }
    );
  }
}
