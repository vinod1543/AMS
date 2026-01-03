import dotenv from 'dotenv';
import app from './app.js';
import { connectDB } from './config/database.js';
import { initAgenda } from './jobs/agenda.js';

dotenv.config();

const PORT = process.env.PORT || 5000;

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err);
  process.exit(1);
});

async function main() {
  await connectDB();
  await initAgenda();
  const server = app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
  
  // Graceful shutdown
  process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully');
    server.close(() => {
      process.exit(0);
    });
  });
}

main().catch((err) => {
  console.error('Fatal startup error', err);
  process.exit(1);
});
