# SYSTEM.SYS — Sakethram Sathish

An interactive developer portfolio designed as an explorable retro CRT workstation, built for **Sakethram Sathish** (AI Systems & Full-Stack Engineer).

Rather than a static card grid, the site boots like a terminal OS and combines a 3D Three.js hero scene, a working command-line shell, procedural pixel-art project cartridges, a skills module rack, an experience timeline, and a hidden two-game arcade cabinet.

---

## Tech Stack

- **Framework:** React 18, Vite 5
- **Styling & Motion:** Tailwind CSS 3, Framer Motion 11
- **3D Graphics:** Three.js, `@react-three/fiber`, `@react-three/drei`
- **Testing / QA:** Playwright (`scripts/*.mjs`)

---

## Features

- **CRT Boot Sequence:** A 5.2-second typed boot sequence followed by a 0.42-second CRT power-off collapse (`Space`, `Enter`, `Escape`, or click to skip; shortened automatically under `prefers-reduced-motion`).
- **Interactive 3D Scene:** A Three.js CRT monitor and floating project cartridge in the hero section (`HeroScene.jsx`), plus a wireframe reactor core in the contact section (`ContactCore.jsx`). Includes automatic WebGL fallback (`CanvasGuard` / `CanvasFallback`) so the site remains fully usable if WebGL is unavailable.
- **Live Terminal (`HeroTerminal.jsx`):** Built-in command shell with tab completion and command history. Supports `help`, `whoami`, `ls projects`, `open 1-8`, `skills`, `log`, `status`, `contact`, `github`, `linkedin`, and `play [serp|blockline]`.
- **Procedural Pixel Art & Offline Fonts:** Project covers (`48×30` sprites) and CRT/cartridge textures are generated at runtime (`pixelArt.js`, `textures.js`). Fonts are base64-embedded in `fonts/fonts.css` so typography renders reliably offline.
- **Custom Pixel Cursor (`PixelCursor.jsx`):** Context-aware pixel pointer that automatically restores the native OS cursor on touch devices, keyboard navigation, or window blur.
- **Opt-In Synthesized Web Audio (`audio.js` & `music.js`):** Sound effects and arcade chiptune loops are synthesized via the Web Audio API with zero external audio files. Sound defaults to `OFF` (`SND · OFF`) and requires explicit user interaction.
- **Hidden Arcade Cabinet (`ArcadeCabinet.jsx`):** Entering the Konami Code (`↑ ↑ ↓ ↓ ← → ← → B A`) unlocks an interactive arcade cabinet with two playable cartridges:
  - **SERP.EXE** — Classic snake with queued turns and progressive speed.
  - **BLOCKLINE** — Falling-block puzzle with a 7-bag randomizer, hold slot, ghost piece, and wall kicks.
- **Print-Ready Résumé (`PrintSheet.jsx`):** Dedicated `@media print` layout that hides interactive chrome and outputs a clean, single-column résumé.

---

## Project Structure

```text
.
├── package.json              # Root Playwright dev/test dependencies
├── scripts/                  # Playwright QA & favicon generation scripts
└── pixel-portfolio/          # Main Vite + React application
    ├── index.html
    ├── package.json
    ├── vite.config.js        # Configured with base: './' for sub-path hosting
    ├── tailwind.config.js
    ├── public/               # Static avatar portrait, cursor mask, and favicons
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── components/       # UI sections (boot, hero, about, projects, skills, experience, contact, arcade, three)
        ├── context/          # CursorContext & SoundContext
        ├── data/             # Editable portfolio data (profile, projects, skills, experience)
        ├── fonts/            # Self-hosted base64 woff2 font definitions
        ├── hooks/            # Media queries, scroll lock, section spy, Konami & WebGL probes
        └── utils/            # Procedural pixel art, Web Audio synthesizer, music tables, helpers
```

---

## Getting Started

### Prerequisites

- **Node.js 18+** and **npm**

### Installation & Local Development

```bash
cd pixel-portfolio
npm install
npm run dev
```

The development server starts at `http://localhost:5173` (bound to `0.0.0.0`).

### Production Build & Preview

```bash
cd pixel-portfolio
npm run build      # Outputs production bundle to pixel-portfolio/dist/
npm run preview    # Serves the production build locally at http://localhost:4173
```

---

## Customizing Content

All portfolio copy and structured data live in `pixel-portfolio/src/data/`:

- `profile.js` — Identity, title, contact details, social links, and GitHub stats.
- `projects.js` — Project cartridges, tags, highlights, metrics, links, and pixel-art motifs.
- `skills.js` — Skill modules, proficiency levels, and ticker items.
- `experience.js` — Work history, education, certifications, and terminal system log.

---

## QA & Verification

Playwright verification scripts live in `scripts/` (run from the repository root while `npm run preview` is serving on port `4173`):

```bash
# From the repository root (install root Playwright dependencies first if needed)
npm install

node scripts/audit.mjs
node scripts/a11y.mjs
node scripts/focus.mjs
node scripts/terminal.mjs
node scripts/arcade.mjs
node scripts/links.mjs
```

---

## Deployment

`pixel-portfolio/vite.config.js` sets `base: './'`, allowing the production `dist/` directory to be served from a root domain (`/`) or a sub-path (`/repo/`) without extra configuration.

To deploy on **GitHub Pages**, **Vercel**, or **Netlify**, set the root directory to `pixel-portfolio`, the build command to `npm run build`, and the output directory to `dist`.
