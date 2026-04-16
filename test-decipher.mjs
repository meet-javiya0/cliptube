import { Innertube, Platform } from 'youtubei.js';

// Test without custom shim first
try {
  const yt = await Innertube.create();
  const info = await yt.getInfo('zMpn9ICagdE');
  const stream = await yt.download('zMpn9ICagdE', { itag: 137 }); // 1080p
  console.log('Download success!');
} catch (err) {
  console.error('Download failed:', err.message);
  if (err.stack) console.error(err.stack);
}
