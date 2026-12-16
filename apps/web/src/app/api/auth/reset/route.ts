import { z } from 'zod';
import { User } from '@hackathonfinder/db';
import { badRequest, readBody, route } from '@/server/api';
import { guardPublicAuth } from '@/server/security/publicAuth';
import { consumeToken } from '@/server/tokens';
import { hashPassword, passwordProblem } from '@/server/users';

const Body = z.object({ token: z.string().min(10).max(200), password: z.string().max(200) });

export const POST = route(
  async ({ req, ip }) => {
    const { token, password } = await readBody(req, Body);
    await guardPublicAuth({ action: 'reset', ip, path: req.nextUrl.pathname });
    const problem = passwordProblem(password);
    if (problem) throw badRequest(problem, { password: problem });
    const userId = await consumeToken('reset-password', token);
    if (!userId) throw badRequest('This reset link has expired or was already used. Ask for a new one.');
    // Opening the emailed link proves they own the address.
    await User.updateOne(
      { _id: userId },
      // passwordChangedAt ends every existing session, e.g. one opened with the old, leaked password.
      { $set: { passwordHash: await hashPassword(password), emailVerified: new Date(), passwordChangedAt: new Date() } }
    );
    const user = await User.findById(userId).select('email').lean();
    return { ok: true, email: user?.email };
  },
  { auth: 'none' }
);
