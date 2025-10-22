/**
 * Optimized BM25 implementation for keyword search
 */

export class BM25 {
  private docs: string[][];
  private docFreq: Map<string, number>;
  private idf: Map<string, number>;
  private avgLen: number;
  private k1 = 1.5;
  private b = 0.75;

  constructor(documents: Array<{ id: number; text: string }>) {
    this.docs = documents.map((d) => tokenize(d.text));
    this.docFreq = new Map();
    this.idf = new Map();

    // Build index
    const N = this.docs.length;
    this.docs.forEach((tokens) => {
      new Set(tokens).forEach((token) => {
        this.docFreq.set(token, (this.docFreq.get(token) || 0) + 1);
      });
    });

    // Calculate IDF
    this.docFreq.forEach((df, term) => {
      this.idf.set(term, Math.log((N - df + 0.5) / (df + 0.5) + 1));
    });

    // Average doc length
    this.avgLen = this.docs.reduce((sum, d) => sum + d.length, 0) / N;
  }

  search(query: string, topK = 10): Array<{ index: number; score: number }> {
    const qTokens = tokenize(query);

    return this.docs
      .map((doc, index) => {
        const tfMap = new Map<string, number>();
        doc.forEach((t) => tfMap.set(t, (tfMap.get(t) || 0) + 1));

        let score = 0;
        for (const qt of qTokens) {
          const tf = tfMap.get(qt) || 0;
          if (tf > 0) {
            const idf = this.idf.get(qt) || 0;
            const norm =
              tf + this.k1 * (1 - this.b + this.b * (doc.length / this.avgLen));
            score += (idf * (tf * (this.k1 + 1))) / norm;
          }
        }
        return { index, score };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

export function createBM25Index(
  chunks: Array<{ id: number; text: string }>
): BM25 {
  return new BM25(chunks);
}
