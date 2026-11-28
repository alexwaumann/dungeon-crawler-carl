/** Browse: the eight categories, each with how many cards she has unlocked so far. */
import { useMemo } from 'preact/hooks';
import type { Access } from '../lib/spoilers';
import { useReader } from '../lib/store';
import { CategoryGrid } from './Wayfinding';

export default function BrowsePage() {
  const s = useReader();
  const access: Access = useMemo(() => ({ pos: s.pos, revealed: new Set(s.revealed) }), [s.pos, s.revealed]);
  return (
    <>
      <h1 class="page-h">Browse</h1>
      <p class="page-sub">Everything you have met so far, sorted by kind. The number is how many you can open.</p>
      <CategoryGrid access={access} big />
    </>
  );
}
