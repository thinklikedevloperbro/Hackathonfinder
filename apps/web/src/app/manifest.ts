import type { MetadataRoute } from 'next';
import { siteConfig } from '@/data/siteConfig';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${siteConfig.name}: every hackathon in one place`,
    short_name: siteConfig.name,
    description: siteConfig.description,
    start_url: '/',
    display: 'standalone',
    background_color: '#0e0d0b',
    theme_color: '#0e0d0b',
    lang: 'en',
    categories: ['education', 'productivity', 'social'],
    // Built from public/brand/hackathonfinder-icon.png by scripts/brand-icons.py. The maskable
    // one keeps the ticket inside Android's safe zone so circle and squircle crops don't clip it.
    icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/brand/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
