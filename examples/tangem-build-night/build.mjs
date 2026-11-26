import { build } from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '../..');
const WEB = join(REPO, 'apps/web');
const SHARED = join(REPO, 'packages/shared');
const DIST = join(HERE, 'dist');

const alias = { '@': WEB, '@diversifi/shared': SHARED };
const require = createRequire(join(HERE, 'package.json'));

export async function buildAll() {
  mkdirSync(DIST, { recursive: true });

  const NM = join(HERE, 'node_modules');
  const common = {
    bundle: true,
    jsx: 'automatic',
    alias,
    nodePaths: [NM],
    loader: { '.mjs': 'js', '.ts': 'ts', '.tsx': 'tsx' },
    logLevel: 'warning',
  };

  await build({
    ...common,
    entryPoints: [join(HERE, 'src/server.tsx')],
    outfile: join(DIST, 'server.mjs'),
    format: 'esm',
    platform: 'node',
    // npm deps stay as imports — Node resolves them from this example's own
    // node_modules, so CJS internals (react-dom/server's require('util'))
    // keep working. Aliased repo sources still bundle.
    packages: 'external',
  });

  await build({
    ...common,
    entryPoints: [join(HERE, 'src/client.tsx')],
    outfile: join(DIST, 'client.js'),
    format: 'iife',
    platform: 'browser',
    minify: true,
    // Bundled config modules read process.env at top level; browser has none.
    inject: [join(HERE, 'process-shim.mjs')],
    // One React family, pinned to this example's own installs — safe under
    // hoisted monorepo layouts too.
    alias: {
      ...alias,
      react: join(NM, 'react'),
      'react-dom': join(NM, 'react-dom'),
      'framer-motion': join(NM, 'framer-motion'),
    },
  });

  // Compile the real globals.css (tokens inlined) with the app's own
  // Tailwind config; content covers the example plus the shared components
  // it mounts, so utilities used by InstrumentShell/StageBands resolve.
  const tailwindConfig = require(join(WEB, 'tailwind.config.js'));
  tailwindConfig.content = [
    join(HERE, 'src/**/*.{ts,tsx}'),
    join(WEB, 'components/shared/InstrumentShell.tsx'),
    join(WEB, 'components/shared/StageBands.tsx'),
    join(WEB, 'components/shared/GuardianMascot.tsx'),
    join(WEB, 'components/shared/DataFreshnessIndicator.tsx'),
    join(WEB, 'components/shared/StatusBadge.tsx'),
    join(WEB, 'hooks/use-count-up.ts'),
  ];
  const globals = readFileSync(join(WEB, 'styles/globals.css'), 'utf8');
  const tokens = readFileSync(join(WEB, 'styles/tokens.css'), 'utf8');
  const input = globals.replace('@import "./tokens.css";', tokens);
  const result = await postcss([tailwindcss(tailwindConfig)]).process(input, {
    from: join(WEB, 'styles/globals.css'),
    to: join(DIST, 'app.css'),
  });

  // Local Inter (no runtime external fonts): one Latin variable woff2.
  const fontPath = require.resolve(
    '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  );
  const font = readFileSync(fontPath);
  writeFileSync(join(DIST, 'inter.woff2'), font);
  const fontCss = `@font-face{font-family:Inter;src:url('/inter.woff2') format('woff2');font-weight:100 900;font-style:normal;font-display:swap} :root{--font-sans:Inter,ui-sans-serif,system-ui,sans-serif} body{font-family:var(--font-sans)}\n`;
  writeFileSync(join(DIST, 'app.css'), result.css + fontCss);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await buildAll();
  console.log('built examples/tangem-build-night/dist');
}
