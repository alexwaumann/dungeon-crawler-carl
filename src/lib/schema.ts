/**
 * The card format. This file is the single source of truth for what a card
 * may contain; CONTENT.md documents the same rules for humans.
 *
 * Shared by the validator (Node), the build (Vite plugin) and the browser.
 */
import { z } from 'zod';

// ---------------------------------------------------------------- vocabulary

export const CARD_TYPES = ['crawler', 'npc', 'mob', 'place', 'item', 'faction', 'system', 'decoder'] as const;
export type CardType = (typeof CARD_TYPES)[number];

/** Chip kinds. `number` kinds take an integer value; the rest take short text. */
export const CHIP_KINDS = {
  species: { label: 'Species', number: false },
  class: { label: 'Class', number: false },
  role: { label: 'Role', number: false },
  status: { label: 'Status', number: false },
  level: { label: 'Level', number: true, min: 1, max: 999 },
  floor: { label: 'Floor', number: true, min: 1, max: 18 },
  allegiance: { label: 'Side', number: false },
  danger: { label: 'Danger', number: true, min: 1, max: 5 },
  rarity: { label: 'Rarity', number: false },
  owner: { label: 'Owner', number: false },
  theme: { label: 'Theme', number: false },
} as const;
export type ChipKind = keyof typeof CHIP_KINDS;
export const CHIP_KIND_NAMES = Object.keys(CHIP_KINDS) as ChipKind[];

/**
 * Link relations, written from the point of view of the card that holds the
 * link ("A <relation> B"). `out` is the label shown on A, `in` the label shown
 * on B (backlinks are derived automatically, never write both directions).
 */
export const RELATIONS = {
  ally: { out: 'Ally', in: 'Ally' },
  enemy: { out: 'Enemy', in: 'Enemy' },
  family: { out: 'Family', in: 'Family' },
  party: { out: 'Party', in: 'Party' },
  pet: { out: 'Pet', in: 'Pet of' },
  'guide-of': { out: 'Guide to', in: 'Guide' },
  'member-of': { out: 'Member of', in: 'Member' },
  leads: { out: 'Leads', in: 'Led by' },
  runs: { out: 'Runs', in: 'Run by' },
  owns: { out: 'Owns', in: 'Owned by' },
  'located-in': { out: 'Found in', in: 'Contains' },
  'sponsor-of': { out: 'Sponsors', in: 'Sponsor' },
  'boss-of': { out: 'Boss of', in: 'Boss' },
  'variant-of': { out: 'Variant of', in: 'Variant' },
  'see-also': { out: 'See also', in: 'See also' },
} as const;
export type Relation = keyof typeof RELATIONS;
export const RELATION_NAMES = Object.keys(RELATIONS) as Relation[];

// ---------------------------------------------------------------- caps

export const CAPS = {
  nameChars: 40,
  nameWords: 6,
  sayChars: 32,
  taglineWords: 12,
  taglineChars: 90,
  introWords: 14,
  introChars: 100,
  aliasChars: 40,
  aliases: 12,
  images: 6,
  artWords: 80,
  chipValueChars: 24,
  chipValueWords: 3,
  chips: 10,
  facts: 6,
  factWords: 16,
  factChars: 120,
  links: 16,
  sources: 6,
} as const;

export const IMAGE_EXTENSIONS = ['webp', 'avif', 'png', 'jpg', 'jpeg'] as const;

// ---------------------------------------------------------------- helpers

export const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const text = (field: string, maxChars: number, maxWords?: number) =>
  z
    .string()
    .trim()
    .min(1, `${field} must not be empty`)
    .max(maxChars, `${field} is longer than ${maxChars} characters`)
    .refine((s) => maxWords === undefined || wordCount(s) <= maxWords, {
      message: `${field} is longer than ${maxWords} words`,
    });

// ---------------------------------------------------------------- schema

/** A spoiler position. No `chapter` = "not safe until that whole book is finished". */
export const SinceSchema = z
  .object({
    book: z.number().int().min(1),
    chapter: z.number().int().min(1).optional(),
  })
  .strict();
export type Since = z.infer<typeof SinceSchema>;

export const AliasSchema = z
  .object({ text: text('alias', CAPS.aliasChars), since: SinceSchema.optional() })
  .strict();

export const ImageSchema = z
  .object({
    src: z
      .string()
      .regex(
        new RegExp(`^[a-z0-9-]+-\\d+\\.(${IMAGE_EXTENSIONS.join('|')})$`),
        'image src must be a bare file name like "carl-1.webp" (file lives in public/art/)',
      ),
    since: SinceSchema.optional(),
  })
  .strict();

export const ChipSchema = z
  .object({
    kind: z.enum(CHIP_KIND_NAMES as [ChipKind, ...ChipKind[]]),
    value: z.union([z.string(), z.number()]),
    since: SinceSchema.optional(),
  })
  .strict()
  .superRefine((chip, ctx) => {
    const spec = CHIP_KINDS[chip.kind];
    if (spec.number) {
      if (typeof chip.value !== 'number' || !Number.isInteger(chip.value)) {
        ctx.addIssue({ code: 'custom', path: ['value'], message: `"${chip.kind}" chip value must be a whole number` });
      } else if (chip.value < spec.min || chip.value > spec.max) {
        ctx.addIssue({
          code: 'custom',
          path: ['value'],
          message: `"${chip.kind}" chip value must be between ${spec.min} and ${spec.max}`,
        });
      }
    } else {
      if (typeof chip.value !== 'string' || !chip.value.trim()) {
        ctx.addIssue({ code: 'custom', path: ['value'], message: `"${chip.kind}" chip value must be text` });
      } else if (chip.value.length > CAPS.chipValueChars || wordCount(chip.value) > CAPS.chipValueWords) {
        ctx.addIssue({
          code: 'custom',
          path: ['value'],
          message: `chip value is longer than ${CAPS.chipValueWords} words / ${CAPS.chipValueChars} characters`,
        });
      }
    }
  });

export const FactSchema = z
  .object({
    id: z.string().regex(KEBAB, 'fact id must be kebab-case'),
    text: text('fact', CAPS.factChars, CAPS.factWords),
    since: SinceSchema.optional(),
  })
  .strict();

export const LinkSchema = z
  .object({
    to: z.string().regex(KEBAB, 'link "to" must be a card id (kebab-case)'),
    relation: z.enum(RELATION_NAMES as [Relation, ...Relation[]]),
    since: SinceSchema.optional(),
  })
  .strict();

export const CardSchema = z
  .object({
    id: z.string().regex(KEBAB, 'id must be kebab-case (a-z, 0-9, hyphens)'),
    name: text('name', CAPS.nameChars, CAPS.nameWords),
    say: text('say', CAPS.sayChars).optional(),
    type: z.enum(CARD_TYPES),
    firstSeen: SinceSchema.optional(),
    tagline: text('tagline', CAPS.taglineChars, CAPS.taglineWords),
    /** Who or what this is, as the book puts it the first time the name comes up. Nothing later. */
    intro: text('intro', CAPS.introChars, CAPS.introWords).optional(),
    /** `false` = the first picture shows more than the intro line says, so an introduction goes without it. */
    introPicture: z.boolean().optional(),
    aliases: z.array(AliasSchema).max(CAPS.aliases).default([]),
    images: z.array(ImageSchema).max(CAPS.images).default([]),
    art: z
      .string()
      .refine((s) => wordCount(s) <= CAPS.artWords, `art is longer than ${CAPS.artWords} words`)
      .optional(),
    chips: z.array(ChipSchema).max(CAPS.chips, `at most ${CAPS.chips} chips`).default([]),
    facts: z.array(FactSchema).max(CAPS.facts, `at most ${CAPS.facts} facts`).default([]),
    links: z.array(LinkSchema).max(CAPS.links, `at most ${CAPS.links} links`).default([]),
    sources: z.array(z.url({ protocol: /^https$/ })).max(CAPS.sources).default([]),
  })
  .strict()
  .superRefine((card, ctx) => {
    if (card.type !== 'decoder' && !card.firstSeen) {
      ctx.addIssue({ code: 'custom', path: ['firstSeen'], message: 'firstSeen is required (only decoder cards may omit it)' });
    }
  });

export type CardInput = z.input<typeof CardSchema>;
export type Card = z.output<typeof CardSchema>;

export const BooksSchema = z
  .object({
    provisional: z.boolean(),
    note: z.string().optional(),
    books: z
      .array(
        z
          .object({
            number: z.number().int().min(1),
            title: z.string().min(1),
            chapters: z.number().int().min(1),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();
export type Books = z.output<typeof BooksSchema>;
export type Book = Books['books'][number];
