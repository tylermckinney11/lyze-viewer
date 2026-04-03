import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import config from './config/env';
import { initializeDatabase } from './db/init';
import { errorHandler } from './middleware/error-handler';
import documentsRouter from './routes/documents';
import chatRouter from './routes/chat';
import modelsRouter from './routes/models';
import searchRouter from './routes/search';
import filesRouter from './routes/files';

const app: Express = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Initialize database
initializeDatabase();

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/documents', documentsRouter);
app.use('/api/chat', chatRouter);
app.use('/api/models', modelsRouter);
app.use('/api/search', searchRouter);
app.use('/api/files', filesRouter);

// 404 handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler (must be last)
app.use(errorHandler);

// Start server
const PORT = config.port;
const HOST = config.host;

app.listen(PORT, HOST, () => {
  console.log(`\n🚀 Server listening on http://${HOST}:${PORT}`);
  console.log(`📡 Connected to Ollama: ${config.ollamaHost}\n`);
});

export default app;
