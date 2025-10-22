/**
 * Embedding generation using Xenova/transformers (local, no API calls)
 */

import { pipeline, env } from "@xenova/transformers";

// Configure to use local models
env.allowLocalModels = true;
env.allowRemoteModels = true;

// Cache the pipeline instance
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let embeddingPipeline: any = null;

/**
 * Initialize the embedding pipeline
 * Uses Xenova/all-MiniLM-L6-v2 for local embedding generation
 */
async function getEmbeddingPipeline() {
  if (!embeddingPipeline) {
    console.log("Loading embedding model (Xenova/all-MiniLM-L6-v2)...");
    embeddingPipeline = await pipeline(
      "feature-extraction",
      "Xenova/all-MiniLM-L6-v2"
    );
    console.log("Embedding model loaded successfully");
  }
  return embeddingPipeline;
}

/**
 * Generate embedding for a single text
 * Returns a Float32Array of 384 dimensions
 */
export async function generateEmbedding(text: string): Promise<Float32Array> {
  const pipe = await getEmbeddingPipeline();

  // Generate embedding
  const output = await pipe(text, {
    pooling: "mean",
    normalize: true,
  });

  // Extract the embedding data
  const embedding = output.data;

  // Convert to Float32Array if it isn't already
  if (embedding instanceof Float32Array) {
    return embedding;
  }

  return new Float32Array(embedding);
}

/**
 * Generate embeddings for multiple texts in batch
 * More efficient than calling generateEmbedding multiple times
 */
export async function generateEmbeddings(
  texts: string[]
): Promise<Float32Array[]> {
  const pipe = await getEmbeddingPipeline();

  const embeddings: Float32Array[] = [];

  // Process in batches to avoid memory issues
  const batchSize = 32;

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    console.log(
      `Processing embeddings batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(
        texts.length / batchSize
      )}...`
    );

    for (const text of batch) {
      const output = await pipe(text, {
        pooling: "mean",
        normalize: true,
      });

      const embedding =
        output.data instanceof Float32Array
          ? output.data
          : new Float32Array(output.data);

      embeddings.push(embedding);
    }
  }

  return embeddings;
}

/**
 * Get embedding dimension
 * Xenova/all-MiniLM-L6-v2 produces 384-dimensional embeddings
 */
export const EMBEDDING_DIMENSION = 384;
