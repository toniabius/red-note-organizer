import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initializeDatabase, runMigrations, isDatabaseHealthy } from './database';
import { apiRouter } from './routes';
import { errorHandler, requestIdMiddleware } from './middleware/errorHandler';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(requestIdMiddleware);

// API routes
app.use('/api', apiRouter);

// Health check endpoint
app.get('/health', async (req, res) => {
  const dbHealthy = await isDatabaseHealthy();
  res.json({ 
    status: dbHealthy ? 'OK' : 'ERROR',
    database: dbHealthy ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString() 
  });
});

// Error handling middleware (must be last)
app.use(errorHandler);

// Initialize database and start server
async function startServer() {
  try {
    console.log('Initializing database...');
    await initializeDatabase();
    await runMigrations();
    console.log('Database initialized successfully');

    app.listen(PORT, () => {
      console.log(`Red Note Organizer API server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

export default app;