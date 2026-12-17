/**
 * ============================================================================
 *  Single source of truth for identity + contact details.
 *  Everything below is transcribed from the resume (Aug 2026) — including the
 *  URLs, which the résumé does list in its text layer. If a repo moves or a
 *  domain gets bought, this file is the only place to edit; every consumer
 *  (HUD drawer, contact uplink, footer, print sheet, hero shell) reads it.
 * ============================================================================
 */

import { projects } from './projects.js';

/**
 * The GitHub account and its repo count. This is the one figure that moves without a
 * résumé update, so it lives here as a single number: vitals, the profile stat badge, the
 * boot mount line and the about-section system log all read it, and they cannot drift
 * apart. Bump `repoCount` only.
 *
 * The field is `repoCount`, not a "public" count, and no label on the page claims public: it is the
 * owner's stated total for the account, and the API's public figure is lower than it (45 reported by
 * api.github.com/users/SakethramSathish on 2026-09-07, private repos not visible there). A recruiter can
 * open that URL, so a page that contradicts it with the word "public" in the label is a defect you can be
 * caught in. State the total and drop the qualifier: change the number below and every label stays true,
 * reintroduce "public" and one of them will not. `fixes.mjs` fails the build if that happens, and it
 * reads the expected value from this file rather than hardcoding it, because this number has moved three
 * times and a gate that pins a stale copy of it is worse than no gate.
 */
export const github = {
  handle: 'SakethramSathish',
  url: 'https://github.com/SakethramSathish',
  repoCount: 53,
};

/**
 * How many of the owner's public repos are profiled as cartridges here — one per entry
 * in `projects.js`. The owner confirmed every profiled project has a public repository,
 * so the number tracks the cartridges rather than the links present in the data (the
 * Anthem vision build is public but not yet linked, and `lockedSlot` is not a project at
 * all, which is why this is 8 and not 9).
 */
export const profiledRepos = projects.length;

export const profile = {
  firstName: 'Sakethram',
  lastName: 'Sathish',
  displayName: 'Sakethram Sathish',
  handle: 'SAKETHRAM.SYS',
  title: 'AI Systems & Full-Stack Engineer',
  className: 'SOFTWARE ENGINEER',
  focus: 'AI / ML / FULL-STACK',
  status: 'BUILDING',
  headline: [
    'I build intelligent',
    'systems that ship.',
  ],
  summary:
    'Computer Science engineer working where generative AI meets production software — LLM agent pipelines, machine-vision systems and full-stack web applications, built and shipped through internships at Anthem Biosciences and Siemens.',
  pitch:
    'I integrate advanced LLMs into reliable backend architectures for intelligent, cross-platform products — and I care about the boring parts: routing, memory safety, secrets, cost and latency.',
  location: 'Bangalore, KA',
  timezone: 'IST (UTC+5:30)',
  email: 'ssakethram@gmail.com',
  phone: '+91 86600 61226',
  availability: 'Open to AI / full-stack engineering roles',
  educationLabel: 'B.Tech CSE — VIT Vellore',

  // Verbatim from the resume's contact block and project entries.
  links: {
    github: github.url,
    linkedin: 'https://linkedin.com/in/sakethram-sathish-3608a528a/',
    // the previous Vercel-hosted site the resume lists. No component links it
    // today (this portfolio replaces it) — it is here so the data stays complete.
    portfolio: 'https://sakethram-portfolio-website.vercel.app/',
  },
};

/** RPG-style readouts derived from the resume's stated work, not invented. */
export const attributes = [
  { key: 'ML/AI', label: 'AI / ML SYSTEMS', value: 92, note: 'LLM agents · RAG · YOLO · SVM' },
  { key: 'BE', label: 'BACKEND PIPELINES', value: 88, note: 'FastAPI · Node.js · microservices' },
  { key: 'FE', label: 'FRONTEND BUILD', value: 85, note: 'React · Vite · Tailwind · Flutter' },
  { key: 'CV', label: 'COMPUTER VISION', value: 84, note: 'OpenCV · Glymur JP2 streaming' },
  { key: 'OPS', label: 'CLOUD / DEVOPS', value: 78, note: 'AWS Lambda · S3 · Docker · GCP' },
  { key: 'DATA', label: 'DATA & RETRIEVAL', value: 86, note: 'FAISS · Postgres · Mongo · Neo4j' },
];

export const vitals = [
  { label: 'CURRENT BASE', value: 'Bangalore, IN' },
  { label: 'DEGREE', value: 'B.Tech CSE · VIT' },
  { label: 'GITHUB REPOS', value: `${github.repoCount} on GitHub` },
  { label: 'INTERNSHIPS', value: '2 · Anthem, Siemens' },
  { label: 'LANGUAGES', value: 'Python · JS · Dart · SQL' },
  { label: 'RESPONSE TIME', value: '< 24h' },
];

/**
 * Suggestion chips for the hero terminal. Every one of these is a real,
 * working command in src/components/hero/HeroTerminal.jsx — nothing here is
 * decorative, so the shell never lies to the visitor.
 */
export const heroCommands = [
  { cmd: 'whoami', out: 'identity + summary' },
  { cmd: 'ls projects', out: `${projects.length} profiled cartridges` },
  { cmd: 'skills', out: 'module breakdown' },
  { cmd: 'log', out: 'internship mission log' },
  { cmd: 'status', out: 'availability' },
  { cmd: 'contact', out: 'uplink details' },
];

export const statBadges = [
  { value: '2', unit: 'INT', label: 'AI internships — Anthem Biosciences, Siemens' },
  { value: '93.3', unit: '%', label: 'analytical accuracy on the HITL vision pipeline' },
  {
    value: String(github.repoCount),
    unit: 'REPOS',
    label: `repositories on GitHub — ${profiledRepos} of them profiled here`,
  },
  { value: '3', unit: 'CERT', label: 'IBM GenAI · Google Cloud · Fullstack bootcamp' },
];
