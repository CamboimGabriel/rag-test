/**
 * Vector store implementation with cosine similarity
 * Stores embeddings as binary Float32Array data
 */

import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const VECTORS_PATH = path.join(DATA_DIR, "vectors.bin");
const METADATA_PATH = path.join(DATA_DIR, "metadata.json");

export interface VectorMetadata {
  count: number;
  dimension: number;
  createdAt: string;
}

/**
 * Ensure data directory exists
 */
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

/**
 * Calculate cosine similarity between two vectors
 * Assumes vectors are already normalized (as our embeddings are)
 */
export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) {
    throw new Error("Vectors must have same dimension");
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  // If vectors are already normalized, we can skip this normalization
  // But we'll keep it for robustness
  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Save embeddings to binary file
 */
export function saveVectors(embeddings: Float32Array[]): void {
  ensureDataDir();

  if (embeddings.length === 0) {
    throw new Error("No embeddings to save");
  }

  // Verify all embeddings have the same dimension
  const dimension = embeddings[0].length;
  for (const emb of embeddings) {
    if (emb.length !== dimension) {
      throw new Error("All embeddings must have the same dimension");
    }
  }

  // Concatenate all embeddings into a single buffer
  const totalSize = embeddings.length * dimension;
  const buffer = new Float32Array(totalSize);

  let offset = 0;
  for (const emb of embeddings) {
    buffer.set(emb, offset);
    offset += dimension;
  }

  // Write to file
  fs.writeFileSync(VECTORS_PATH, Buffer.from(buffer.buffer));

  // Save metadata
  const metadata: VectorMetadata = {
    count: embeddings.length,
    dimension,
    createdAt: new Date().toISOString(),
  };
  fs.writeFileSync(METADATA_PATH, JSON.stringify(metadata, null, 2));

  console.log(`Saved ${embeddings.length} vectors to ${VECTORS_PATH}`);
}

/**
 * Load embeddings from binary file
 */
export function loadVectors(): Float32Array[] {
  if (!fs.existsSync(VECTORS_PATH) || !fs.existsSync(METADATA_PATH)) {
    return [];
  }

  // Load metadata
  const metadata: VectorMetadata = JSON.parse(
    fs.readFileSync(METADATA_PATH, "utf-8")
  );

  // Load binary data
  const buffer = fs.readFileSync(VECTORS_PATH);
  const allVectors = new Float32Array(
    buffer.buffer,
    buffer.byteOffset,
    buffer.length / Float32Array.BYTES_PER_ELEMENT
  );

  // Split into individual vectors
  const embeddings: Float32Array[] = [];
  const { count, dimension } = metadata;

  for (let i = 0; i < count; i++) {
    const start = i * dimension;
    const end = start + dimension;
    embeddings.push(allVectors.slice(start, end));
  }

  console.log(`Loaded ${embeddings.length} vectors from ${VECTORS_PATH}`);
  return embeddings;
}

/**
 * Search for most similar vectors
 */
export function searchSimilar(
  queryEmbedding: Float32Array,
  embeddings: Float32Array[],
  topK: number = 5
): Array<{ index: number; score: number }> {
  if (embeddings.length === 0) {
    return [];
  }

  // Calculate similarity scores
  const scores = embeddings.map((emb, index) => ({
    index,
    score: cosineSimilarity(queryEmbedding, emb),
  }));

  // Sort by score (descending) and take top K
  scores.sort((a, b) => b.score - a.score);

  return scores.slice(0, topK);
}

/**
 * Get vector store stats
 */
export function getVectorStats(): VectorMetadata | null {
  if (!fs.existsSync(METADATA_PATH)) {
    return null;
  }

  return JSON.parse(fs.readFileSync(METADATA_PATH, "utf-8"));
}

/**
 * Clear vector store
 */
export function clearVectors(): void {
  if (fs.existsSync(VECTORS_PATH)) {
    fs.unlinkSync(VECTORS_PATH);
  }
  if (fs.existsSync(METADATA_PATH)) {
    fs.unlinkSync(METADATA_PATH);
  }
  console.log("Vector store cleared");
}
