/**
 * Optimized score fusion and reranking for hybrid search
 */

export interface SearchResult {
  index: number;
  bm25Score: number;
  semanticScore: number;
}

export function rerank(
  results: SearchResult[],
  bm25Weight = 0.4,
  semanticWeight = 0.6
): Array<SearchResult & { fusedScore: number }> {
  // Normalize scores
  const maxBM25 = Math.max(...results.map((r) => r.bm25Score), 1e-10);
  const maxSem = Math.max(...results.map((r) => r.semanticScore), 1e-10);

  return results
    .map((r) => ({
      ...r,
      fusedScore:
        (r.bm25Score / maxBM25) * bm25Weight +
        (r.semanticScore / maxSem) * semanticWeight,
    }))
    .sort((a, b) => b.fusedScore - a.fusedScore);
}

export function mergeResults(
  bm25Results: Array<{ index: number; score: number }>,
  semanticResults: Array<{ index: number; score: number }>,
  topK = 20
): SearchResult[] {
  const indices = new Set(
    [...bm25Results, ...semanticResults].map((r) => r.index)
  );
  const bm25Map = new Map(bm25Results.map((r) => [r.index, r.score]));
  const semMap = new Map(semanticResults.map((r) => [r.index, r.score]));

  return Array.from(indices)
    .map((index) => ({
      index,
      bm25Score: bm25Map.get(index) || 0,
      semanticScore: semMap.get(index) || 0,
    }))
    .sort(
      (a, b) => b.bm25Score + b.semanticScore - (a.bm25Score + a.semanticScore)
    )
    .slice(0, topK);
}
