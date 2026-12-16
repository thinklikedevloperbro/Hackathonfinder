import { adminRoute, idParam } from '@/server/admin';
import { deletePending } from '@/server/security/adminSecurity';

/** Discards a pending sign-up (its code stops working). Recorded in the audit log. */
export const DELETE = adminRoute<{ id: string }>(async ({ params, user }) => deletePending(idParam(params.id, 'That pending sign-up'), user));
