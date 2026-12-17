// Express app: middleware + route mounting. No DB or server logic here.
const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const { errorHandler } = require('./middleware');

const app = express();

// Allow the React frontend to call this API
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));

// Parse JSON request bodies
app.use(express.json());

// Health check — useful for verifying the server is up
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'hostelmate-backend' });
});

// All feature routes are mounted under /api
app.use('/api', routes);

// 404 for unmatched routes
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Central error handler — must be last
app.use(errorHandler);

module.exports = app;