import { existsSync } from 'node:fs';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import react from '@vitejs/plugin-react';
import { build, type Plugin, type ResolvedConfig } from 'vite';

const ROOT_BLOCK = /<div id="root">([\s\S]*?)<\/div>(\s*<\/body>)/;

/**
 * Splits the built page in two, so the landing page is readable without JavaScript:
 *   index.html  served at "/", with the landing page already in the markup
 *   app.html    the empty shell for every other route (vercel.json rewrites, PWA fallback)
 *
 * Runs in writeBundle, before the PWA plugin lists dist/ for its cache in closeBundle.
 */
export function prerenderLanding(): Plugin {
    let config: ResolvedConfig;

    return {
        name: 'itqan:prerender-landing',
        apply: 'build',
        configResolved(resolved) {
            config = resolved;
        },
        async writeBundle() {
            const dist = path.resolve(config.root, config.build.outDir);
            // Inside the project, so the bundle can resolve react from node_modules
            const temp = await mkdtemp(path.join(config.root, 'node_modules', '.itqan-prerender-'));

            try {
                await build({
                    configFile: false,
                    root: config.root,
                    logLevel: 'error',
                    plugins: [react()],
                    build: {
                        ssr: 'src/pages/Landing/prerender.tsx',
                        outDir: temp,
                        copyPublicDir: false,
                        rollupOptions: { output: { entryFileNames: 'prerender.mjs' } },
                    },
                });
                const { render } = await import(pathToFileURL(path.join(temp, 'prerender.mjs')).href);
                const landing: string = render();

                for (const [, asset] of landing.matchAll(/src="(\/[^"]+)"/g)) {
                    if (!existsSync(path.join(dist, asset))) {
                        throw new Error(`Prerendered landing page points to a missing file: ${asset}`);
                    }
                }

                const indexPath = path.join(dist, 'index.html');
                const shell = await readFile(indexPath, 'utf8');
                if (!ROOT_BLOCK.test(shell)) throw new Error('index.html: #root block not found');

                await copyFile(indexPath, path.join(dist, 'app.html'));
                // The loader stays, hidden, for returning users (see .signed-in in index.html)
                await writeFile(indexPath, shell.replace(ROOT_BLOCK, (_, loader: string, end: string) =>
                    `<div id="root"><div data-prerendered>${landing}</div><div data-prerendered-loader>${loader}</div></div>${end}`));
            } finally {
                await rm(temp, { recursive: true, force: true });
            }
        },
    };
}
