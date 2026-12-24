# Design System: IOT Smart Warehouse Event Management

## 1. Visual Theme & Atmosphere
A highly technical, "Cockpit Dense" (Density: 9) interface with a confident "Offset Asymmetric" (Variance: 7) layout and "Cinematic Choreography" (Motion: 8). The atmosphere is raw, mechanical, and hyper-premium — fusing Swiss typographic precision with industrial terminal aesthetics. It feels like a declassified blueprint brought to life through hardware-accelerated fluid motion.

## 2. Color Palette & Roles
- **Obsidian Canvas** (#09090B) — Primary background surface (Zinc-950)
- **Charcoal Armor** (#18181B) — Card and container fill (Zinc-900)
- **Titanium Ink** (#F4F4F5) — Primary text, high contrast headers
- **Muted Steel** (#71717A) — Secondary text, descriptions, metadata
- **Whisper Structural** (rgba(255,255,255,0.08)) — Card borders, 1px structural grid lines
- **Tactical Amber** (#D97706) — Single accent for CTAs, active states, focus rings. (Muted, saturation < 80%. No purple/neon/glows.)

## 3. Typography Rules
- **Display:** Satoshi — Track-tight, controlled scale, weight-driven hierarchy. Used for primary section headers.
- **Body:** Satoshi — Relaxed leading, 65ch max-width, neutral secondary color.
- **Mono:** Geist Mono — Mandatory for all numbers, data tables, metrics, code, metadata, and timestamps to support the high-density technical aesthetic.
- **Banned:** Inter, generic system fonts, all serif fonts.

## 4. Component Stylings
* **Buttons:** Flat, brutalist corners (0.25rem). Tactile -1px translate on active. Amber fill for primary, ghost/outline with whisper borders for secondary. No outer glows.
* **Cards:** Sharp corners (0.25rem). Zero shadow (elevation removed). Replaced with 1px Whisper Structural border-top dividers or negative space to maintain high-density grid.
* **Inputs:** Label above, error below. Focus ring in Tactical Amber. No floating labels. Monospace input text.
* **Loaders:** Skeletal shimmer matching exact layout dimensions. No circular spinners.
* **Empty States:** Composed, technical wireframe illustrations indicating how to populate data.

## 5. Layout Principles
Grid-first responsive architecture using strict CSS Grid. Asymmetric splits for Hero sections (never centered). 
Strict single-column collapse below 768px. Max-width containment (1600px).
No flexbox percentage math. No overlapping elements — every element occupies its own clear spatial zone.

## 6. Motion & Interaction
Spring physics default: stiffness: 100, damping: 20 for a premium, weighty feel. 
Staggered cascade reveals for all metrics and data grids.
Perpetual micro-loops on active dashboard components (e.g., slow pulse on active server status).
Hardware-accelerated transforms only (opacity and transform). No animating width/height.

## 7. Anti-Patterns (Banned)
- NEVER DO: No emojis anywhere.
- NEVER DO: No Inter font.
- NEVER DO: No pure black (#000000).
- NEVER DO: No neon/outer glow shadows.
- NEVER DO: No 3-column equal card layouts.
- NEVER DO: No AI copywriting clichés ("Elevate", "Seamless", "Unleash", "Next-Gen").
- NEVER DO: No generic placeholder names ("John Doe", "Acme").
- NEVER DO: No overlapping elements — clean spatial separation always.
- NEVER DO: No centered Hero sections.
- NEVER DO: No filler UI text ("Scroll to explore", "Swipe down", bouncing chevrons).
- NEVER DO: No broken image links.

## 8. Implementation Notes
Where `dashboard/style.css` differs from the rules above, and why:
- **Secondary text** is #A8A8B1. Muted Steel (#71717A) on Charcoal Armor has a contrast of 3.7:1, below the 4.5:1 that WCAG AA asks for.
- **Status colors** (green, yellow, red) mark states only, always with an icon and a word. Amber stays the accent for controls.
- **Motion** is limited to state changes. Looping effects would compete with real alarms, and reduced-motion settings are respected.
