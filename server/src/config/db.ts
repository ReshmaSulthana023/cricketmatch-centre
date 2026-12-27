import mongoose from 'mongoose';
import { env } from './env';

let memoryServer: { getUri: () => string; stop: () => Promise<boolean> } | null = null;

export async function connectDB(uri?: string): Promise<void> {
  const targetUri = uri || env.mongodbUri;
  if (mongoose.connection.readyState === 1) return;

  const isLocalDefault =
    !uri &&
    env.nodeEnv === 'development' &&
    (targetUri.includes('localhost') || targetUri.includes('127.0.0.1'));

  try {
    await mongoose.connect(targetUri, {
      serverSelectionTimeoutMS: isLocalDefault ? 3000 : 10000,
    });
    console.log('[DB] Connected to MongoDB');
  } catch (err) {
    if (!isLocalDefault) {
      throw err;
    }

    console.warn(
      '[DB] Local MongoDB is not running at',
      targetUri,
      '— starting in-memory MongoDB for local development (data resets on restart).'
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
