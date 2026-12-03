/**
 * ============================================================================
 *  SKILL MODULES — powers the interactive "module tree".
 *  `level` is a self-assessed 0-100 readout; `note` is what appears in the
 *  inspector panel when a technology is hovered or focused.
 *  Add a module or a tech and the UI picks it up automatically.
 * ============================================================================
 */

export const modules = [
  {
    id: 'languages',
    code: 'MOD_01',
    name: 'LANGUAGES',
    glyph: 'chip',
    accent: '#FF7A1A',
    blurb: 'Core working languages, chosen per problem rather than per trend.',
    skills: [
      { name: 'Python', level: 93, note: 'Primary language — CV pipelines, FastAPI services, LangGraph agents.' },
      { name: 'JavaScript', level: 88, note: 'React frontends and Node.js service layers.' },
      { name: 'Dart', level: 72, note: 'Flutter cross-platform app development.' },
      { name: 'SQL', level: 84, note: 'PostgreSQL schema design and relational queries.' },
      { name: 'NoSQL', level: 78, note: 'MongoDB documents and Firebase Firestore rules.' },
    ],
  },
  {
    id: 'frontend',
    code: 'MOD_02',
    name: 'FRONTEND & MOBILE',
    glyph: 'eye',
    accent: '#FFB627',
    blurb: 'Interfaces that survive real users: state, routing, accessibility, speed.',
    skills: [
      { name: 'React.js', level: 90, note: 'Component architecture behind shipped product UIs.' },
      { name: 'Vite', level: 86, note: 'Build tooling and subdirectory-routed deployments.' },
      { name: 'Tailwind CSS', level: 88, note: 'Design-system styling with token-driven themes.' },
      { name: 'Streamlit', level: 89, note: 'Internal dashboards for HITL audit workflows.' },
      { name: 'Flutter', level: 74, note: 'Cross-platform mobile clients in Dart.' },
      { name: 'HTML5 / CSS3', level: 92, note: 'Semantic markup, responsive layout, accessibility.' },
    ],
  },
  {
    id: 'backend',
    code: 'MOD_03',
    name: 'BACKEND & APIs',
    glyph: 'layers',
    accent: '#F2D024',
    blurb: 'Services, routing and contracts — where AI features actually become products.',
    skills: [
      { name: 'FastAPI', level: 87, note: 'Typed Python API services for inference endpoints.' },
      { name: 'Node.js', level: 85, note: 'Standalone services routed alongside Python backends.' },
      { name: 'REST APIs', level: 90, note: 'Resource contracts, auth boundaries, versioned routes.' },
      { name: 'Microservices', level: 82, note: 'Decoupled topology with independent deploy units.' },
      { name: 'Server routing', level: 84, note: 'Custom subdirectory routing from one public origin.' },
    ],
  },
  {
    id: 'aiml',
    code: 'MOD_04',
    name: 'AI / ML & DATA SCIENCE',
    glyph: 'brain',
    accent: '#E0362B',
    blurb: 'Generative AI and machine vision — from prompt design to eval to deployment.',
    skills: [
      { name: 'LangGraph', level: 88, note: 'Stateful multi-agent orchestration graphs.' },
      { name: 'LangChain', level: 86, note: 'Chains, loaders and tool wiring for LLM apps.' },
      { name: 'RAG', level: 89, note: 'Retrieval-augmented generation with evidence weighting.' },
      { name: 'Gemini API', level: 87, note: 'Generation backend for agent and summariser builds.' },
      { name: 'LLMs / Prompt Eng.', level: 88, note: 'Structured prompting, review agents, output contracts.' },
      { name: 'PyTorch', level: 78, note: 'Model training and fine-tuning workflows.' },
      { name: 'Hugging Face', level: 80, note: 'Transformer pipelines and document loaders.' },
      { name: 'TensorFlow', level: 72, note: 'Experimenting and retraining classic vision models.' },
      { name: 'YOLO', level: 84, note: 'Custom YOLOv8 CNN for large-image classification.' },
      { name: 'OpenCV', level: 90, note: 'Segmentation, feature extraction, pre-processing.' },
      { name: 'Scikit-learn', level: 85, note: 'SVM classifiers and classical ML evaluation.' },
      { name: 'NLP', level: 82, note: 'Summarisation and text analysis pipelines.' },
      { name: 'Neural Networks', level: 79, note: 'Architecture fundamentals behind the vision work.' },
      { name: 'NumPy / Pandas', level: 91, note: 'Array maths, dataframe wrangling, report prep.' },
    ],
  },
  {
    id: 'data',
    code: 'MOD_05',
    name: 'DATABASES & TOOLING',
    glyph: 'folder',
    accent: '#7ACB4E',
    blurb: 'Storage, vector search and the tooling loop that keeps teams fast.',
    skills: [
      { name: 'PostgreSQL', level: 84, note: 'Relational core for product data and analytics.' },
      { name: 'MongoDB', level: 80, note: 'Document stores for flexible ingestion schemas.' },
      { name: 'Neo4j', level: 70, note: 'Graph modelling for relational domain data.' },
      { name: 'FAISS', level: 87, note: 'Vector index powering retrieval candidates.' },
      { name: 'Vector DBs', level: 83, note: 'Embedding stores for semantic search.' },
      { name: 'Firebase', level: 84, note: 'Auth, Firestore and dynamic RBAC rules.' },
      { name: 'Git / GitHub', level: 90, note: 'Branching, reviews, releases — daily driver.' },
      { name: 'Postman', level: 85, note: 'API contract testing and debugging.' },
    ],
  },
  {
    id: 'cloud',
    code: 'MOD_06',
    name: 'CLOUD & DEVOPS',
    glyph: 'cloud',
    accent: '#C24A12',
    blurb: 'Deploy, observe, contain. Serverless first when the workload allows it.',
    skills: [
      { name: 'AWS Lambda', level: 82, note: 'Event-driven transcript → CSV processing.' },
      { name: 'Amazon S3', level: 83, note: 'Object storage as pipeline input and archive.' },
      { name: 'AWS EC2', level: 74, note: 'Hosted services and self-managed environments.' },
      { name: 'CloudWatch', level: 71, note: 'Logs and alarms for serverless functions.' },
      { name: 'GCP', level: 76, note: 'GenAI learning path and cloud service usage.' },
      { name: 'Serverless design', level: 79, note: 'Zero-ops paths for burst workloads.' },
      { name: 'Docker', level: 78, note: 'Containerised dev parity and deployable units.' },
      { name: 'NVIDIA platforms', level: 70, note: 'Accelerated tooling for vision experiments.' },
    ],
  },
];

/** Marquee ticker strip content (visual rhythm, not a data claim). */
export const ticker = [
  'LLM AGENT SYSTEMS',
  'RETRIEVAL-AUGMENTED GENERATION',
  'COMPUTER VISION',
  'FASTAPI SERVICES',
  'REACT INTERFACES',
  'STATEFUL GRAPHS',
  'AWS SERVERLESS',
  'VECTOR SEARCH',
  'HITL AUDIT LOOPS',
  'MICROSERVICE ROUTING',
];

export const moduleCount = modules.length;
export const skillCount = modules.reduce((n, m) => n + m.skills.length, 0);
