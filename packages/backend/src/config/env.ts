import dotenv from 'dotenv';

dotenv.config();

interface Config {
  port: number;
  host: string;
  nodeEnv: string;
  ollamaHost: string;
  databasePath: string;
}

const config: Config = {
  port: parseInt(process.env.BACKEND_PORT || '3232'),
  host: process.env.BACKEND_HOST || '0.0.0.0',
  nodeEnv: process.env.NODE_ENV || 'development',
  ollamaHost: process.env.OLLAMA_HOST || 'http://localhost:11434',
  databasePath: process.env.DATABASE_PATH || './data/lyze-viewer.db',
};

export default config;
