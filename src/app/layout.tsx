import React from 'react';
import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/dm-sans';
import '../styles/tailwind.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'ClipTube — Clip & Download YouTube Segments',
  description:
    'Self-hosted, open source tool to clip YouTube videos and save them as MP4, MP3 or GIF.',
  icons: {
    icon: [{ url: '/favicon.ico', type: 'image/x-icon' }],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
