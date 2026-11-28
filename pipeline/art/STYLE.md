# Card Illustration House Style Guide

This guide documents the exact house style, prompt structure, per-type composition rules, and reference-image pipeline validated on the 6-card pilot set so the remaining ~100 cards can be generated consistently.

## Reference Image & Delivery Mechanism

- **Approved style reference image:** the original test portrait `cat.png` (a tortoiseshell Persian in a tiara; not kept in the repo, so use finished images in this folder as references instead) (1024x1024 PNG).
- **How it is supplied:** Passed on every generation call via the image generator's `ImagePaths` array parameter (`ImagePaths: ["<path-to-cat.png>"]`), paired with an explicit instruction in the prompt preamble stating that the reference image is strictly a **style reference** (match its linocut/woodcut linework, dark charcoal textured background, limited warm earthy fills, and neon cyan left / neon magenta right rim lighting; never copy its cat subject or crown).
- **Output format & post-processing:** `generate_image` natively outputs 1024x1024 `.jpg` files into the agent artifact directory. Convert each approved output losslessly into `pipeline/art/<id>.png` at 1024x1024 PNG (e.g., `sips -s format png <src.jpg> --out pipeline/art/<id>.png`).

## Verbatim Fixed Style Prompt

Append this exact block **word for word** to every card prompt:

```text
Hand-carved linocut and woodcut block print illustration in the exact visual style of the reference image. Bold crisp black ink outlines with dense carved gouge hatching and woodcut linework. Limited warm earthy fill colors (ochre, muted sienna, warm tan, parchment cream, and deep ink black) with restrained natural tones. Strong neon cyan rim light illuminating the left edge and left-side carved highlights of the subject, and strong neon magenta rim light illuminating the right edge and right-side carved highlights of the subject. Centered subject on a matte dark charcoal-grey textured background with subtle black ink woodblock grain and vertical carved chatter marks, leaving comfortable breathing margin on all sides. Square 1:1 format, 1024x1024. Strictly no text, no letters, no numbers, no borders, no frames, no logos, no signatures, no watermarks.
```

## Prompt Assembly Template

Every card prompt follows this exact two-part structure:

```text
STYLE REFERENCE INSTRUCTION:
Use the attached reference image strictly as a style reference (linocut/woodcut linework, dark charcoal textured background, limited warm earthy fills, neon cyan left rim light, neon magenta right rim light). Do not copy the cat or crown from the reference image.

SUBJECT:
<Per-type composition framing + original visual description derived from the card's `art` field in pipeline/roster.json, with zero franchise names and zero spoilers from `artLater`.>

STYLE (verbatim):
<Verbatim Fixed Style Prompt above>
```

## Per-Type Composition Rules

Use the card's `type` in `pipeline/roster.json` to choose the framing before adapting its `art` field:

1. **`crawler` and `npc` (People & Animal Characters)**
   - **Framing:** Head-and-shoulders bust portrait (for humans/humanoids) or compact sitting/bust creature portrait (for animal characters), centered and facing forward or in a slight three-quarter angle.
   - **Cropping:** Clean horizontal bust termination or natural grounded base just above the bottom margin, leaving comfortable charcoal breathing room on all four sides (matching the silhouette weight of `cat.png`).
   - **Spoiler rule:** Draw strictly from the base `art` field (never pull later gear such as crowns, later armor, or race changes from `artLater` unless generating a dedicated `artLater` variant).
   - **Pilot examples:** `carl` (human bust), `donut` (crownless Persian sitting portrait).

2. **`mob` (Creatures & Monsters)**
   - **Framing:** Centered head-and-neck bust portrait for expressive single creatures, or full-body silhouette centered with margin when body shape is essential to recognition (e.g., swarms, vehicles, spherical bosses).
   - **Expression & accent colors:** Favor dynamic three-quarter angles and unmistakable silhouettes. Keep secondary glow effects (e.g., molten lava, glowing eyes, flames) within warm fiery amber/ochre or brief controlled accents so they never overpower the cyan-left / magenta-right rim lighting.
   - **Pilot example:** `bad-llama`.

3. **`item` (Single Object)**
   - **Framing:** One isolated hero object floating or resting cleanly at center with generous charcoal margin on all sides. Tilt slightly on a diagonal when it adds dynamism and silhouette clarity.
   - **Clutter & text guardrails:** Omit background rooms, hands, or people unless required to show how the object works. Explicitly forbid common text/symbol tropes on props (e.g., `"plain unmarked clay surface, no XXX, no labels"` on jugs, no printed text on tickets/boxes).
   - **Pilot example:** `jug-o-boom`.

4. **`place` (Small Scene)**
   - **Framing:** Compact centered environmental or architectural vignette showing one clear focal landmark and depth (such as an archway, tunnel junction, staircase, or room interior).
   - **Edges:** Explicitly specify organic hand-carved woodcut vignette edges fading cleanly into the dark charcoal textured background with margin on all sides—never a hard rectangular panel, circular frame, or border.
   - **Text guardrail:** Omit glowing signs, wall graffiti text, and plaques from the `art` field or convert them to wordless carved stonework/torchlight so no garbled text appears.
   - **Pilot example:** `the-dungeon`.

5. **`faction` (Symbolic Emblem)**
   - **Framing:** Symmetrical or balanced heraldic/symbolic woodcut crest centered with generous margin on all sides, built purely from iconic pictorial motifs drawn from the faction's description.
   - **Guardrails:** Strictly no lettering, initials, ribbon banners, modern flat vector aesthetics, or outer shield/box borders—carved entirely in the same rough linocut ink linework and earthy + cyan/magenta rim-light palette as the rest of the deck.
   - **Pilot example:** `borant-corporation`.

6. **`system` and `decoder` (For Full Batch)**
   - Follow the `faction` (symbolic icon/emblem) or `item` (single concrete visual metaphor) rule depending on whether the `art` field describes an abstract mechanic or a concrete visual object, always with zero HUD text or numbers.

## Production Notes & QA Checklist

Before accepting any generated card into `pipeline/art/<id>.png`, visually inspect it against these five checks and regenerate on any failure:

1. **No text or borders:** Zero letters, numbers, signatures, watermarks, signs, or hard rectangular borders.
2. **House style lock:** Crisp black linocut outlines, dark charcoal woodblock background, limited warm earthy fills, **cyan rim on the left** and **magenta rim on the right** (check that left/right rim colors are not swapped or missing).
3. **Subject accuracy & anatomy:** Matches the `roster.json` `art` description (without `artLater` spoilers), no extra limbs/heads, and no reference-image bleed (no stray cat ears or crown on non-cat cards).
4. **Dimensions & format:** Exact `1024x1024` PNG saved at `pipeline/art/<id>.png`.
5. **Background woodgrain note:** Passing `cat.png` via `ImagePaths` gives near-identical charcoal tone, ink weight, and rim-light saturation across every card, but it also strongly echoes `cat.png`'s exact background woodblock chatter marks (especially the upper-left cross-hatched patch and bottom horizontal gouge lines). If uniform background chatter feels desirable as a shared "deck plate," keep `cat.png` unchanged for all ~100 cards; if you prefer varied background grain across cards in the full batch, consider either rotating/mirroring the reference background or alternating among 2–3 approved pilot cards (e.g., `carl.png` for humans, `jug-o-boom.png` for items, `the-dungeon.png` for scenes) once verified.
