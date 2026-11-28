/** Visual vocabulary: one colour + icon per card type, chip kind and relation. */
import type { ComponentType } from 'preact';
import {
  BadgeInfo,
  Cpu,
  Dna,
  Flag,
  Gem,
  GraduationCap,
  Hand,
  HeartPulse,
  Layers,
  Lightbulb,
  MapPin,
  Palette,
  Shield,
  Skull,
  Sparkles,
  Swords,
  TrendingUp,
  VenetianMask,
} from 'lucide-preact';
import type { CardType, ChipKind, Relation } from '../lib/schema';

type Icon = ComponentType<{ size?: number | string; strokeWidth?: number; class?: string; color?: string; 'aria-hidden'?: boolean }>;

/**
 * Display words only: the keys (`mob`, `npc`, …) stay the same in URLs, files and stored state.
 * Labels are plain words a non-gamer knows; `sub` is the one-line hint on the Browse page.
 * Subtitles are fixed text shown at every position, so they must name nothing that is a spoiler at Book 1, Ch. 0.
 */
export const TYPE_META: Record<CardType, { label: string; plural: string; sub: string; color: string; icon: Icon }> = {
  crawler: { label: 'Crawler', plural: 'Crawlers', sub: 'Carl, Donut and other contestants', color: 'var(--t-crawler)', icon: Swords },
  npc: { label: 'Character', plural: 'Other characters', sub: 'Guides, show hosts and other people', color: 'var(--t-npc)', icon: VenetianMask },
  mob: { label: 'Creature', plural: 'Creatures & bosses', sub: 'Monsters in the dungeon, big and small', color: 'var(--t-mob)', icon: Skull },
  place: { label: 'Place', plural: 'Places', sub: 'Floors, rooms and other spots', color: 'var(--t-place)', icon: MapPin },
  item: { label: 'Item', plural: 'Items', sub: 'Gear, loot and things to use', color: 'var(--t-item)', icon: Gem },
  faction: { label: 'Faction', plural: 'Factions', sub: 'Companies, teams and governments', color: 'var(--t-faction)', icon: Flag },
  system: { label: 'Rules & show', plural: 'Game rules & the show', sub: 'How the game works, and the TV show', color: 'var(--t-system)', icon: Cpu },
  decoder: { label: 'Term', plural: 'Terms & references', sub: 'Gamer words and pop-culture jokes explained', color: 'var(--t-decoder)', icon: Lightbulb },
};

export const CHIP_ICON: Record<ChipKind, Icon> = {
  species: Dna,
  class: GraduationCap,
  role: BadgeInfo,
  status: HeartPulse,
  level: TrendingUp,
  floor: Layers,
  allegiance: Shield,
  danger: Skull,
  rarity: Sparkles,
  owner: Hand,
  theme: Palette,
};

export const RELATION_COLOR: Record<Relation, string> = {
  ally: 'var(--r-ally)',
  party: 'var(--r-party)',
  family: 'var(--r-family)',
  pet: 'var(--r-pet)',
  enemy: 'var(--r-enemy)',
  'boss-of': 'var(--r-enemy)',
  'guide-of': 'var(--r-guide)',
  'sponsor-of': 'var(--r-sponsor)',
  'member-of': 'var(--r-member)',
  leads: 'var(--r-member)',
  runs: 'var(--r-member)',
  owns: 'var(--r-owns)',
  'located-in': 'var(--r-place)',
  'variant-of': 'var(--r-neutral)',
  'see-also': 'var(--r-neutral)',
};
