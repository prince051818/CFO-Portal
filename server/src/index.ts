import express from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';
import { requireAuth } from './middleware/auth.middleware';

import authRoutes from './routes/auth.routes';
import dashboardRoutes from './routes/dashboard.routes';
import billsRoutes from './routes/bills.routes';
import paymentsRoutes from './routes/payments.routes';
import reportsRoutes from './routes/reports.routes';
import reinvestmentRoutes from './routes/reinvestment.routes';
import importsRoutes from './routes/imports.routes';
import categoriesRoutes from './routes/categories.routes';
import accountsRoutes from './routes/accounts.routes';
import budgetsRoutes from './routes/budgets.routes';
import auditRoutes from './routes/audit.routes';
import settingsRoutes from './routes/settings.routes';
import attachmentsRoutes from './routes/attachments.routes';
import databaseRoutes from './routes/database.routes';

dotenv.config();

export const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Apply Authentication & RBAC to all /api routes
app.use('/api', requireAuth);

// Mount API Route Handlers
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/bills', billsRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/reinvestment', reinvestmentRoutes);
app.use('/api/imports', importsRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/accounts', accountsRoutes);
app.use('/api/budgets', budgetsRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/attachments', attachmentsRoutes);
app.use('/api/database', databaseRoutes);

// Health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'healthy',
    system: 'UpVolt CFO Portal',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Serve static frontend build if present
const clientDist = path.join(process.cwd(), 'dist');
app.use(express.static(clientDist));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  const indexPath = path.join(clientDist, 'index.html');
  if (require('fs').existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.send('UpVolt CFO Portal API is running on port 5000. Start Vite dev server on port 3000 (npm run dev:client) for development.');
  }
});

// Global Error Handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[SERVER ERROR]:', err);
  res.status(err.status || 500).json({
    error: err.message || 'An internal server error occurred.'
  });
});

// Start Server if not imported by test runner
if (process.env.NODE_ENV !== 'test') {
  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`=======================================================`);
    console.log(`  UpVolt CFO Portal Server running on http://localhost:${PORT}`);
    console.log(`  Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`  Database: SQLite (STRICT Foreign Keys Enabled)`);
    console.log(`=======================================================`);
  });
}
