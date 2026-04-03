import config from '../config/env';

interface OllamaGenerateResponse {
  response: string;
}

const getHost = (override?: string) =>
  override?.trim() || config.ollamaHost;

export const listOllamaModels = async (hostOverride?: string): Promise<string[]> => {
  const host = getHost(hostOverride);
  const res = await fetch(`${host}/api/tags`);
  if (!res.ok) {
    throw new Error(`Failed to fetch models from Ollama at ${host} (${res.status})`);
  }

  const data = (await res.json()) as { models?: Array<{ name?: string }> };
  return (data.models || []).map((m) => m.name).filter((name): name is string => Boolean(name));
};

export const resolveModelName = async (requestedModel: string, hostOverride?: string): Promise<string> => {
  const models = await listOllamaModels(hostOverride);
  if (models.length === 0) {
    throw new Error('No Ollama models are available. Pull a model first.');
  }

  if (requestedModel && models.includes(requestedModel)) {
    return requestedModel;
  }

  return models[0];
};

export const generateWithOllama = async (
  model: string,
  prompt: string,
  hostOverride?: string,
  timeoutMs = 300_000,
): Promise<string> => {
  const host = getHost(hostOverride);
  const resolvedModel = await resolveModelName(model, hostOverride);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${host}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: resolvedModel,
        prompt,
        stream: false,
        options: { num_ctx: 32768 },
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Ollama generate failed (${res.status})`);
    }

    const data = (await res.json()) as OllamaGenerateResponse;
    return data.response || '';
  } finally {
    clearTimeout(timer);
  }
};
