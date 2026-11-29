'use client';

import { SessionProvider } from 'next-auth/react';
import { SWRConfig } from 'swr';
import { swrFetcher } from '@/lib/apiClient';
import Toaster from './Toaster';
import CurrencyProvider from './CurrencyProvider';
import MobileTabBar from './layout/MobileTabBar';
import PostHog from './analytics/PostHog';
import CardViewLoginGate from './auth/CardViewLoginGate';

/** Session, data-fetching and currency context for the whole app, plus global UI outlets. */
export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider refetchOnWindowFocus={false} refetchInterval={15 * 60}>
      <PostHog />
      <CardViewLoginGate />
      <SWRConfig value={{ fetcher: swrFetcher, revalidateOnFocus: false, shouldRetryOnError: false, dedupingInterval: 4000 }}>
        <CurrencyProvider>
          {children}
          <MobileTabBar />
        </CurrencyProvider>
        <Toaster />
      </SWRConfig>
    </SessionProvider>
  );
}
