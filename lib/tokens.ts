export type TokenCounts = {
  inputTokens?: number;
  outputTokens?: number;
  reasoningTokens?: number;
  cachedInputTokens?: number;
  totalTokens?: number;
};

export function tokenRecord(
  model: string,
  kind: string,
  ms: number,
  counts?: TokenCounts,
) {
  const {
    inputTokens,
    outputTokens,
    reasoningTokens,
    cachedInputTokens,
    totalTokens,
  } = counts ?? {};
  return {
    model,
    kind,
    ms,
    inputTokens,
    outputTokens,
    reasoningTokens,
    cachedInputTokens,
    // Reasoning and cache reads can already be included in the reported total.
    totalTokens: totalTokens ?? null,
  };
}

export type TokenRecord = ReturnType<typeof tokenRecord>;
export function addUsage(
  previous: { calls: number; tokens: number; unknown: number } | undefined,
  record: TokenRecord,
) {
  return {
    calls: (previous?.calls ?? 0) + 1,
    tokens: (previous?.tokens ?? 0) + (record.totalTokens ?? 0),
    unknown: (previous?.unknown ?? 0) + Number(record.totalTokens == null),
  };
}
