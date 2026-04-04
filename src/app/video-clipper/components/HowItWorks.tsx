import React from 'react';
import { Link2, Scissors, Download, Music2 } from 'lucide-react';

const STEPS = [
  {
    id: 'step-paste',
    icon: Link2,
    title: 'Paste a YouTube URL',
    description:
      'Supports youtube.com/watch, youtu.be short links, YouTube Shorts, and embed URLs.',
    color: 'text-blue-400',
    bg: 'bg-blue-400/10',
    border: 'border-blue-400/20',
  },
  {
    id: 'step-clip',
    icon: Scissors,
    title: 'Set start & end time',
    description:
      'Enter exact timestamps in HH:MM:SS format or drag the range slider to select your segment.',
    color: 'text-[hsl(var(--primary))]',
    bg: 'bg-[hsl(var(--primary)/0.1)]',
    border: 'border-[hsl(var(--primary)/0.2)]',
  },
  {
    id: 'step-format',
    icon: Music2,
    title: 'Choose MP4 or MP3',
    description:
      'Download the clipped video segment as MP4, or extract just the audio as a high-quality MP3.',
    color: 'text-purple-400',
    bg: 'bg-purple-400/10',
    border: 'border-purple-400/20',
  },
  {
    id: 'step-download',
    icon: Download,
    title: 'Download instantly',
    description:
      'Your clip is processed server-side and delivered as a direct download — no account needed.',
    color: 'text-green-400',
    bg: 'bg-green-400/10',
    border: 'border-green-400/20',
  },
];

export default function HowItWorks() {
  return (
    <div className="max-w-3xl mx-auto animate-slide-up">
      <div className="text-center mb-8">
        <h2 className="text-xl font-semibold text-[hsl(var(--foreground))] mb-1">How it works</h2>
        <p className="text-[hsl(var(--muted-foreground))] text-sm">
          Four steps from YouTube URL to downloaded file
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {STEPS?.map((step, i) => (
          <div
            key={step?.id}
            className={`relative rounded-xl border ${step?.border} ${step?.bg} p-5 flex flex-col gap-3`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-9 h-9 rounded-lg border ${step?.border} flex items-center justify-center shrink-0`}
              >
                <step.icon size={17} className={step?.color} />
              </div>
              <span className="text-[hsl(var(--muted-foreground))] text-xs font-bold tabular-nums">
                0{i + 1}
              </span>
            </div>
            <div>
              <h3 className="text-[hsl(var(--foreground))] font-semibold text-sm mb-1">
                {step?.title}
              </h3>
              <p className="text-[hsl(var(--muted-foreground))] text-xs leading-relaxed">
                {step?.description}
              </p>
            </div>
          </div>
        ))}
      </div>
      {/* Disclaimer */}
      <div className="mt-8 p-4 rounded-xl bg-amber-500/8 border border-amber-500/20 flex items-start gap-3">
        <div className="w-5 h-5 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0 mt-0.5">
          <span className="text-amber-400 text-[11px] font-bold">!</span>
        </div>
        <p className="text-amber-400/80 text-xs leading-relaxed">
          <strong className="text-amber-400">Personal use only.</strong> Downloading YouTube content
          may violate YouTube&apos;s Terms of Service and applicable copyright law. Only clip content
          you own, have permission to use, or that is in the public domain. ClipTube is not
          responsible for misuse.
        </p>
      </div>
    </div>
  );
}