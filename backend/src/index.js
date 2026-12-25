import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

import authRoutes from './routes/auth.js';
import studentRoutes from './routes/students.js';
import notificationRoutes from './routes/notifications.js';
import programRoutes from './routes/programs.js';
import userRoutes from './routes/users.js';
import importRoutes from './routes/import.js';
import searchRoutes from './routes/search.js';
import aiRoutes from './routes/ai.js';

dotenv.config();

export const prisma = new PrismaClient();

const app = express();
const PORT = process.env.PORT || 4000;

const clientUrl = process.env.CLIENT_URL;
const allowedLocalOrigins = [/^http:\/\/localhost(?::\d+)?$/, /^http:\/\/127\.0\.0\.1(?::\d+)?$/];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (clientUrl && clientUrl.split(',').map((url) => url.trim()).includes(origin)) {
      return callback(null, true);
    }
    if (allowedLocalOrigins.some((pattern) => pattern.test(origin))) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json());
app.use(morgan('dev'));

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/import', importRoutes);
app.use('/api/programs', programRoutes);
app.use('/api/users', userRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/ai', aiRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});