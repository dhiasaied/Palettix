import { createRequire } from 'node:module';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// package.json and node_modules live in JSON/, so packages are looked up there.
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const { build } = createRequire(new URL('../JSON/package.json', import.meta.url))('esbuild');
// Classic IIFE bundles, so every page also opens by double-click (file://).
const entryPoints = readdirSync('js/src').filter(f => !['lib.js', 'stage.js'].includes(f)).map(f => 'js/src/' + f);
await build({ entryPoints, bundle: true, minify: true, format: 'iife', target: 'es2022', loader: { '.webp': 'dataurl' }, nodePaths: ['JSON/node_modules'], outdir: 'js', logLevel: 'info' });
