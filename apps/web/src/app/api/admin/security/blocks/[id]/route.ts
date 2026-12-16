import { adminRoute, idParam } from '@/server/admin';
import { removeBlock } from '@/server/security/adminSecurity';

export const DELETE = adminRoute<{ id: string }>(async ({ params, user }) => removeBlock(idParam(params.id, 'That block'), user));
