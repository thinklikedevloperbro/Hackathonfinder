'use client';

import { useSession } from 'next-auth/react';

/**
 * The session status, except that refreshing a signed-in session still counts as signed in.
 * next-auth's update() (called after a profile change, e.g. a new photo) reports "loading" while it
 * keeps the session; pages that fell back to their loading state then dropped any form left open.
 */
export function useAuthStatus(): 'authenticated' | 'unauthenticated' | 'loading' {
  const { data, status } = useSession();
  // Read before checking `status`: next-auth's types say there's no session while "loading", but
  // during update() the old one is still here.
  const hasUser = Boolean(data?.user);
  return status === 'loading' && hasUser ? 'authenticated' : status;
}
