// Copies MapLibre's web worker into public/ so the web build serves it.
// Metro bundles maplibre-gl but not the separate worker file it loads at run time,
// which left the browser map blank. Runs after `npm install` / `npm ci`.
const fs = require('fs');
const path = require('path');

const src = require.resolve('maplibre-gl/dist/maplibre-gl-worker.mjs');
const dir = path.join(__dirname, '..', 'public');
fs.mkdirSync(dir, { recursive: true });
fs.copyFileSync(src, path.join(dir, 'maplibre-gl-worker.js'));
