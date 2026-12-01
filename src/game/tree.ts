/**
 * The Tectonic Tree: permanent upgrades bought with Core Shards, which only
 * a Tectonic Shift gives. A constellation with a spine (Gravity) and three
 * branches (Force, Fortune, Machines). A node can be taken once the node it
 * grows from is owned; costs rise outward, and each line ends in a keystone
 * that changes a rule. Names and texts are in the string table
 * (`tree.<id>`, `tree.<id>.text`).
 */

export type Branch = 'spine' | 'force' | 'fortune' | 'machines';
export const BRANCHES: readonly Branch[] = ['spine', 'force', 'fortune', 'machines'];

export type NodeId =
  // spine: Gravity
  | 'faultLine'
  | 'longMemory'
  | 'aftershocks'
  | 'secondSight'
  | 'longQuake'
  | 'deepFault'
  | 'seismicEar'
  | 'brittleBones'
  | 'plateTectonics'
  // Force
  | 'heavierHead'
  | 'keenEdge'
  | 'copperStart'
  | 'sharpEye'
  | 'powderMonkey'
  | 'ironGrip'
  | 'powderStart'
  | 'wideSwing'
  | 'quickWrists'
  | 'ironStart'
  | 'titansGrip'
  | 'breaker'
  // Fortune
  | 'prospector'
  | 'quickStudy'
  | 'coreSense'
  | 'luckyStrike'
  | 'seedMoney'
  | 'goldenTouch'
  | 'nightOwl'
  | 'rareFinds'
  | 'collectorsEye'
  | 'shardSeeker'
  | 'midas'
  | 'motherLode'
  // Machines
  | 'oiledGears'
  | 'rigStart'
  | 'strongCables'
  | 'burrowStart'
  | 'sharpClaws'
  | 'bigCage'
  | 'overdriveTuning'
  | 'fastFuses'
  | 'extraHands'
  | 'twinBits'
  | 'expressWinch'
  | 'clockwork';

export interface TreeNode {
  id: NodeId;
  branch: Branch;
  /** Place on the constellation: x across (spine at 0), y up (the root at 0). */
  x: number;
  y: number;
  /** The node it grows from (null: the root). */
  from: NodeId | null;
  /** Price in Core Shards. */
  cost: number;
  /**
   * How much it gives: a share for "+x %" nodes, a factor for "x n" ones, a
   * count or a level for the rest. What it means is the node's own rule
   * (Sim.recompute and Sim.beginRun read it; the string table words it).
   */
  value: number;
  /** A keystone changes a rule; it ends its line. */
  keystone: boolean;
}

const n = (id: NodeId, branch: Branch, x: number, y: number, from: NodeId | null, cost: number, value: number, keystone = false): TreeNode => ({
  id, branch, x, y, from, cost, value, keystone,
});

export const TREE: readonly TreeNode[] = [
  // the spine runs straight up from the root
  n('faultLine', 'spine', 0, 0, null, 1, 0.2),
  n('longMemory', 'spine', 0, 1, 'faultLine', 2, 1),
  n('aftershocks', 'spine', 0, 2, 'longMemory', 3, 0.25),
  n('secondSight', 'spine', 0, 3, 'aftershocks', 3, 3),
  n('longQuake', 'spine', 0, 4, 'secondSight', 5, 0.5),
  n('deepFault', 'spine', 0, 5, 'longQuake', 6, 0.4),
  n('seismicEar', 'spine', 0, 6, 'deepFault', 8, 0.3),
  n('brittleBones', 'spine', 0, 7, 'seismicEar', 10, 0.1),
  n('plateTectonics', 'spine', 0, 8, 'brittleBones', 30, 0.25, true),
  // Force: out to the left from the second node, then down
  n('heavierHead', 'force', -1, 1, 'longMemory', 2, 0.15),
  n('keenEdge', 'force', -2, 1, 'heavierHead', 3, 0.05),
  n('sharpEye', 'force', -2, 2, 'keenEdge', 4, 0.25),
  n('copperStart', 'force', -3, 1, 'keenEdge', 6, 1),
  n('powderMonkey', 'force', -4, 1, 'copperStart', 5, 0.25),
  n('powderStart', 'force', -4, 0, 'powderMonkey', 5, 1),
  n('ironGrip', 'force', -5, 1, 'powderMonkey', 6, 0.25),
  n('quickWrists', 'force', -5, 2, 'ironGrip', 8, 0.1),
  n('wideSwing', 'force', -6, 1, 'ironGrip', 6, 0.3),
  n('ironStart', 'force', -6, 0, 'wideSwing', 14, 2),
  n('titansGrip', 'force', -6, -1, 'ironStart', 12, 1.4),
  n('breaker', 'force', -6, -2, 'titansGrip', 30, 100, true),
  // Fortune: out to the right from the fourth node, then up
  n('prospector', 'fortune', 1, 3, 'secondSight', 2, 0.15),
  n('quickStudy', 'fortune', 2, 3, 'prospector', 2, 0.25),
  n('luckyStrike', 'fortune', 2, 2, 'quickStudy', 3, 0.05),
  n('coreSense', 'fortune', 3, 3, 'quickStudy', 4, 1),
  n('seedMoney', 'fortune', 4, 3, 'coreSense', 3, 500),
  n('nightOwl', 'fortune', 4, 4, 'seedMoney', 4, 0.25),
  n('goldenTouch', 'fortune', 5, 3, 'seedMoney', 6, 0.25),
  n('collectorsEye', 'fortune', 5, 2, 'goldenTouch', 6, 0.5),
  n('rareFinds', 'fortune', 6, 3, 'goldenTouch', 5, 1),
  n('shardSeeker', 'fortune', 6, 4, 'rareFinds', 8, 0.1),
  n('midas', 'fortune', 6, 5, 'shardSeeker', 12, 1.4),
  n('motherLode', 'fortune', 6, 6, 'midas', 30, 1, true),
  // Machines: out to the left from the sixth node, then up
  n('oiledGears', 'machines', -1, 5, 'deepFault', 2, 0.25),
  n('strongCables', 'machines', -1, 4, 'oiledGears', 3, 0.25),
  n('rigStart', 'machines', -2, 5, 'oiledGears', 3, 1),
  n('burrowStart', 'machines', -3, 5, 'rigStart', 4, 1),
  n('bigCage', 'machines', -3, 6, 'burrowStart', 5, 0.5),
  n('sharpClaws', 'machines', -4, 5, 'burrowStart', 4, 0.25),
  n('overdriveTuning', 'machines', -5, 5, 'sharpClaws', 5, 0.5),
  n('fastFuses', 'machines', -5, 4, 'overdriveTuning', 6, 0.5),
  n('extraHands', 'machines', -6, 5, 'overdriveTuning', 8, 1),
  n('twinBits', 'machines', -6, 6, 'extraHands', 10, 1.4),
  n('expressWinch', 'machines', -6, 7, 'twinBits', 12, 1.5),
  n('clockwork', 'machines', -6, 8, 'expressWinch', 30, 0.25, true),
];

const BY_ID = new Map(TREE.map((node) => [node.id, node]));

export function treeNode(id: NodeId): TreeNode {
  return BY_ID.get(id)!;
}

export function isNodeId(id: string): id is NodeId {
  return BY_ID.has(id as NodeId);
}

/** Can this node be taken: not owned yet, the node it grows from is, and the shards are there? */
export function canTake(id: NodeId, owned: ReadonlySet<NodeId>, shards: number): boolean {
  const node = treeNode(id);
  return !owned.has(id) && (node.from === null || owned.has(node.from)) && shards >= node.cost;
}

/** Is the node within reach (its parent owned), whatever it costs? */
export function reachable(id: NodeId, owned: ReadonlySet<NodeId>): boolean {
  const from = treeNode(id).from;
  return from === null || owned.has(from);
}

/** Shards the whole tree costs. */
export const TREE_TOTAL = TREE.reduce((sum, node) => sum + node.cost, 0);
