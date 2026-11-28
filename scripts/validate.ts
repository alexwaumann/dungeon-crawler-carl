/**
 * npm run validate            check every card, then run the spoiler leak check
 * npm run validate -- --self-test   prove the validator catches known-bad cards
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadContent, type LoadOptions } from '../src/lib/content-node';
import { leakCheck, samplePositions } from '../src/lib/leakcheck';
import { buildDataset, viewCard } from '../src/lib/spoilers';

const RED = '\x1b[31m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const DIM = '\x1b[2m';
const RESET = '\x1b[0m';

export function validate(opts: LoadOptions = {}) {
  const res = loadContent(opts);
  const errors = [...res.errors];
  let positions = 0;
  if (errors.length === 0) {
    const ds = buildDataset(res.books, res.cards);
    const pos = samplePositions(ds);
    positions = pos.length;
    errors.push(...leakCheck(ds, pos));
  }
  return { ...res, errors, positions };
}

function main() {
  if (process.argv.includes('--self-test')) return selfTest();
  const res = validate();
  if (res.errors.length) {
    console.error(`${RED}✖ Content check failed (${res.errors.length} problem${res.errors.length === 1 ? '' : 's'}):${RESET}`);
    for (const e of res.errors) console.error(`  ${RED}•${RESET} ${e}`);
    console.error(`${DIM}See CONTENT.md for the card format.${RESET}`);
    process.exit(1);
  }
  const byType = new Map<string, number>();
  res.cards.forEach((c) => byType.set(c.type, (byType.get(c.type) ?? 0) + 1));
  console.log(
    `${GREEN}✔ ${res.cards.length} cards OK${RESET} ${DIM}(${[...byType].map(([t, n]) => `${t} ${n}`).join(', ')}); leak check passed at ${res.positions} reader positions${RESET}`,
  );
  if (res.booksProvisional) console.log(`${YELLOW}! books.json is marked provisional (chapter counts unverified)${RESET}`);
}

// ---------------------------------------------------------------- self-test

function selfTest() {
  const root = process.cwd();
  const good = (id: string, type: string, extra: Record<string, unknown> = {}) => ({
    id,
    name: id.toUpperCase(),
    type,
    firstSeen: { book: 1, chapter: 3 },
    tagline: 'A short tagline.',
    ...extra,
  });
  const cases: { name: string; files: Record<string, unknown>; art?: string[]; expect?: RegExp; reject?: RegExp }[] = [
    { name: 'schema error (unknown field)', files: { 'npc/a': good('a', 'npc', { colour: 'red' }) }, expect: /Unrecognized key|unrecognized/i },
    {
      name: 'tagline word cap',
      files: { 'npc/a': good('a', 'npc', { tagline: 'one two three four five six seven eight nine ten eleven twelve thirteen' }) },
      expect: /tagline is longer than 12 words/,
    },
    {
      name: 'fact word cap',
      files: { 'npc/a': good('a', 'npc', { facts: [{ id: 'f', text: Array(17).fill('word').join(' ') }] }) },
      expect: /fact is longer than 16 words/,
    },
    {
      name: 'too many facts',
      files: { 'npc/a': good('a', 'npc', { facts: Array.from({ length: 7 }, (_, i) => ({ id: `f${i}`, text: 'Short.' })) }) },
      expect: /at most 6 facts/,
    },
    { name: 'duplicate id', files: { 'npc/a': good('a', 'npc'), 'mob/a': good('a', 'mob') }, expect: /duplicate id "a"/ },
    { name: 'id/file mismatch', files: { 'npc/b': good('a', 'npc') }, expect: /must match the file name/ },
    { name: 'type/folder mismatch', files: { 'mob/a': good('a', 'npc') }, expect: /but the file is in the "mob" folder/ },
    {
      name: 'missing link target',
      files: { 'npc/a': good('a', 'npc', { links: [{ to: 'nobody', relation: 'ally' }] }) },
      expect: /points to "nobody", but no card has that id/,
    },
    {
      name: 'fact before firstSeen',
      files: { 'npc/a': good('a', 'npc', { facts: [{ id: 'f', text: 'Too early.', since: { book: 1, chapter: 2 } }] }) },
      expect: /facts\[0\] "f"\.since \(Book 1, Ch\. 2\) is earlier than the card's firstSeen/,
    },
    {
      name: 'chip/alias/image/link before firstSeen',
      files: {
        'npc/a': good('a', 'npc', {
          chips: [{ kind: 'status', value: 'Alive', since: { book: 1, chapter: 1 } }],
          aliases: [{ text: 'Ay', since: { book: 1, chapter: 1 } }],
          images: [{ src: 'a-1.webp', since: { book: 1, chapter: 1 } }],
          links: [{ to: 'b', relation: 'ally', since: { book: 1, chapter: 1 } }],
        }),
        'npc/b': good('b', 'npc'),
      },
      art: ['a-1.webp'],
      expect: /chips\[0\][\s\S]*earlier[\s\S]*aliases\[0\]|aliases\[0\][\s\S]*earlier/,
    },
    {
      name: 'missing image file',
      files: { 'npc/a': good('a', 'npc', { images: [{ src: 'a-1.webp' }] }) },
      expect: /public\/art\/a-1\.webp does not exist/,
    },
    {
      name: 'chapter past end of book',
      files: { 'npc/a': good('a', 'npc', { firstSeen: { book: 1, chapter: 500 } }) },
      expect: /Book 1 only has \d+ chapters/,
    },
    {
      name: 'firstSeen required outside decoders',
      files: { 'npc/a': (({ firstSeen, ...rest }) => rest)(good('a', 'npc')) },
      expect: /firstSeen is required/,
    },
    {
      name: 'danger out of range',
      files: { 'mob/a': good('a', 'mob', { chips: [{ kind: 'danger', value: 9 }] }) },
      expect: /"danger" chip value must be between 1 and 5/,
    },
    {
      // Hidden one-word aliases must not fire on ordinary words that merely contain them,
      // nor on fixed UI vocabulary (chip kinds, relation labels).
      name: 'leak check ignores substrings and UI words',
      files: {
        'system/rules': good('rules', 'system', {
          firstSeen: { book: 1, chapter: 5 },
          aliases: [{ text: 'race' }, { text: 'class' }, { text: 'mana' }, { text: 'ally' }],
        }),
        'npc/b': good('b', 'npc', {
          firstSeen: { book: 1, chapter: 1 },
          tagline: 'Moves with grace and talks to her manager.',
          chips: [{ kind: 'class', value: 'Embraced' }],
          links: [{ to: 'c', relation: 'ally' }],
        }),
        'npc/c': good('c', 'npc', { firstSeen: { book: 1, chapter: 1 } }),
      },
      reject: /LEAK/,
    },
    {
      name: 'leak check catches a later name in an earlier card',
      files: {
        'npc/zorblax': good('zorblax', 'npc', { firstSeen: { book: 1, chapter: 9 } }),
        'npc/b': good('b', 'npc', { firstSeen: { book: 1, chapter: 1 }, facts: [{ id: 'f', text: "Shares a tent with Zorblax's cousin." }] }),
      },
      expect: /LEAK at Book 1, Ch\. 1: zorblax name "ZORBLAX" is visible in card page "b"/,
    },
    {
      name: 'leak check catches a later alias in an earlier card',
      files: {
        'npc/a': good('a', 'npc', { aliases: [{ text: 'the Murder Chicken', since: { book: 1, chapter: 9 } }] }),
        'npc/b': good('b', 'npc', { firstSeen: { book: 1, chapter: 4 }, tagline: 'Afraid of the murder chicken.' }),
      },
      expect: /LEAK at Book 1, Ch\. 4: a alias "the Murder Chicken" is visible in card page "b"/,
    },
    {
      name: "leak check catches a later chip value in the card's own text",
      files: {
        'npc/a': good('a', 'npc', {
          chips: [{ kind: 'status', value: 'Alive' }, { kind: 'status', value: 'Petrified', since: { book: 1, chapter: 9 } }],
          facts: [{ id: 'f', text: 'Ends up petrified in the lobby.' }],
        }),
      },
      expect: /LEAK at Book 1, Ch\. 3: a chip status "Petrified" is visible in card page "a"/,
    },
  ];

  let failed = 0;
  for (const c of cases) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dcc-validate-'));
    const cardsDir = path.join(dir, 'cards');
    const artDir = path.join(dir, 'art');
    fs.mkdirSync(artDir, { recursive: true });
    for (const [p, body] of Object.entries(c.files)) {
      fs.mkdirSync(path.join(cardsDir, path.dirname(p)), { recursive: true });
      fs.writeFileSync(path.join(cardsDir, `${p}.json`), JSON.stringify(body));
    }
    for (const a of c.art ?? []) fs.writeFileSync(path.join(artDir, a), '');
    const res = validate({ root, cardsDir, artDir });
    const all = res.errors.join('\n');
    const ok = (!c.expect || c.expect.test(all)) && (!c.reject || !c.reject.test(all));
    if (!ok) failed++;
    console.log(`${ok ? `${GREEN}✔` : `${RED}✖`}${RESET} ${c.name}${ok ? '' : `\n    got:\n    ${all.replace(/\n/g, '\n    ') || '(no errors)'}`}`);
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // The leak check must catch a view that shows hidden text.
  {
    const res = loadContent();
    const ds = buildDataset(res.books, res.cards);
    const leaky: typeof viewCard = (d, card, a) => {
      const v = viewCard(d, card, a);
      if (v.locked) return v;
      return { ...v, facts: card.facts.map((f) => ({ kind: 'shown' as const, id: f.id, text: f.text })) };
    };
    const errs = leakCheck(ds, samplePositions(ds), leaky);
    const ok = errs.some((e) => e.startsWith('LEAK'));
    if (!ok) failed++;
    console.log(`${ok ? `${GREEN}✔` : `${RED}✖`}${RESET} leak check catches a view that ignores fact spoilers (${errs.length} leaks found)`);
  }
  // …and a view that shows a portrait before its own `since`.
  {
    const res = loadContent();
    const ds = buildDataset(res.books, res.cards);
    const dated = ds.cards.some((c) => c.images.some((i) => i.since));
    const leaky: typeof viewCard = (d, card, a) => {
      const v = viewCard(d, card, a);
      if (v.locked || !card.images.length) return v;
      return { ...v, image: card.images[card.images.length - 1]!.src };
    };
    const errs = dated ? leakCheck(ds, samplePositions(ds), leaky) : ['LEAK (no dated images to test with)'];
    const ok = errs.some((e) => e.startsWith('LEAK') && e.includes(' image '));
    if (!ok) failed++;
    console.log(`${ok ? `${GREEN}✔` : `${RED}✖`}${RESET} leak check catches a view that shows a later image (${errs.length} leaks found)`);
  }
  console.log(failed ? `${RED}${failed} self-test case(s) failed${RESET}` : `${GREEN}validator self-test passed${RESET}`);
  process.exit(failed ? 1 : 0);
}

main();
