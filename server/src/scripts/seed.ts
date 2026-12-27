import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db';
import { env } from '../config/env';
import { User } from '../models/User';
import { matchSimulator } from '../simulator/matchSimulator';

async function seed() {
  await connectDB();

  await matchSimulator.ensureDemoMatch();
  console.log('[Seed] Ensured demo match exists');

  const adminEmail = (env.adminEmail || 'admin@krikbuzz.live').toLowerCase();
  const adminPassword = env.adminPassword || 'admin12345';
  const adminName = env.adminName || 'Match Admin';

  const existing = await User.findOne({ email: adminEmail });
  if (existing) {
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      await existing.save();
      console.log(`[Seed] Promoted ${adminEmail} to admin`);
    } else {
      console.log(`[Seed] Admin user ${adminEmail} already exists`);
    }
  } else {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await User.create({
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: 'admin',
    });
    console.log(`[Seed] Created admin user: ${adminEmail}`);
  }

  await disconnectDB();
}

seed().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
