// Category -> CSS class for the color-coded badges.
export const CATEGORY_CLASS: Record<string, string> = {
  Security: 'offsec',
  Python: 'python',
  'AI & Systems': 'ai',
  Notes: 'milestone',
};

export function badgeClass(tag: string): string {
  return CATEGORY_CLASS[tag] ?? 'other';
}

export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}`;
}

export interface Project {
  name: string;
  category: 'Security' | 'Python' | 'AI & Systems';
  summary: string;
  repo?: string;
}

export const projects: Project[] = [
  {
    name: 'safetensors-audit',
    category: 'AI & Systems',
    summary:
      'Zero-PyTorch .safetensors binary inspector, NaN/Inf & sparsity profiler, layer diff, and RFC 6962 Merkle + Ed25519 bit-level verifier.',
    repo: 'https://github.com/CharlesMcGowen/safetensors-audit',
  },
  {
    name: 'agent-budget-gate',
    category: 'AI & Systems',
    summary:
      'Zero-dependency SQLite WAL admission gate for multi-agent LLM loops: atomic token reservations, handoff size limits, read-only fanout caps, and SHA-256 task deduplication.',
    repo: 'https://github.com/CharlesMcGowen/agent-budget-gate',
  },
  {
    name: 'Erika',
    category: 'Security',
    summary:
      'CLI email monitor for spotting fake-recruiter phishing and fraud, with Gmail OAuth2 support and threat scoring.',
    repo: 'https://github.com/CharlesMcGowen/Erika',
  },
  {
    name: 'Nmap Timing Visualizer',
    category: 'Security',
    summary:
      'Interactive browser visualizer for Nmap timing templates (T0–T5) with sliders for scan speed, parallelism, and probe timing.',
    repo: 'https://github.com/CharlesMcGowen/NmapTimingTemplateVisualizer',
  },
  {
    name: 'AzureOrder365',
    category: 'Security',
    summary: 'Web app for visualizing Azure security logs with threat-intel analysis and interactive mapping.',
    repo: 'https://github.com/CharlesMcGowen/AzureOrder365',
  },
  {
    name: 'Phred',
    category: 'Security',
    summary:
      'Phishing simulation dashboard for security awareness training with campaign metrics and activity feeds.',
    repo: 'https://github.com/CharlesMcGowen/LivingArchive-Phred-demo',
  },
  {
    name: 'Raw-socket HTTP Smugglers & Scanners',
    category: 'Python',
    summary: 'Stdlib socket and ssl scripts for byte-level HTTP framing tests, plus S3 and AEM recon scanners.',
  },
  {
    name: 'Sabrina / OpenRogueColony',
    category: 'AI & Systems',
    summary:
      'Multi-agent orchestration framework for local GPU fleets, Lean 4 proof verification, and tool-use experiments.',
    repo: 'https://github.com/CharlesMcGowen/Sabrina-Console',
  },
  {
    name: 'Safe Agentic Security Benchmarking',
    category: 'AI & Systems',
    summary:
      'Static regex/AST validation, safety-guard checks, and paired A/B skill evaluations on local models.',
    repo: 'https://github.com/CharlesMcGowen/Safe-Agentic-Security-Assessment-and-Non-Linear-Skill-Benchmarking',
  },
  {
    name: 'Privacy-First Resume Review',
    category: 'AI & Systems',
    summary: 'Client-side AI resume analysis tool that runs locally without sending user data to a backend.',
    repo: 'https://github.com/CharlesMcGowen/Privacy-First-Resume-Review',
  },
];
