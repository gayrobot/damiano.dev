// Demos shown on /work. A typed list, not a content collection: /work is one
// page, and a collection would need its own list and detail pages and a nav
// entry. `parseDemos` runs when this file is imported, so a bad entry fails the
// build (and tests/demos.test.mjs feeds it bad entries directly).
// To add a demo, add one object to `entries` below.

export type DemoStatus = 'live' | 'replay' | 'in-build' | 'real-system';

// No "planned" on purpose: a demo is listed once something exists.
export const demoStatuses = ['live', 'replay', 'in-build', 'real-system'] as const satisfies readonly DemoStatus[];

// Status labels are text on the page, never colour alone.
export const statusLabels: Record<DemoStatus, string> = {
  live: 'Live',
  replay: 'Replay',
  'in-build': 'In build',
  'real-system': 'Real system',
};

export interface Demo {
  id: string;
  name: string;
  summary: string; // one line
  proves: string; // one line
  status: DemoStatus;
  real: string[];
  simulated: string[]; // empty for real-system
  links: { try?: string; repo?: string; writeup?: string; project?: string };
  stack: string[];
}

const linkKeys = ['try', 'repo', 'writeup', 'project'] as const;
const demoKeys = ['id', 'name', 'summary', 'proves', 'status', 'real', 'simulated', 'links', 'stack'];

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isLine = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '' && !/[\r\n]/.test(v);
const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every(isLine);

/** Checks every entry and throws one error listing all problems. */
export function parseDemos(input: unknown): Demo[] {
  if (!Array.isArray(input)) throw new Error('demos: expected a list');
  const problems: string[] = [];
  const seen = new Set<string>();

  input.forEach((d, i) => {
    const where = isObject(d) && typeof d.id === 'string' ? `demos[${i}] (${d.id})` : `demos[${i}]`;
    const bad = (msg: string) => problems.push(`${where}: ${msg}`);
    if (!isObject(d)) return bad('not an object');

    for (const key of Object.keys(d)) if (!demoKeys.includes(key)) bad(`unknown field "${key}"`);

    if (typeof d.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(d.id)) bad('id must be lowercase-kebab-case');
    else if (seen.has(d.id)) bad('duplicate id');
    else seen.add(d.id);

    for (const key of ['name', 'summary', 'proves'] as const) {
      if (!isLine(d[key])) bad(`${key} must be one non-empty line`);
    }

    const status = d.status;
    if (!demoStatuses.includes(status as DemoStatus)) {
      bad(`status must be one of ${demoStatuses.join(', ')} (got ${JSON.stringify(status)})`);
    }

    if (!isStringList(d.real) || d.real.length === 0) bad('real must list at least one thing');
    if (!isStringList(d.simulated)) bad('simulated must be a list of strings');
    else if (status === 'real-system' && d.simulated.length > 0) bad('a real-system demo has nothing simulated');
    else if (status !== 'real-system' && d.simulated.length === 0) bad('simulated is empty; use status real-system');

    if (!isStringList(d.stack)) bad('stack must be a list of strings');

    if (!isObject(d.links)) bad('links must be an object (use {} for none)');
    else {
      for (const [key, value] of Object.entries(d.links)) {
        if (!(linkKeys as readonly string[]).includes(key)) bad(`unknown link "${key}"`);
        else if (typeof value !== 'string') bad(`links.${key} must be a string`);
        else if (key === 'project' ? !/^\/[a-z0-9/-]*$/.test(value) : !/^https:\/\/\S+$/.test(value)) {
          bad(`links.${key} must be ${key === 'project' ? 'a site path starting with /' : 'an https URL'}`);
        }
      }
    }
  });

  if (problems.length > 0) throw new Error(`Invalid demo data:\n  ${problems.join('\n  ')}`);
  return input as Demo[];
}

const entries: Demo[] = [
  {
    id: 'helpdesk-agent',
    name: 'Helpdesk agent',
    summary: 'An IT helpdesk agent whose every action is governed in code.',
    proves: 'Who asked, who acted for them, who approved, all enforced in code. Approval needs a different person.',
    status: 'live',
    real: ['model', 'governance code', 'audit trail', 'evals'],
    simulated: ['company', 'people', 'devices', 'runbooks'],
    links: { try: 'https://hddemo.damiano.dev', project: '/projects/helpdesk-agent', repo: 'https://github.com/gayrobot/helpdesk-agent' },
    stack: ['Claude', 'Okta', 'Cloudflare Workers'],
  },
  {
    id: 'identity-lifecycle-agent',
    name: 'Identity lifecycle agent',
    summary: 'An agent for identity lifecycle work, starting with leavers.',
    proves:
      'An Okta leaver event starts it; plain code does what it safely can; the agent chases the exceptions in systems other departments own.',
    status: 'replay',
    // The replays use hand-written transcripts for the agent's side; no model runs in them.
    real: ['tool gate', 'rules'],
    simulated: ['company', 'people', 'systems', 'time', "the agent's turns (hand-written transcripts)"],
    links: { try: 'https://lifecycle.damiano.dev' }, // repo is private
    stack: ['Okta'],
  },
  {
    id: 'hr-offboarding-agent',
    name: 'HR offboarding agent',
    summary: 'An HR person offboards a leaver by asking her own agent, with no IT ticket.',
    proves:
      'The agent only proposes; plain code checks the HR person and her authority in Okta before suspending the leaver, and logs who acted for whom.',
    status: 'replay',
    // The public replay is the scripted run: no model, and a fake Okta.
    // The hosted run with the real model and real Okta is owner-only behind Access.
    real: ['authority checks', 'rules', 'audit trail'],
    simulated: ['company', 'people', 'HR system', 'Okta (in the replay)', "the agent's turns (scripted)"],
    links: { try: 'https://lifecycle.damiano.dev/hr-offboarding/' }, // repo is private
    stack: ['Claude', 'Okta', 'Cloudflare Workers'],
  },
  {
    id: 'netstack',
    name: 'netstack',
    summary: 'My home network, with an AI agent managing it.',
    proves:
      "An agent running a real network under rules it can't loosen: read freely, ask before every write, fresh backup before risky actions.",
    status: 'real-system',
    real: ['a home network'],
    simulated: [],
    links: { project: '/projects/netstack', repo: 'https://github.com/gayrobot/netstack' },
    stack: ['Claude Code', 'MCP', 'UniFi'],
  },
];

export const demos: Demo[] = parseDemos(entries);
