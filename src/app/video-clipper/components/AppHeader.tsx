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
        </div>
        <a
          href="https://github.com/meet-javiya0/cliptube"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          GitHub
        </a>
      </div>
    </header>
  );
}
