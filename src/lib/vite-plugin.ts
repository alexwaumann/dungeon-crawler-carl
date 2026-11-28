/**
 * Vite plugin: exposes all cards to the browser as `virtual:dcc-data`.
 *
 * The payload is base64-encoded so card text never sits in the shipped files
 * as plain, greppable text (and never in the HTML/DOM: islands import it).
 * `art` and `sources` stay out of the reader's bundle except `sources`, which
 * the card page credits; `art` is illustrator-only and never shipped.
 */
import path from 'node:path';
import type { Plugin } from 'vite';
import { loadContent } from './content-node';

const ID = 'virtual:dcc-data';
const RESOLVED = '\0' + ID;

export function dccData(): Plugin {
  let root = process.cwd();
  return {
    name: 'dcc-data',
    configResolved(c) {
      root = c.root;
    },
    resolveId(id) {
      return id === ID ? RESOLVED : undefined;
    },
    load(id) {
      if (id !== RESOLVED) return;
      const res = loadContent({ root });
      for (const f of res.files) this.addWatchFile(f);
      this.addWatchFile(path.join(root, 'src/content/books.json'));
      if (res.errors.length) {
        throw new Error(`Content errors (run "npm run validate"):\n  ${res.errors.join('\n  ')}`);
      }
      const cards = res.cards.map(({ art: _art, ...c }) => c);
      const payload = Buffer.from(JSON.stringify({ books: res.books, cards }), 'utf8').toString('base64');
      return `export default ${JSON.stringify(payload)};`;
    },
    handleHotUpdate(ctx) {
      if (ctx.file.includes(`${path.sep}src${path.sep}content${path.sep}`)) {
        const mod = ctx.server.moduleGraph.getModuleById(RESOLVED);
        if (mod) {
          ctx.server.moduleGraph.invalidateModule(mod);
          ctx.server.ws.send({ type: 'full-reload' });
          return [];
        }
      }
    },
  };
}
