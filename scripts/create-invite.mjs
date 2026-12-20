// Creates a sign-up link from the terminal. Needed once, for the admin's own
// account; after that, invite people from Settings.
//
//   npm run invite                    for ADMIN_EMAIL
//   npm run invite -- ann@example.org for someone else
import crypto from 'node:crypto';
import mongoose from 'mongoose';

const TTL_MS = 7 * 24 * 60 * 60 * 1000; // keep in step with src/lib/invites.ts

const { MONGODB_URI, ADMIN_EMAIL, APP_URL } = process.env;
if (!MONGODB_URI) throw new Error('MONGODB_URI is not set (run through the npm script so .env.local is loaded).');
const email = (process.argv[2] ?? ADMIN_EMAIL ?? '').trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error('Set ADMIN_EMAIL in .env.local, or pass an email address.');
}

await mongoose.connect(MONGODB_URI);
const db = mongoose.connection.db;
try {
  if (await db.collection('users').findOne({ email }, { projection: { _id: 1 } })) {
    console.log(`${email} already has an account - sign in, or use "Forgot your password?".`);
  } else {
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    await db
      .collection('invites')
      .updateOne({ email }, { $set: { tokenHash, expiresAt: new Date(Date.now() + TTL_MS) } }, { upsert: true });
    console.log(`Sign-up link for ${email}, valid for 7 days:`);
    console.log(`${new URL('/register', APP_URL || 'http://localhost:3000')}?token=${token}`);
  }
} finally {
  await mongoose.disconnect();
}
