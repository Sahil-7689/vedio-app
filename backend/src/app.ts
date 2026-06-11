import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// Route imports
import sessionRoutes from './routes/session-routes';
import taskRoutes from './routes/task-routes';
import syncRoutes from './routes/sync-routes';
import debugRoutes from './routes/debug-routes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS and JSON body parsing
app.use(cors());
app.use(express.json());

// Logger middleware
app.use((req, res, next) => {
  console.log(`[Express API] ${req.method} ${req.path}`);
  next();
});

// Register API Routes
app.use('/sessions', sessionRoutes);
app.use('/', taskRoutes); // Exposes GET /subjects, PATCH /tasks/:id/status, DELETE /tasks/:id
app.use('/sync', syncRoutes);
app.use('/debug', debugRoutes);

// Storage for mock notifications logs
export const mockNotificationLogs: any[] = [];

// Mock notification endpoint (n8n webhook destination)
app.post('/mock-notification', (req: Request, res: Response) => {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    headers: req.headers,
    body: req.body,
  };

  mockNotificationLogs.push(logEntry);
  console.log(`\n======================================================`);
  console.log(`[Mock n8n Notification Alert] Received successfully at ${timestamp}`);
  console.log(JSON.stringify(req.body, null, 2));
  console.log(`======================================================\n`);

  return res.status(200).json({
    success: true,
    message: 'Mock notification received and logged.',
    loggedEntry: logEntry,
  });
});

// Simple root check
app.get('/', (req, res) => {
  res.json({ message: 'Alcovia Sync Backend is active!' });
});

app.listen(PORT, () => {
  console.log(`Alcovia Backend listening on http://localhost:${PORT}`);
  console.log(`Mock n8n Notifications endpoint available at http://localhost:${PORT}/mock-notification`);
});

export default app;
