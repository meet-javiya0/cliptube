import React from 'react';

import { Scissors } from 'lucide-react';

export default function AppHeader() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-[hsl(var(--border))] bg-[hsl(240_10%_4%/0.95)] backdrop-blur-md">
      <div className="w-full max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[hsl(var(--primary))] flex items-center justify-center shadow-lg shadow-red-500/20">
            <Scissors size={16} className="text-white" strokeWidth={2.5} />
          </div>
          <span className="font-semibold text-[15px] tracking-tight text-[hsl(var(--foreground))]">
            ClipTube
          </span>
          <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-[hsl(var(--primary)/0.15)] text-[hsl(var(--primary))] border border-[hsl(var(--primary)/0.3)] uppercase tracking-wider">
            Beta
          </span>
        </div>
        <nav className="flex items-center gap-1">
          <a
            href="/video-clipper"
            className="px-3 py-1.5 rounded-md text-sm font-medium text-[hsl(var(--foreground))] bg-[hsl(var(--muted))] transition-colors duration-150"
          >
            Clipper
          </a>
        </nav>
      </div>
    </header>
  );
}