import * as esbuild from 'esbuild';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { copyFileSync, mkdirSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const isProduction = process.env.NODE_ENV === 'production';

const nodeExternals = [
  'fs', 'path', 'os', 'child_process', 'readline', 'stream',
  'util', 'events', 'buffer', 'crypto', 'http', 'https',
  'url', 'querystring', 'zlib', 'assert', 'domain',
  'punycode', 'string_decoder', 'tls', 'dgram', 'net',
  'v8', 'vm', 'perf_hooks'
];

const commonOptions = {
  platform: 'node',
  target: 'node20',
  bundle: true,
  sourcemap: true,
  minify: isProduction,
  external: nodeExternals,
};

const cjsOptions = {
  ...commonOptions,
  format: 'cjs',
  outExtension: { '.js': '.cjs' },
};

const esmOptions = {
  ...commonOptions,
  format: 'esm',
};

// ===== CLI Builds (unchanged) =====
await esbuild.build({
  ...cjsOptions,
  entryPoints: [resolve(__dirname, 'src/index.ts')],
  outfile: resolve(__dirname, 'dist/cli.cjs'),
});

await esbuild.build({
  ...esmOptions,
  entryPoints: [resolve(__dirname, 'src/index.ts')],
  outfile: resolve(__dirname, 'dist/index.js'),
});

console.log('CLI build complete: dist/cli.cjs and dist/index.js');

// ===== Electron Main Process =====
await esbuild.build({
  ...commonOptions,
  format: 'cjs',
  entryPoints: [resolve(__dirname, 'src/electron/main.ts')],
  outfile: resolve(__dirname, 'dist/electron/main.cjs'),
  external: [...nodeExternals, 'electron'],
});

console.log('Electron main build complete: dist/electron/main.cjs');

// ===== Electron Preload Script =====
await esbuild.build({
  ...commonOptions,
  format: 'cjs',
  entryPoints: [resolve(__dirname, 'src/electron/preload.ts')],
  outfile: resolve(__dirname, 'dist/electron/preload.cjs'),
  external: [...nodeExternals, 'electron'],
});

console.log('Electron preload build complete: dist/electron/preload.cjs');

// ===== React Renderer =====
await esbuild.build({
  platform: 'browser',
  target: 'chrome120',
  bundle: true,
  sourcemap: true,
  minify: isProduction,
  format: 'esm',
  jsx: 'automatic',
  entryPoints: [resolve(__dirname, 'src/gui/main.tsx')],
  outfile: resolve(__dirname, 'dist/gui/bundle.js'),
  loader: { '.css': 'css', '.png': 'dataurl' },
  absWorkingDir: __dirname,
  nodePaths: [resolve(__dirname, 'node_modules')],
  define: {
    'process.env.NODE_ENV': isProduction ? '"production"' : '"development"',
  },
});

console.log('React renderer build complete: dist/gui/bundle.js');

// ===== Copy HTML and assets to dist =====
mkdirSync(resolve(__dirname, 'dist/gui'), { recursive: true });
copyFileSync(
  resolve(__dirname, 'src/gui/index.html'),
  resolve(__dirname, 'dist/gui/index.html')
);

// Copy icon to dist/gui
copyFileSync(
  resolve(__dirname, 'app_icon.png'),
  resolve(__dirname, 'dist/gui/app_icon.png')
);

console.log('Copied index.html to dist/gui/');
console.log('Build complete!');
console.log('Build complete!');