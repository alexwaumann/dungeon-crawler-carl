/**
 * npm run format   rewrite every card with the canonical key order and layout
 * (small objects such as `since`, chips and facts on one line). Content is unchanged.
 */
import fs from 'node:fs';
import path from 'node:path';
import { formatCard } from './card-format';

const dir = path.join(process.cwd(), 'src/content/cards');
let n = 0;
for (const type of fs.readdirSync(dir)) {
  const td = path.join(dir, type);
  if (!fs.statSync(td).isDirectory()) continue;
  for (const f of fs.readdirSync(td).filter((x) => x.endsWith('.json'))) {
    const p = path.join(td, f);
    const before = fs.readFileSync(p, 'utf8');
    const after = formatCard(JSON.parse(before));
    if (after !== before) {
      fs.writeFileSync(p, after);
      n++;
    }
  }
}
console.log(`formatted ${n} card file(s)`);
