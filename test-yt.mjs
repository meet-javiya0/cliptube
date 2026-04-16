import { Innertube } from 'youtubei.js';
const yt = await Innertube.create();
const info = await yt.getBasicInfo('zMpn9ICagdE');
console.log('Download method exists:', typeof info.download === 'function');
