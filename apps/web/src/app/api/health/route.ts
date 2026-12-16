import { NextResponse } from 'next/server';
import { connectDb, Hackathon, isDbConfigured, User } from '@hackathonfinder/db';
import { isAiEnabled } from '@hackathonfinder/ai';
import { currentAdmin } from '@/server/admin';
import { enabledProviders } from '@/server/auth';
import { mailConfigured } from '@/server/email';
import { storageMode } from '@/server/storage';

// Always run live: the build machine has no database, so a prerendered copy would
// freeze whatever the build saw (usually "db: error") into every response.
export const dynamic = 'force-dynamic';

/**
 * Uptime check: public callers only learn whether the site and database are up. Signed-in admins
 * also see what's connected (AI, email, storage, sign-in providers) and the counts. No secrets.
 */
export async function GET() {
  let db: 'connected' | 'not-configured' | 'error' = 'not-configured';
  let counts: Record<string, number> | undefined;
  if (isDbConfigured()) {
    try {
      await connectDb();
      const [live, pending, students] = await Promise.all([
        Hackathon.countDocuments({ state: 'live' }),
        Hackathon.countDocuments({ state: 'pending' }),
        User.countDocuments({ isSample: false }),
      ]);
      db = 'connected';
      counts = { live, pending, students };
    } catch {
      db = 'error';
    }
  }
  const admin = db === 'connected' ? await currentAdmin().catch(() => null) : null;
  if (!admin) return NextResponse.json({ ok: db === 'connected', db }, { headers: { 'Cache-Control': 'no-store' } });
  return NextResponse.json({
    ok: db === 'connected',
    db,
    counts,
    ai: isAiEnabled(),
    email: mailConfigured(),
    storage: storageMode(),
    signIn: { email: true, ...enabledProviders() },
  });
}
