import mongoose from 'mongoose';
import { env } from './env';

export async function connectDB(uri?: string): Promise<void> {
  const targetUri = uri || env.mongodbUri;
  if (mongoose.connection.readyState === 1) return;

  await mongoose.connect(targetUri, {
    serverSelectionTimeoutMS: 10000,
  });
  console.log('[DB] Connected to MongoDB');
}

export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
