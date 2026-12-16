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
    id: 'savory-wiki',
    name: 'Savory Air wiki',
    summary: "A company wiki that Okta provisions over SCIM, with search that follows each person's access right now.",
    proves:
      'Okta is its only writer. Change someone’s groups and the helpdesk agent stops answering from pages they can no longer read.',
    status: 'live',
    // Sign-in is for the invented staff only, so a visitor sees the front page.
    real: ['Okta org', 'SCIM provisioning', 'sign-in', 'retrieval checks', 'audit trail'],
    simulated: ['company', 'people', 'pages'],
    links: { try: 'https://wiki.damiano.dev' }, // repo is private
    stack: ['Okta', 'SCIM', 'Cloudflare Workers', 'D1'],
  },
  {
    id: 'endpoint-drift-agent',
    name: 'Endpoint drift agent',
    summary: "Savory Air's Mac settings live in Git and roll out in rings; an agent explains drift that code can't.",
    proves:
      'Fleet and osquery report what each Mac looks like; plain code halts a rollout that makes things worse, and the agent proposes fixes as pull requests a person reviews.',
    status: 'replay',
    real: ['Fleet', 'osquery', 'two macOS VMs'],
    simulated: ['company', 'the rest of the fleet', 'time'],
    links: { try: 'https://driftagent.damiano.dev/' }, // repo is private
    stack: ['Fleet', 'osquery', 'Python'],
  },
  {
    id: 'cert-inventory',
    name: 'cert-inventory',
    summary: "A read-only inventory of a Mac's or server's certificates, checked against the NSA's post-quantum advisory.",
    proves:
      "Plain code first: rules are data that cite the advisory's page, and anything the tool can't read is listed for review, never passed over.",
    status: 'real-system',
    // No agent and no model. Test certificates were installed in the VM, which is
    // a real macOS install; the tool's inputs are real certificates.
    real: ['certificates from a macOS 27.2 VM', "Apple's and Chrome's root stores", 'TLS servers you name'],
    simulated: [],
    links: { project: '/projects/cert-inventory', repo: 'https://github.com/gayrobot/cert-inventory' },
    stack: ['Python', 'osquery', 'cryptography'],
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
