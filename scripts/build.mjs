import { cp, mkdir, rm } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('index.html', 'dist/index.html');
await cp('src', 'dist/src', { recursive: true });
await cp('public', 'dist/public', {
  recursive: true,
  filter: (path) => !path.endsWith('/WooriArtHall.glb') && !path.endsWith('/woori_glb.zip'),
});
console.log('Built SoundFit static site in dist/ (large GLB is served from public Vercel Blob storage).');
