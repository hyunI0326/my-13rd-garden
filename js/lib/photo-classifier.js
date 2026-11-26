export function cultivarVerdict(target, embedding, head) {
  if (!head.labels.includes(target)) return 'unavailable';
  if (embedding.length !== head.dimension || !embedding.every(Number.isFinite)) {
    throw new Error('Expected a finite DINOv2 embedding of the declared dimension');
  }
  const norm = Math.hypot(...embedding);
  if (norm === 0) throw new Error('Expected a non-zero DINOv2 embedding');

  const ranking = head.labels.map((id, index) => ({
    id,
    score: head.weights[index].reduce((sum, weight, i) => sum + weight * embedding[i], 0) / norm
      + head.bias[index],
  })).sort((a, b) => b.score - a.score);
  const [first, second] = ranking;
  return first.id === target && first.score >= head.minScore && first.score - second.score >= head.minMargin
    ? 'match' : 'mismatch';
}
