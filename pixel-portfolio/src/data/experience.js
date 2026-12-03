/**
 * ============================================================================
 *  EXPERIENCE / EDUCATION / CERTIFICATIONS / ACHIEVEMENTS
 *  All copy below is drawn from the resume — edit freely, nothing is invented.
 * ============================================================================
 */

import { github } from './profile.js';
import { projects } from './projects.js';

export const timeline = [
  {
    id: 'anthem',
    code: 'MISSION_02',
    org: 'Anthem Biosciences Ltd.',
    role: 'AI Automation Intern',
    period: 'MAY 2026 — JUL 2026',
    dates: 'May 2026 – Jul 2026',
    location: 'Bangalore, KA',
    status: 'COMPLETE',
    accent: '#FF7A1A',
    summary:
      'Built a GPU-free medical imaging pipeline and the stateful audit dashboard around it, then shipped the full-stack infrastructure underneath.',
    bullets: [
      'Engineered a memory-safe Computer Vision pipeline using Glymur, OpenCV and a custom YOLOv8 CNN to stream and classify massive .jp2 medical images without GPU dependency.',
      'Built a stateful Streamlit dashboard with a continuous human-in-the-loop (HITL) architecture, routing ambiguous morphological predictions for expert auditing to sustain 93.3% analytical accuracy.',
      'Engineered scalable full-stack infrastructure connecting a dynamic React interface to standalone Node.js and Python services via advanced server routing.',
      'Protected critical environment variables by deploying backend directories outside the public root.',
    ],
    technologies: ['Glymur', 'OpenCV', 'YOLOv8', 'Streamlit', 'React', 'Node.js', 'Python'],
    takeaways: ['93.3% accuracy', 'No GPU required', 'Secrets hardened'],
  },
  {
    id: 'siemens',
    code: 'MISSION_01',
    org: 'Siemens Technology and Services Pvt. Ltd. (STSPL GBS)',
    role: 'Artificial Intelligence Intern',
    period: 'MAY 2025 — JUL 2025',
    dates: 'May 2025 – Jul 2025',
    location: 'Bengaluru, KA',
    status: 'COMPLETE',
    accent: '#F2D024',
    summary:
      'Enterprise AI tooling: a multi-format document summariser, an automated transcript pipeline on AWS, and an agent-based generator — documented so teams could reuse it.',
    bullets: [
      'Designed a multi-format Document Summariser utilising Python, Streamlit and the Siemens GAIA API.',
      'Implemented an AWS Lambda pipeline to automate the processing of transcripts into CSV formats directly from Amazon S3.',
      'Created an agent-based AI Poem Generator and Reviewer using the Gemini API, LangChain and LangGraph.',
      'Drafted comprehensive architecture and deployment documentation to ensure pipeline reuse and enterprise scalability.',
    ],
    technologies: ['Python', 'Streamlit', 'Siemens GAIA API', 'AWS Lambda', 'S3', 'Gemini', 'LangChain', 'LangGraph'],
    takeaways: ['Enterprise API work', 'Serverless pipeline', 'Docs for reuse'],
  },
];

export const education = [
  {
    id: 'vit',
    school: 'Vellore Institute of Technology',
    place: 'Vellore, Tamil Nadu',
    credential: 'B.Tech. in Computer Science and Engineering',
    period: 'AUG 2023 — PRESENT',
    dates: 'Aug 2023 – Present',
    status: 'IN PROGRESS',
    note: 'Core: software systems, ML, data structures. Active in technical festival leadership.',
  },
  {
    id: 'dps',
    school: 'Delhi Public School East',
    place: 'Bangalore, KA',
    credential: 'Science Stream with Computer Science (CBSE)',
    period: 'APR 2011 — MAR 2023',
    dates: 'Apr 2011 – Mar 2023',
    status: 'COMPLETE',
    note: 'First code written here — and never stopped.',
  },
];

export const certifications = [
  {
    id: 'fullstack',
    name: 'The Ultimate 2025 Fullstack Web Development Bootcamp',
    issuer: 'Udemy',
    date: 'OCT 2025',
    glyph: 'layers',
    lines: ['55-hour comprehensive program covering full-stack web development concepts and practical applications.'],
  },
  {
    id: 'ibm-genai',
    name: 'Generative AI Engineering Professional Certificate',
    issuer: 'IBM · Coursera',
    date: 'JUN 2025',
    glyph: 'brain',
    lines: [
      'Practical experience across generative AI architectures and LLMs for NLP-based systems.',
      'Built interactive RAG applications with PyTorch, Hugging Face Transformers and LangChain document loaders.',
    ],
  },
  {
    id: 'gcp-genai',
    name: 'Introduction to Generative AI Learning Path',
    issuer: 'Google Cloud Training · Coursera',
    date: 'MAY 2025',
    glyph: 'cloud',
    lines: [
      'Foundations of large language models, their applications, and the ethics of responsible deployment.',
    ],
  },
];

export const achievements = [
  {
    id: 'technical-award',
    title: 'Best Technical Award + 2nd Place',
    code: 'ACH_01',
    glyph: 'trophy',
    rarity: 'EPIC',
    detail:
      'Secured 2nd place in the Gravitas technical festival website-making competition, and drove technical initiatives that led TAM to its first-ever "Best Technical Award".',
    tags: ['Gravitas', 'TAM'],
  },
  {
    id: 'best-pitcher',
    title: '“Best Pitcher” Recognition',
    code: 'ACH_02',
    glyph: 'star',
    rarity: 'RARE',
    detail:
      'Awarded “Best Pitcher” for public speaking and marketing that drove student awareness and participation in university-wide events.',
    tags: ['Communication', 'Outreach'],
  },
  {
    id: 'hackathon-judge',
    title: 'Flagship Hackathon Panelist',
    code: 'ACH_03',
    glyph: 'chip',
    rarity: 'RARE',
    detail:
      'Served as a Review Panel Member for TAM’s flagship hackathon, evaluating participant projects and technical execution.',
    tags: ['Evaluation', 'Mentoring'],
  },
  {
    id: 'partnerships',
    title: 'Strategic Corporate Partnerships',
    code: 'ACH_04',
    glyph: 'bolt',
    rarity: 'EPIC',
    detail:
      'Secured and facilitated industry partnerships and corporate sponsorships for the Gravitas 2025 technical festival.',
    tags: ['Gravitas 2025', 'Sponsorship'],
  },
];

/**
 * Used by the about-section terminal + nav mini-log. The counts are read from the
 * data modules instead of typed, so a fifth project or a new repo shows up here on
 * the next build without anyone hunting for the string '4 builds'.
 */
export const systemLog = [
  'loading skill modules ......... ok',
  `mounting /projects ............ ${projects.length} builds`,
  `github repos .................. ${github.publicRepos} public`,
  'verifying internships ......... anthem, siemens',
  'certs index ................... 3 found',
  'contact uplink ................ ready',
];
