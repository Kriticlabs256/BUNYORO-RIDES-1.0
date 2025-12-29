import express from 'express';
import dotenv from 'dotenv';
import { initializeDb } from './db';
import authRoutes from './routes/auth';
import { authMiddleware } from './middleware';

dotenv.config();

export const createApp = () => {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'bunyoro-rides-backend' });
  });

  app.get('/api', (_req, res) => {
    res.json({ message: 'BUNYORO RIDES backend API' });
  });

  // Auth routes (public)
  app.use('/auth', authRoutes);

  // Protected route example
  app.get('/api/profile', authMiddleware, (req, res) => {
    res.json({ message: 'Your profile', user: req.user });
  });

  return app;
};

if (process.env.NODE_ENV !== 'test') {
  const port = process.env.PORT || 4000;
  const app = createApp();

  // Initialize database
  initializeDb().catch(console.error);

  app.listen(port, () => {
    console.log(`BUNYORO RIDES backend listening on ${port}`);
  });
}
