import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SoundProvider } from './context/SoundContext.jsx';
import { CursorProvider, useCursor } from './context/CursorContext.jsx';
import { useSound } from './context/SoundContext.jsx';
import { scrollToId } from './utils/helpers.js';
import { useSectionSpy } from './hooks/useSectionSpy.js';
import { useKonami } from './hooks/useSystem.js';
import Ambient from './components/layout/Ambient.jsx';
import ScrollProgress from './components/layout/ScrollProgress.jsx';
import Footer from './components/layout/Footer.jsx';
import PrintSheet from './components/layout/PrintSheet.jsx';
import HudNav, { MiniMap, SECTIONS } from './components/navigation/HudNav.jsx';
import { NoiseOverlay } from './components/ui/Primitives.jsx';
import DevModeFx from './components/ui/DevModeFx.jsx';
import BootScreen, { BOOT_TOTAL_MS } from './components/boot/BootScreen.jsx';
import ArcadeCabinet from './components/arcade/ArcadeCabinet.jsx';
import Hero, { HeroStats } from './components/hero/Hero.jsx';
import About from './components/about/About.jsx';
import Projects from './components/projects/Projects.jsx';
import Skills from './components/skills/Skills.jsx';
import Experience from './components/experience/Experience.jsx';
import Contact from './components/contact/Contact.jsx';


function SkipLink() {
  return (
    <a
      href="#main"
      onClick={(e) => {
        e.preventDefault();
        // scrolling alone is not enough: focus has to land in the content, or the
        // next Tab continues from the header the visitor just skipped past.
        const main = document.getElementById('main');
        if (main) {
          if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
          main.focus({ preventScroll: true });
        }
        scrollToId('about');
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:bg-ember focus:px-3 focus:py-2 focus:font-pixel focus:text-[9px] focus:uppercase focus:tracking-[0.12em] focus:text-void"
    >
      Skip to content
    </a>
  );
}

function KonamiToast({ onDismiss }) {
  const [show, setShow] = useState(false);
  const [first, setFirst] = useState(true);
  const [inspect, setInspect] = useState(true);
  const { play } = useSound();
  const setCursor = useCursor();
  const timer = useRef(0);

  useEffect(() => {
    // the same event carries both moments: the unlock, and every later toggle of the
    // layout inspector. `data-dev` itself is written by App's effect, not here — two
    // owners for one attribute is how it used to get stuck on.
    const onUnlock = (e) => {
      const detail = e.detail || {};
      setFirst(detail.first !== false);
      setInspect(detail.inspect !== false);
      setShow(true);
      play(detail.first === false ? 'toggle' : 'fanfare');
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setShow(false), detail.first === false ? 3200 : 5200);
    };
    window.addEventListener('pxl:konami', onUnlock);
    return () => {
      window.removeEventListener('pxl:konami', onUnlock);
      window.clearTimeout(timer.current);
    };
  }, [play]);

  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          className="fixed bottom-5 left-1/2 z-[96] -translate-x-1/2"
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          role="status"
        >
          <div
            className="flex items-center gap-3 bg-panel px-4 py-3"
            style={{ boxShadow: '0 0 0 2px #FFB627, 0 24px 60px -24px rgba(255,182,39,.5)' }}
          >
            <span className="font-pixel text-[9px] text-gold">{first ? '★ DEV MODE' : '★ INSPECT'}</span>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ash">
              {first
                ? 'cartridge test passed · score in the hud · slot 09 takes two coins'
                : inspect
                ? 'layout inspector on'
                : 'layout inspector off'}
            </span>
            <button
              type="button"
              onClick={() => {
                setShow(false);
                onDismiss?.();
              }}
              onMouseEnter={() => setCursor('button')}
              onMouseLeave={() => setCursor('default')}
              className="font-pixel text-[8px] text-flare"
              aria-label="Dismiss notification"
            >
              ✕
            </button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export default function App() {
  /*
   * Always false on every mount: the intro is part of the piece, so a refresh shows it
   * again rather than resuming straight into the hero. (It used to be remembered in
   * sessionStorage, which made reloads skip it entirely.)
   */
  const [booted, setBooted] = useState(false);
  const [openId, setOpenId] = useState(null);
  const dev = useKonami();
  const devMode = dev.unlocked;
  const ids = useMemo(() => SECTIONS.map((s) => s.id), []);
  const active = useSectionSpy(ids);

  useEffect(() => {
    document.body.classList.toggle('is-booting', !booted);
    return () => document.body.classList.remove('is-booting');
  }, [booted]);

  /*
   * Safety net: a boot screen must never be able to trap a visitor. If the intro
   * has not handed over by its own total plus 1.5 s (stalled tab, software WebGL,
   * an odd timer policy), force it closed. Derived from `BOOT_TOTAL_MS` so the two
   * numbers cannot drift apart again.
   */
  useEffect(() => {
    if (booted) return undefined;
    const id = window.setTimeout(() => {
      setBooted(true);
    }, BOOT_TOTAL_MS + 1500);
    return () => window.clearTimeout(id);
  }, [booted]);

  useEffect(() => {
    // one writer for the inspector flag; off means off, including on unmount
    document.documentElement.toggleAttribute('data-dev', dev.inspect);
    return () => document.documentElement.removeAttribute('data-dev');
  }, [dev.inspect]);

  // deep link support: /#projects lands where the visitor expects
  useEffect(() => {
    if (!booted) return;
    const id = window.location.hash.replace('#', '');
    if (id && ids.includes(id)) {
      const t = window.setTimeout(() => scrollToId(id), 120);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [booted, ids]);

  const closeProject = useCallback(() => setOpenId(null), []);

  /*
   * The cabinet is a second window, not a second route: it shares the modal machinery
   * (scroll lock, focus trap, Esc) and stays reachable only while dev mode is on, so the
   * recruiter-facing page never shows an arcade.
   */
  const [arcadeOpen, setArcadeOpen] = useState(false);
  const [arcadeGame, setArcadeGame] = useState(null);
  /*
   * Called two ways: as a button's onClick, whose first argument is the event, and by name from
   * the terminal (`play blockline`). Only a string may pick a cartridge, or every click on
   * INSERT COIN would hand a MouseEvent to the cabinet and load nothing.
   */
  const insertCoin = useCallback((game) => {
    setArcadeGame(typeof game === 'string' ? game : null);
    setArcadeOpen(true);
  }, []);
  const ejectCoin = useCallback(() => {
    setArcadeOpen(false);
    setArcadeGame(null); // the next coin opens whatever was last in the bay, not a stale request
  }, []);

  return (
    <SoundProvider>
      <CursorProvider>
        <SkipLink />
        <Ambient />
        <ScrollProgress />
        <HudNav active={active} devMode={devMode} inspect={dev.inspect} />
        <MiniMap active={active} onGo={scrollToId} />

        <main id="main" className="relative">
          <Hero onOpenProject={setOpenId} ready={booted} onInsertCoin={devMode ? insertCoin : null} />
          <HeroStats />
          <About />
          <Projects
            openId={openId}
            onOpen={setOpenId}
            onClose={closeProject}
            arcadeUnlocked={devMode}
            onInsertCoin={insertCoin}
          />
          <Skills />
          <Experience />
          <Contact />
        </main>

        <Footer devMode={devMode} inspect={dev.inspect} />
        {booted ? <NoiseOverlay /> : null}
        <PrintSheet />
        <KonamiToast />
        <DevModeFx />
        <ArcadeCabinet open={arcadeOpen && booted} onClose={ejectCoin} wantGame={arcadeGame} />

        <AnimatePresence>
          {!booted ? (
            <BootScreen
              key="boot"
              onDone={() => setBooted(true)}
            />
          ) : null}
        </AnimatePresence>
      </CursorProvider>
    </SoundProvider>
  );
}
