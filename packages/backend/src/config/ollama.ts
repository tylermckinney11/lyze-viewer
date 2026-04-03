import config from './env';

export const createOllamaClient = () => {
  // Client will be created on-demand based on the configured host
  return {
    host: config.ollamaHost,
  };
};

export const validateOllamaConnection = async (
  ollamaHost: string
): Promise<boolean> => {
  try {
    const response = await fetch(`${ollamaHost}/api/tags`);
    return response.ok;
  } catch {
    return false;
  }
};
