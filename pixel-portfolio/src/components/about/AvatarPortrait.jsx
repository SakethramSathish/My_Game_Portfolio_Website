import { useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { cn } from '../../utils/helpers.js';

/*
 * The About-panel portrait.
 *
 * Three earlier versions of this file drew the face procedurally: first from geometry (ellipses, a
 * shading band, rectangles for lenses), then from a hand-placed 24×24 character map. Both were
 * rejected by the owner, and the second rejection told me why further iteration was pointless — a
 * *drawn* face at 140px lives or dies on anatomy, and anatomy is not what a grid of characters is
 * good at. So the picture now comes from a pixel-art portrait generated from the owner's own photo,
 * which he chose from two candidates, and this file is only the frame, the status light and the
 * hover response.
 *
 * The asset is a 26 KB JPEG committed in `public/` and referenced through BASE_URL, so it ships
 * inside the build: one hashed file, no CDN, nothing that can 404 on a conference wifi. Everything
 * else on the site is still generated at runtime; the footer says exactly that rather than claiming
 * a purity this panel can no longer hold.
 */
const SRC = `${import.meta.env.BASE_URL}avatar.jpg`;

export default function AvatarPortrait({ className }) {
  const reduce = useReducedMotion();
  const [hover, setHover] = useState(false);
  const live = hover && !reduce;

  return (
    <div
      className={cn('relative isolate overflow-hidden bg-coal', className)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      {/* warm room light behind the frame, so the panel reads as a lit box and not a dead rectangle */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 26%, rgba(255,122,26,0.18), transparent 68%), linear-gradient(180deg, #191512, #100E0B)',
        }}
        aria-hidden="true"
      />
      <img
        src={SRC}
        alt="Illustrated pixel-art portrait of Sakethram Sathish smiling, wearing glasses and an orange shirt"
        width={512}
        height={512}
        decoding="async"
        className="relative block h-full w-full object-cover"
        style={{
          // the lift is motion, so reduced motion keeps the glow and drops the movement
          transform: live ? 'translate3d(0,-2px,0)' : undefined,
          transition: 'transform .25s cubic-bezier(.2,.9,.1,1)',
          filter: hover ? 'drop-shadow(0 0 18px rgba(255,122,26,.30))' : undefined,
        }}
      />
      {/*
       * The glass line, over everything, at the level where it reads as a screen rather than as a
       * blind. Lighter than the site's usual overlay and on a wider period, because a face is the
       * one place where heavy line-work turns a portrait into a horror prop — the single most
       * complained-about detail of the version this replaced.
       */}
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          backgroundImage: 'repeating-linear-gradient(180deg, rgba(0,0,0,.08) 0 1px, transparent 1px 6px)',
        }}
      />
      {/*
        * Top-right, over the artwork's flat dark field. It used to sit bottom-right, which is where the
        * subject's shoulder is: a status light printed across an orange tee reads as a stray label on the
        * picture rather than as chrome on the panel, and at 112px it was simply illegible.
        */}
      {/*
        * Announced to no one on purpose: the state it reports is pointer-only, so a screen reader would
        * read "idle" beside a static portrait as a status the visitor has no way to change. Decorative
        * means hidden; the alt text above is the only thing assistive tech gets about this panel.
        */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 right-2 font-pixel text-[7px] uppercase tracking-[0.14em] text-smoke"
      >
        {hover ? '◉ online' : '○ idle'}
      </span>
    </div>
  );
}
