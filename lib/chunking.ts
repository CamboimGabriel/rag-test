/**
 * Text chunking utilities for RAG
 */

export interface Chunk {
  text: string;
  page: number;
  chunkIndex: number;
  tokenCount: number;
}

/**
 * Simple tokenizer that approximates token count
 * (rough estimate: ~0.75 tokens per word for English text)
 */
export function estimateTokenCount(text: string): number {
  // Split on whitespace and punctuation
  const words = text.match(/\b\w+\b/g) || [];
  return Math.ceil(words.length * 0.75);
}

/**
 * Chunk text by character count with overlap
 */
export function chunkText(
  text: string,
  chunkSize: number = 500,
  overlap: number = 100
): string[] {
  const chunks: string[] = [];
  let start = 0;

  // Safety: ensure overlap is less than chunkSize
  const safeOverlap = Math.min(overlap, Math.floor(chunkSize * 0.8));

  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    let chunk = text.slice(start, end);

    // Try to break at sentence boundaries
    if (end < text.length) {
      const lastPeriod = chunk.lastIndexOf(". ");
      const lastNewline = chunk.lastIndexOf("\n");
      const breakPoint = Math.max(lastPeriod, lastNewline);

      if (breakPoint > chunk.length / 2) {
        chunk = chunk.slice(0, breakPoint + 1);
      }
    }

    const trimmedChunk = chunk.trim();
    if (trimmedChunk.length > 0) {
      chunks.push(trimmedChunk);
    }

    // Ensure we always advance - use the larger of (chunk length - overlap) or a minimum step
    const step = Math.max(chunk.length - safeOverlap, 1);
    start += step;

    // Safety check: if we're not making progress, break
    if (step === 0 || chunks.length > 10000) {
      console.warn(
        "Chunking stopped: possible infinite loop or too many chunks"
      );
      break;
    }
  }

  return chunks;
}

/**
 * Process PDF pages into chunks with metadata
 */
export function processPages(
  pages: { page: number; text: string }[],
  chunkSize: number = 500,
  overlap: number = 100
): Chunk[] {
  const allChunks: Chunk[] = [];
  let globalChunkIndex = 0;

  for (const { page, text } of pages) {
    const textChunks = chunkText(text, chunkSize, overlap);

    for (const chunk of textChunks) {
      allChunks.push({
        text: chunk,
        page,
        chunkIndex: globalChunkIndex++,
        tokenCount: estimateTokenCount(chunk),
      });
    }
  }

  return allChunks;
}
