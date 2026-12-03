import { motion, useScroll, useSpring } from 'framer-motion';

/** Thin top progress bar — the only constant motion in the chrome. */
export default function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 26, mass: 0.3 });

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px] bg-coal/70" aria-hidden="true">
      <motion.div
        className="h-full origin-left"
        style={{
          scaleX,
          background: 'linear-gradient(90deg, #C24A12, #FF7A1A 55%, #F2D024)',
          boxShadow: '0 0 14px -1px rgba(255,182,39,0.8)',
        }}
      />
    </div>
  );
}
