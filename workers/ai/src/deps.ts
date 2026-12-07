import type { AgentDeps } from './agents/orchestrator';
import type { WorkerConfig } from './config';
import type { Db } from './db';
import { createMockEmbeddings, createOpenAiEmbeddings } from './providers/embeddings';
import { createClaudeLlm, createMockLlm } from './providers/llm';

/** 키가 있으면 실제 공급자, 없으면 결정적 mock. 키 값은 로그에 남기지 않는다. */
export function createDeps(config: WorkerConfig, db: Db): AgentDeps {
  const llm = config.anthropicApiKey
    ? createClaudeLlm({
        apiKey: config.anthropicApiKey,
        models: { small: config.models.small, large: config.models.large },
        prices: { small: config.priceWonPerMTok.small, large: config.priceWonPerMTok.large },
      })
    : createMockLlm();
  const embeddings = config.openaiApiKey
    ? createOpenAiEmbeddings({
        apiKey: config.openaiApiKey,
        model: config.models.embedding,
        priceWonPerMTok: config.priceWonPerMTok.embedding,
      })
    : createMockEmbeddings();
  return {
    db,
    llm,
    embeddings,
    budgetWon: config.monthlyBudgetWon,
    log: (msg, meta) => console.log(msg, meta ?? {}),
  };
}
