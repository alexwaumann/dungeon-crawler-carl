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

export const TYPE_META: Record<CardType, { label: string; plural: string; color: string; icon: Icon }> = {
  crawler: { label: 'Crawler', plural: 'Crawlers', color: 'var(--t-crawler)', icon: Swords },
  npc: { label: 'Character', plural: 'Characters', color: 'var(--t-npc)', icon: VenetianMask },
  mob: { label: 'Mob', plural: 'Mobs & bosses', color: 'var(--t-mob)', icon: Skull },
  place: { label: 'Place', plural: 'Places', color: 'var(--t-place)', icon: MapPin },
  item: { label: 'Item', plural: 'Items', color: 'var(--t-item)', icon: Gem },
  faction: { label: 'Faction', plural: 'Factions', color: 'var(--t-faction)', icon: Flag },
  system: { label: 'System', plural: 'Game & show', color: 'var(--t-system)', icon: Cpu },
  decoder: { label: 'Decoder', plural: 'Decoder', color: 'var(--t-decoder)', icon: Lightbulb },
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
