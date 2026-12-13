// Builds and serves the local UI preview (mock data, no SharePoint needed).
// Usage: npm run preview            -> http://localhost:4400 (PORT=4401 npm run preview for another port)
//        node preview/build.mjs --once  -> build only
import * as esbuild from 'esbuild';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const locDir = join(here, '../src/copilotComponents/modernSearch/loc');

// The SPFx loc files are AMD modules: evaluate them with a fake define().
const strings = {};
for (const file of readdirSync(locDir).filter((f) => f.endsWith('.js'))) {
  let value;
  new Function('define', readFileSync(join(locDir, file), 'utf8'))((_deps, factory) => (value = factory()));
  strings[file.replace(/\.js$/, '')] = value;
}
mkdirSync(join(here, '.generated'), { recursive: true });
writeFileSync(join(here, '.generated/strings.json'), JSON.stringify(strings, null, 2));

const options = {
  entryPoints: [join(here, 'main.tsx')],
  bundle: true,
  outfile: join(here, 'dist/app.js'),
  jsx: 'transform',
  sourcemap: true,
  define: { 'process.env.NODE_ENV': '"development"' },
  logLevel: 'info'
};

if (process.argv.includes('--once')) {
  await esbuild.build(options);
} else {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: here, port: Number(process.env.PORT) || 4400 });
  console.log(`Preview: http://localhost:${port}`);
}
