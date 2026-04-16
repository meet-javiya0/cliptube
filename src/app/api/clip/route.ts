import { NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { readFile, mkdir, rm, access, readdir } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

const execFileAsync = promisify(execFile);

// ── Helper: Download and Trim with yt-dlp ──
async function downloadClipWithYtDlp(
  videoId: string,
  start: number,
  end: number,
  format: 'mp4' | 'mp3',
  outputPath: string
): Promise<void> {
  const url = `https://www.youtube.com/watch?v=${videoId}`;
  
  // Format start/end for yt-dlp (HH:MM:SS or seconds)
  // yt-dlp supports "*SS.SS-SS.SS" for download-sections
  const sectionSpec = `*${start}-${end}`;

  let args: string[] = [];
  
  if (format === 'mp4') {
    args = [
      '--download-sections', sectionSpec,
      '--force-keyframes-at-cuts',
      '-f', 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
      '--merge-output-format', 'mp4',
      '-o', outputPath,
      url
    ];
  } else {
    // MP3
    args = [
      '--download-sections', sectionSpec,
      '--force-keyframes-at-cuts',
      '-f', 'bestaudio/best',
      '--extract-audio',
      '--audio-format', 'mp3',
      '--audio-quality', '0',
      '-o', outputPath.replace('.mp3', '.%(ext)s'), // yt-dlp adds extension
      url
    ];
  }

  console.log(`[clip] Running yt-dlp: yt-dlp ${args.join(' ')}`);
  
  try {
    const { stdout, stderr } = await execFileAsync('yt-dlp', args);
    console.log('[clip] yt-dlp stdout:', stdout);
    if (stderr) console.warn('[clip] yt-dlp stderr:', stderr);
  } catch (err: any) {
    console.error('[clip] yt-dlp error:', err.stderr || err.message);
    throw new Error(`yt-dlp failed: ${err.stderr ? err.stderr.slice(0, 500) : err.message}`);
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const videoId = searchParams.get('videoId');
  const format = searchParams.get('format') as 'mp4' | 'mp3';
  const startParam = searchParams.get('start');
  const endParam = searchParams.get('end');
  const fileName = searchParams.get('fileName') || 'clip';

  if (!videoId || !format || !startParam || !endParam) {
    return NextResponse.json(
      { error: 'Missing required parameters: videoId, format, start, end' },
      { status: 400 }
    );
  }

  const startSeconds = parseFloat(startParam);
  const endSeconds = parseFloat(endParam);

  const jobId = `${Date.now()}-${Math.random().toString(36).substring(7)}`;
  const workDir = join(tmpdir(), `cliptube-${jobId}`);
  const outputPath = join(workDir, `output.${format}`);

  try {
    await mkdir(workDir, { recursive: true });

    console.log(`[clip] Processing ${videoId} (${startSeconds}s to ${endSeconds}s) as ${format}…`);
    
    await downloadClipWithYtDlp(videoId, startSeconds, endSeconds, format, outputPath);

    // Identify the final output file (handled yt-dlp's automatic extension appending)
    let finalPath = outputPath;
    try {
      await access(finalPath);
    } catch {
      // Try with .mp3 or .mp4 if it failed
      finalPath = outputPath + (format === 'mp3' ? '.mp3' : '.mp4');
      try {
        await access(finalPath);
      } catch {
         // Search the directory for any file starting with 'output'
         const files = await readdir(workDir);
         const found = files.find(f => f.startsWith('output'));
         if (found) {
           finalPath = join(workDir, found);
         } else {
           throw new Error('Output file not found after yt-dlp successfully exited.');
         }
      }
    }

    const outputBuf = await readFile(finalPath);
    const outputSize = outputBuf.byteLength;

    return new Response(outputBuf, {
      status: 200,
      headers: {
        'Content-Type': format === 'mp3' ? 'audio/mpeg' : 'video/mp4',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(fileName)}"`,
        'Content-Length': outputSize.toString(),
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    const message = err.message || 'Unknown error';
    console.error('[clip API error]', message);
    if (err.stack) console.error(err.stack);
    
    return NextResponse.json(
      { 
        error: message, 
        details: err.stack ? err.stack.slice(0, 500) : 'No stack trace available'
      }, 
      { status: 500 }
    );
  } finally {
    // Clean up temp directory recursively
    try {
      await rm(workDir, { recursive: true, force: true });
    } catch (cleanupErr) {
      console.error('[clip] Cleanup error:', cleanupErr);
    }
  }
}
