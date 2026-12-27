import mongoose from 'mongoose';
import { env } from './env';

let memoryServer: { getUri: () => string; stop: () => Promise<boolean> } | null = null;

export async function connectDB(uri?: string): Promise<void> {
  const targetUri = uri || env.mongodbUri;
  if (mongoose.connection.readyState === 1) return;

  const canFallbackInMemory = !uri && env.nodeEnv === 'development';

  try {
    await mongoose.connect(targetUri, {
      serverSelectionTimeoutMS: targetUri.includes('localhost') || targetUri.includes('127.0.0.1') ? 3000 : 8000,
    });
    console.log('[DB] Connected to MongoDB');
  } catch (err) {
    if (!canFallbackInMemory) {
      throw err;
    }

    const reason = err instanceof Error ? err.message : String(err);
    console.warn(
      `[DB] Could not connect to MongoDB (${reason}) — starting in-memory MongoDB for local development (data resets on restart). Update MONGODB_URI in .env to persist to Atlas.`
    );
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    await mongoose.connect(memoryServer.getUri());
    console.log('[DB] Connected to in-memory MongoDB');
  }
}

export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
