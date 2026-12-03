/**
 * ============================================================================
 *  PROJECTS — the UI renders entirely from this array.
 *  To add a project: copy an object, change the values. That's it.
 *
 *  `art` is *not* an image path. `motif` selects one of the procedural
 *  pixel-art generators in src/utils/pixelArt.js and `accent` recolours it,
 *  so a new project gets a unique cover with zero new files to commit.
 *  (You can still pass `image: '/my.png'` — Projects falls back to it.)
 * ============================================================================
 */

export const projects = [
  {
    id: 'agentic-sdlc',
    title: 'Agentic AI Software Development Company',
    shortTitle: 'AGENTIC_SDLC',
    slug: 'Agentic AI Software Development Company',
    tagline: 'A whole software firm, simulated as a ten-agent LangGraph swarm.',
    description:
      'A multi-agent system that staffs an entire software company with 10 autonomous agents to automate the full Software Development Life Cycle.',
    longDescription:
      'Instead of one prompt doing everything, the system is staffed with ten autonomous agents in fixed roles — architect, implementer, reviewer and the rest of the firm — orchestrated through LangGraph so the pipeline is stateful and sequential. Each agent receives an explicit state contract, hands off to the next, and the graph can be replayed and inspected step by step. The result is an SDLC that runs itself from spec to reviewed code, with a Streamlit surface for watching every handoff happen.',
    technologies: ['LangGraph', 'Gemini', 'Streamlit', 'Python'],
    category: 'AI AGENTS',
    year: '2026',
    status: 'COMPLETE',
    role: 'Solo build · architecture + orchestration',
    highlights: [
      '10 autonomous agents simulating an entire software firm',
      'Role-based agents orchestrated via LangGraph',
      'Stateful, sequential task execution across the SDLC',
      'Streamlit control surface for live run inspection',
    ],
    features: [
      {
        name: 'Role-based agent graph',
        detail: 'Each agent owns one job and a typed state slice, so failures stay attributable.',
      },
      {
        name: 'Stateful sequencing',
        detail: 'LangGraph carries the run state between nodes — no lost context between stages.',
      },
      {
        name: 'Full-SDLC automation',
        detail: 'Requirements → design → implementation → review, executed by cooperating agents.',
      },
      {
        name: 'Replayable runs',
        detail: 'Every handoff is observable in the Streamlit UI for debugging agent behaviour.',
      },
    ],
    metrics: [
      { label: 'AGENTS', value: '10 AUTONOMOUS' },
      { label: 'ORCHESTRATOR', value: 'LANGGRAPH' },
      { label: 'MODEL', value: 'GEMINI' },
    ],
    github: 'https://github.com/SakethramSathish/Agentic_AI_Software_Development_Company',
    demo: '',
    art: { motif: 'agents', label: 'Ten agents wired into one orchestrator, driving four pipeline stages — specify, review, code, ship — in a loop', accent: { hot: '1', glow: '2', node: '3', edge: '4', dim: '5' } },
    palette: {
      '1': '#FF7A1A',
      '2': '#FFB627',
      '3': '#F7F1E4',
      '4': '#8C5A2B',
      '5': '#3B2E1F',
      '7': '#C24A12',
      '8': '#141110',
      '9': '#0E0C0B',
    },
    cartridgeColor: '#FF7A1A',
  },
  {
    id: 'startup-validator',
    title: 'LLM-Generated Startup Validator',
    shortTitle: 'STARTUP_VALIDATOR',
    slug: 'LLM-Generated Startup Validator',
    tagline: 'Retrieval-augmented evidence weighting for startup risk reports.',
    description:
      'A Retrieval-Augmented Generation evaluation engine using FAISS embeddings and temporal evidence weighting to produce data-driven startup reports.',
    longDescription:
      'Most "AI research" tools hallucinate confidence. This one retrieves first: documents are embedded into a FAISS index, queried through multimodal retrieval, and the surviving passages are scored with a temporal evidence weight so stale claims lose influence over the final verdict. Only then does the LLM write — grounded in citations the engine can show you. Output is a structured, analytical report rather than a wall of prose.',
    technologies: ['RAG', 'FAISS', 'Python', 'Gemini API'],
    category: 'RETRIEVAL / RAG',
    year: '2025', // owner-confirmed: shipped last year, not this one
    status: 'COMPLETE',
    role: 'Solo build · retrieval design + eval',
    highlights: [
      'RAG evaluation engine over FAISS vector embeddings',
      'Temporal evidence weighting demotes stale sources',
      'Multimodal retrieval feeding one grounded report',
      'Outputs structured, decision-ready startup analysis',
    ],
    features: [
      {
        name: 'FAISS index + retrieval',
        detail: 'Embeddings are indexed for fast ANN lookup before any generation happens.',
      },
      {
        name: 'Temporal weighting',
        detail: 'Recency is a scoring dimension, so the model favours current evidence.',
      },
      {
        name: 'Multimodal retrieval',
        detail: 'Non-text sources participate in the same candidate pool.',
      },
      {
        name: 'Report synthesis',
        detail: 'Generation is constrained to the retrieved context, formatted as analysis.',
      },
    ],
    metrics: [
      { label: 'INDEX', value: 'FAISS' },
      { label: 'MODE', value: 'RAG' },
      { label: 'OUTPUT', value: 'REPORT' },
    ],
    github: 'https://github.com/SakethramSathish/LLM-Generated-Startup-Validator',
    demo: '',
    art: { motif: 'verdict', label: 'An idea document scored on a gauge, with a pass mark and a rejected stamp', accent: { hot: '1', glow: '2', node: '3', edge: '4', dim: '5' } },
    palette: {
      '1': '#E0362B',
      '2': '#FFB627',
      '3': '#F7F1E4',
      '4': '#7A3B2A',
      '5': '#39261D',
      '7': '#E0362B',
      '8': '#131010',
      '9': '#0D0B0A',
    },
    cartridgeColor: '#E0362B',
  },
  {
    id: 'enterokinase',
    title: 'Anthem Enterokinase Platform',
    shortTitle: 'ENTEROKINASE.EXE',
    slug: 'Anthem Enterokinase Website',
    tagline: 'Decoupled microservices, Razorpay B2B billing, Firebase RBAC.',
    description:
      'A production platform with a React/Vite frontend routed to independent Node.js and Python backends, Razorpay B2B payments and dynamic role-based access control.',
    longDescription:
      'Built as a decoupled topology: one React/Vite frontend, custom subdirectory routing into a Node.js service and a Python service that live and deploy independently. Payments run through a Razorpay B2B pipeline, and access is governed by dynamic Firebase Role-Based Access Control so enterprise transactions and platform permissions are enforced server-side rather than cosmetically. Backend directories are deployed outside the public root so environment variables never reach the client bundle.',
    technologies: ['React', 'Vite', 'Node.js', 'Python', 'Firebase', 'Razorpay'],
    category: 'FULL-STACK / PRODUCTION',
    year: '2026',
    status: 'SHIPPED',
    role: 'Architecture + full-stack implementation',
    highlights: [
      'Decoupled microservices topology behind one frontend',
      'Custom subdirectory routing to Node.js and Python services',
      'Razorpay B2B payment pipeline for enterprise transactions',
      'Dynamic Firebase RBAC for platform access control',
    ],
    features: [
      {
        name: 'Split backends',
        detail: 'Node and Python services scale and deploy independently of each other.',
      },
      {
        name: 'Subdirectory routing',
        detail: 'A single origin serves the app and both APIs via explicit route rules.',
      },
      {
        name: 'B2B payments',
        detail: 'Razorpay flow wired for enterprise transaction requirements.',
      },
      {
        name: 'Secrets hygiene',
        detail: 'Backend directories deployed outside the public root — no env leakage.',
      },
    ],
    metrics: [
      { label: 'FRONTEND', value: 'REACT/VITE' },
      { label: 'SERVICES', value: 'NODE + PY' },
      { label: 'AUTH', value: 'FIREBASE RBAC' },
    ],
    // the resume lists only the live domain; the repository was confirmed on the
    // profile itself (checked public, Sept 2026), so both actions are real.
    github: 'https://github.com/SakethramSathish/Anthem_Enzyme_Website',
    demo: 'https://enterokinase.in',
    demoLabel: 'LIVE SITE',
    art: { motif: 'enzyme', label: 'An enzyme clamping a peptide chain and cutting it at the cleavage site, over an assay plate and a bar readout', accent: { hot: '1', glow: '2', node: '3', edge: '4', dim: '5' } },
    palette: {
      '1': '#F2D024',
      '2': '#7ACB4E',
      '3': '#F7F1E4',
      '4': '#5E6B3A',
      '5': '#2F3A20',
      '7': '#FFB627',
      '8': '#101208',
      '9': '#0B0D08',
    },
    cartridgeColor: '#F2D024',
  },
  {
    id: 'cracksense',
    title: 'Smart CrackSense',
    shortTitle: 'CRACKSENSE',
    slug: 'Smart CrackSense',
    tagline: 'Structural health monitoring from images — OpenCV + SVM.',
    description:
      'An AI-powered structural health monitoring system that uses OpenCV image processing and a Support Vector Machine to detect, segment and classify structural anomalies.',
    longDescription:
      'Concrete inspection shouldn\'t need a GPU rack. Smart CrackSense preprocesses surface imagery with OpenCV — denoise, edge emphasis, region extraction — pulls hand-checked shape and intensity features, then classifies crack vs. non-crack with a tuned SVM. The pipeline segments anomalies from visual data and reports them per region, which makes it deployable on ordinary field hardware where deep models would be overkill and too slow.',
    technologies: ['Python', 'OpenCV', 'SVM', 'Scikit-learn', 'NumPy'],
    category: 'COMPUTER VISION',
    year: '2025',
    status: 'COMPLETE',
    role: 'Solo build · CV pipeline + classifier',
    highlights: [
      'OpenCV preprocessing for surface imagery',
      'Feature extraction for crack morphology',
      'SVM classifier for anomaly detection',
      'Runs without GPU dependency',
    ],
    features: [
      {
        name: 'Preprocess',
        detail: 'Grayscale conversion, filtering and edge emphasis to stabilise lighting noise.',
      },
      {
        name: 'Segment',
        detail: 'Thresholding isolates candidate anomaly regions from the surface texture.',
      },
      {
        name: 'Classify',
        detail: 'An SVM decides crack vs. benign from extracted shape/intensity features.',
      },
      {
        name: 'Report',
        detail: 'Per-region results support structural health monitoring decisions.',
      },
    ],
    metrics: [
      { label: 'DETECT', value: 'OPENCV' },
      { label: 'MODEL', value: 'SVM' },
      { label: 'GPU', value: 'NOT NEEDED' },
    ],
    github: 'https://github.com/SakethramSathish/Smart_CrackSense',
    demo: '',
    art: { motif: 'crackscan', label: 'A concrete surface with a crack traced across it, detection brackets and a sensor sweep line', accent: { hot: '1', glow: '2', node: '3', edge: '4', dim: '5' } },
    palette: {
      '1': '#E0362B',
      '2': '#FF7A1A',
      '3': '#7ACB4E',
      '4': '#6B6157',
      '5': '#312B24',
      '7': '#FF7A1A',
      '8': '#121110',
      '9': '#0C0B0A',
    },
    cartridgeColor: '#7ACB4E',
  },
  {
    id: 'micronucleus',
    title: 'Micronucleus Count 2.0',
    shortTitle: 'MICRONUCLEUS',
    slug: 'Micronucleus Count 2.0',
    tagline: 'Whole-slide .jp2 cell counting that retrains itself on expert corrections.',
    description:
      'A computer vision engine for whole-slide cell counting and classification in high-resolution .jp2 medical images, with an RLHF loop that lets domain experts correct predictions and retrain the model on the fly.',
    longDescription:
      'Gigantic slides do not fit in memory, so the pipeline streams them: a Glymur-backed adapter and OpenCV morphology isolate individual cells, and a custom YOLOv8 CNN classifies them without a GPU dependency. Every prediction is then triaged by confidence into a Verification queue and a Doubtful queue, which is where the human comes in — an expert audits the doubtful crops, and the corrections feed an asynchronous retrain pipeline that splits the dataset, trains, and hot-swaps the new weights into the running service with no downtime. That loop is what holds accuracy at 93.3% on the audit set rather than decaying against whatever the first model happened to learn.',
    technologies: ['YOLOv8', 'OpenCV', 'Glymur', 'Streamlit', 'Python'],
    category: 'COMPUTER VISION',
    year: '2026',
    status: 'ACTIVE',
    role: 'AI Automation Intern · Anthem Biosciences',
    highlights: [
      'Streams whole-slide .jp2 images without loading them into memory',
      'Custom YOLOv8 CNN classifies isolated cells with no GPU dependency',
      'Confidence triage into verification and doubtful review queues',
      'Expert corrections retrain and hot-swap weights asynchronously',
    ],
    features: [
      {
        name: 'Whole-slide adapter',
        detail: 'Streaming reads plus morphological extraction isolate single cells surgically.',
      },
      {
        name: 'Human-in-the-loop',
        detail: 'RLHF queue management routes low-confidence predictions to expert review.',
      },
      {
        name: 'Zero-downtime retrain',
        detail: 'Dataset split, training and weight swap run in a background subprocess.',
      },
      {
        name: 'Single-cell sandbox',
        detail: 'Drop in one crop and read its confidence breakdown against the live model.',
      },
    ],
    metrics: [
      { label: 'ACCURACY', value: '93.3%' },
      { label: 'SOURCE', value: '.JP2 SLIDES' },
      { label: 'LOOP', value: 'RLHF / HITL' },
    ],
    // the owner's link for this one — https://github.com/SakethramSathish/Micronucleus_Count
    // — returns 404 and is not in the public repository list as of 2026-09-08, so it is
    // left out rather than shipped as a dead button. Put it here once the repo is public.
    github: '',
    demo: '',
    art: { motif: 'cells', label: 'A whole-slide field of cells, one bracketed because it carries a micronucleus, sorted into verification and doubtful queues over an async retrain loop', accent: { hot: '1', glow: '2', node: '3', edge: '4', dim: '5' } },
    palette: {
      '1': '#E0362B',
      '2': '#F2D024',
      '3': '#F7F1E4',
      '4': '#6B6157',
      '5': '#312B24',
      '7': '#FF7A1A',
      '8': '#121110',
      '9': '#0C0B0A',
    },
    cartridgeColor: '#E0362B',
  },
  {
    id: 'dsa-visualizer',
    title: 'DSA Visualizer',
    shortTitle: 'DSA_VISUALIZER',
    slug: 'DSA Visualizer',
    tagline: 'Step-by-step animation generated from raw C++, Java and Python — no custom API.',
    description:
      'An interactive data structures and algorithms visualizer that generates step-by-step animations straight from source, with an execution sandbox, timeline playback and dynamic memory graphing.',
    longDescription:
      'The hard part of visualising an algorithm is not drawing it, it is getting an honest trace. This runs the code for real inside an isolated subprocess and steps it with the debugger each language already has: GDB/MI for C++, the Java Debug Interface for a live JVM, sys.settrace for Python. Frames and heap objects come back normalised into one JSON trace format — cycles, references and nested structures included — and the client turns that into a scrubbable timeline while a layout engine places arrays, pointers, linked lists, trees and hash maps as they mutate. Write ordinary code in the Monaco editor; the animation is a property of the trace, not of annotations you had to add.',
    technologies: ['Next.js', 'TypeScript', 'FastAPI', 'Monaco', 'Zustand'],
    category: 'DEVELOPER TOOLS',
    year: '2026', // owner-confirmed
    status: '',
    role: '',
    highlights: [
      'Traces real execution — no visualisation API to write into your code',
      'Three language adapters: GDB/MI, Java JDI, Python sys.settrace',
      'Trace normalisation into one JSON format, cycles and references handled',
      'Timeline scrubbing with a live memory layout engine on the other side',
    ],
    features: [
      {
        name: 'Isolated sandbox',
        detail: 'Each run is a separate subprocess behind the gateway rate limit and queue.',
      },
      {
        name: 'Frame-accurate playback',
        detail: 'Scrub forward and back through execution history like a video.',
      },
      {
        name: 'Dynamic graphing',
        detail: 'Arrays, pointers, lists, trees and maps are laid out per historical frame.',
      },
      {
        name: 'Editor first',
        detail: 'Monaco with syntax highlighting, then instant execute against the backend.',
      },
    ],
    metrics: [
      { label: 'LANGUAGES', value: '3' },
      { label: 'TRACE', value: 'NORMALISED' },
      { label: 'EDITOR', value: 'MONACO' },
    ],
    github: 'https://github.com/SakethramSathish/DSA_Visualizer', // owner-supplied link, checked public 2026-09-08
    demo: '',
    art: { motif: 'trace', label: 'A source panel halted on a breakpoint, three language adapters, a memory graph of array cells and linked nodes, and a timeline with its playhead on one step', accent: { hot: '1', glow: '2', node: '3', edge: '4', dim: '5' } },
    palette: {
      '1': '#7ACB4E',
      '2': '#FFB627',
      '3': '#F7F1E4',
      '4': '#8C5A2B',
      '5': '#2E3A1F',
      '7': '#FF7A1A',
      '8': '#101208',
      '9': '#0B0D08',
    },
    cartridgeColor: '#7ACB4E',
  },
  {
    id: 'authenticheck',
    title: 'AuthentiCheck AI',
    shortTitle: 'AUTHENTICHECK',
    slug: 'AuthentiCheck AI',
    tagline: 'A forensic ensemble that separates human prose from LLM boilerplate.',
    description:
      'An enterprise-grade plagiarism and synthetic-text detection platform that combines ML classifiers, stylometry and statistical analysis to catch AI boilerplate with strict, per-sentence evidence.',
    longDescription:
      'One classifier guessing at a whole document is easy to argue with, so nothing here decides alone. A segmenter cuts the text into sentences and four engines score them: stylometry over POS tag ratios and passive constructions, aggressively penalised for the transition phrases and cliches LLMs reach for; structural variance on paragraph-length coefficient of variation and sentence uniformity; statistics on type-token ratio and trigram repetition loops; and a scikit-learn baseline over TF-IDF features for the probabilistic shape of the tokens. The ensemble is calibrated to be as strict as commercial detectors, which lets it catch mixed and heavily edited submissions, and the result is a heat-mapped viewer — per-sentence probability, signal indicators, and the style-shift bursts that a single score would average away.',
    technologies: ['FastAPI', 'React', 'spaCy', 'scikit-learn', 'Prisma'],
    category: 'AI FORENSICS',
    year: '2026', // owner-confirmed
    status: 'ACTIVE',
    role: '',
    highlights: [
      'Four independent engines: stylometric, structural, statistical, ML baseline',
      'Strict calibration aimed at Turnitin-level aggression on mixed text',
      'Heat-mapped document viewer with per-sentence probability and signals',
      'Style-shift and burst detection over clusters a global score hides',
    ],
    features: [
      {
        name: 'Boilerplate penalty',
        detail: 'LLM transition phrases and cliches are scored against, not ignored.',
      },
      {
        name: 'Structural signal',
        detail: 'Paragraph-length CV and sentence uniformity expose synthetic rhythm.',
      },
      {
        name: 'Evidence, not a verdict',
        detail: 'Every sentence carries its engines so a claim can be checked and argued.',
      },
      {
        name: 'Typed pipeline',
        detail: 'FastAPI routing under pytest, Prisma persistence, React and Recharts client.',
      },
    ],
    metrics: [
      { label: 'ENGINES', value: '4' },
      { label: 'CALIBRATION', value: 'STRICT' },
      { label: 'GRANULARITY', value: 'SENTENCE' },
    ],
    github: 'https://github.com/SakethramSathish/AuthentiCheck_AI', // owner-supplied link, checked public 2026-09-08
    demo: '',
    art: { motif: 'forensic', label: 'A document with heat-mapped sentences and one bracketed boilerplate cluster, feeding four scoring engines into a single aggregate bar against a strict threshold', accent: { hot: '1', glow: '2', node: '3', edge: '4', dim: '5' } },
    palette: {
      '1': '#EE5546',
      '2': '#FFB627',
      '3': '#F7F1E4',
      '4': '#8C5A2B',
      '5': '#2E281F',
      '7': '#FF7A1A',
      '8': '#141110',
      '9': '#0E0C0B',
    },
    cartridgeColor: '#EE5546',
  },
  {
    id: 'pixelforge',
    title: 'PixelForge',
    shortTitle: 'PIXELFORGE',
    slug: 'PixelForge',
    tagline: 'A Photoshop-shaped editor on NumPy buffers, with real history and .pfg files.',
    description:
      'A Photoshop-inspired desktop image editor with layered editing, masks, blend modes, brushes, selections, adjustments, filters, transforms, undo/redo, project files, autosave, crash recovery and plugins.',
    longDescription:
      'PySide6 for the interface, NumPy RGBA uint8 arrays as the truth, OpenCV for the operations and Pillow for the file formats — and a deliberately boring seam between them, so no engine imports Qt. Layers are real: raster, group and adjustment layers with opacity, locking, masks, clipping masks and sixteen blend modes, resolved by a compositor with tile caching and invalid regions rather than a full repaint per stroke. Editing is command-based, so undo/redo is history with deltas, snapshots, transactions, coalescing and a memory budget instead of a stack of copies. Work saves to a native .pfg ZIP archive that round-trips layers, masks, guides and previews, autosaves rotate every five minutes, crash recovery runs at boot, and plugins are validated from a manifest and loaded in isolation so a broken one degrades the menu instead of the app.',
    technologies: ['Python', 'PySide6', 'NumPy', 'OpenCV', 'Pillow'],
    category: 'DESKTOP SOFTWARE',
    year: '2026', // owner-confirmed
    status: 'v1.0.0',
    role: '',
    highlights: [
      'Layer, group, adjustment and mask stacks over 16 blend modes',
      'Command-based history: deltas, snapshots, transactions, coalescing',
      'Native .pfg ZIP projects that round-trip layers, masks and previews',
      'Autosave, crash recovery, tile caching and isolated plugin loading',
    ],
    features: [
      {
        name: 'Tool set',
        detail: 'Brush, airbrush, smudge, gradient, text, magic wand, crop, transform, eyedropper.',
      },
      {
        name: 'Selection engine',
        detail: 'Marquee, lasso and wand with add, subtract, intersect, feather and invert.',
      },
      {
        name: 'Colour and filters',
        detail: 'Levels, curves, histogram, plus blur, edge, noise, emboss, posterize, mosaic.',
      },
      {
        name: 'Tested in thirds',
        detail: 'Unit, integration and performance suites guard pixels, history and round trips.',
      },
    ],
    metrics: [
      { label: 'BLEND MODES', value: '16' },
      { label: 'HISTORY', value: 'COMMAND BASED' },
      { label: 'PROJECT', value: '.PFG ZIP' },
    ],
    github: 'https://github.com/SakethramSathish/PixelForge', // owner-supplied link, checked public 2026-09-08
    demo: '',
    art: { motif: 'forge', label: 'A canvas with a marching-ants selection and a brush stroke, a layer stack carrying a mask and an opacity handle, and a histogram with an S-curve under undo and redo arrows', accent: { hot: '1', glow: '2', node: '3', edge: '4', dim: '5' } },
    palette: {
      '1': '#F2D024',
      '2': '#FF7A1A',
      '3': '#F7F1E4',
      '4': '#6E655B',
      '5': '#241F1A',
      '7': '#FFB627',
      '8': '#121009',
      '9': '#0D0B09',
    },
    cartridgeColor: '#F2D024',
  },
];

/**
 * A deliberately locked slot: it is UI, not a claim — it points at the
 * GitHub profile instead of inventing a fifth project.
 */
export const lockedSlot = {
  id: 'locked',
  shortTitle: 'SLOT_05',
  title: 'Locked Cartridge',
  tagline: 'Next build in progress — shipping soon.',
  category: 'ENCRYPTED',
  year: '—',
  status: 'LOCKED',
  technologies: [],
  highlights: [],
  features: [],
  metrics: [],
  github: '',
  demo: '',
  art: { motif: 'lock' },
  palette: {
    '1': '#6E655B',
    '2': '#4A423A',
    '3': '#2E281F',
    '4': '#3A342C',
    '5': '#241F1A',
    '7': '#42502A',
    '8': '#121009',
    '9': '#0D0B09',
  },
  cartridgeColor: '#3A342C',
};

export const categories = ['ALL', ...new Set(projects.map((p) => p.category))];

export const featuredProjectId = projects[0].id;
