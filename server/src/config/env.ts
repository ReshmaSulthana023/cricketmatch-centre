import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

export const env = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/krikbuzz-live',
  jwtSecret: process.env.JWT_SECRET || 'dev_jwt_secret_change_in_production_32chars',
  groqApiKey: process.env.GROQ_API_KEY || '',
  aiModel: process.env.AI_MODEL || 'llama-3.1-8b-instant',
  redisUrl: process.env.REDIS_URL || '',
  adminEmail: process.env.ADMIN_EMAIL || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  adminName: process.env.ADMIN_NAME || 'Match Admin',
  disableSimulator: process.env.DISABLE_SIMULATOR === 'true',
  cricketApiKey: process.env.CRICKET_API_KEY || '',
  cricketApiUrl: process.env.CRICKET_API_URL || 'https://api.cricapi.com/v1',
  sportmonksApiToken: process.env.SPORTMONKS_API_TOKEN || '',
  sportmonksApiUrl: process.env.SPORTMONKS_API_URL || 'https://cricket.sportmonks.com/api/v2.0',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: parseInt(process.env.SMTP_PORT || '587', 10),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || 'Krikbuzz Live <no-reply@krikbuzz.live>',
};
