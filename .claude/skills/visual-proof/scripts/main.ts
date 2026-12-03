// visual-proof: the run, step by step, each step written to the record as it ends (R8).
//   run --base <ref> (--head <ref> | --worktree) --scene <name> [--out <dir>] [--keep]
//   try (--head <ref> | --worktree) --scene <name> [--out <dir>] [--keep]
//               one build, one take: the stills and their probes, to check a new scene before a run
//   scenes      lists the scenes
//   take <cfg>  one take in this process (the run starts these)
// Exit: 0 done, 2 usage, 3 stopped (STOP <code>: the user decides), 1 internal error.
// Nothing leaves the machine (R6): no push, no PR or issue edit, no upload; the images stay local.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { chromium } from '@playwright/test';
import { SCENES } from '../scenes/index.js';
import { checkTakes, settleScratch, type TakeFailed } from './checks.js';
import { compose, copyStills, GITHUB_IMAGE_LIMIT } from './compose.js';
import { addNodeModules, buildTree, bundleOf, changedFiles, configDigest, contained, copyState, exportTree, git, libraryRuns, makeClone, makeFixtureRepo, makeScratch, NESTED_SANDBOX, probeSandbox, readDataRepo, resolveRev, revisionEnv, SANDBOX_EXEC, sandboxedBundle, sandboxProfile, scanClone, snapshotSessions, stateDigest, worktreeRev, withScratchGit, type BuiltBundle, type Rev } from './prepare.js';
import { bundleHits, dataTexts, privacyHits, runTexts, screen, servedTexts, type Hit, type Scanned } from './privacy.js';
import { commandLine, RunRecord, redact, uniqueName, type Literal } from './record.js';
import { DATA_PATHS, dataPathsTouched, ended, LIMITS, missingTools, noViewChange, privacyStop, readRegular, Stop, takeFailure, takeLogOf } from './rules.js';
import { partsOf, type Scene, type ScenePart, type Served, type TakeLog } from './scene.js';
import { preflightDrones, readersOf, readServed } from './served.js';
import { summaryText, type RunSummary } from './summary.js';
import { takeMain, type TakeConfig } from './take.js';

const USAGE = 'usage: vp.sh run --base <ref> (--head <ref> | --worktree) --scene <name> [--out <dir>] [--keep]\n       vp.sh try (--head <ref> | --worktree) --scene <name> [--out <dir>] [--keep]\n       vp.sh scenes\n';
const SIDES = ['before', 'after'] as const;
const STATE_FILES = ['layout.json', 'snapshot.json', 'beacons.json', 'chart.json', 'config.json'];

interface RunArgs { mode: 'run' | 'try'; base: string; head: string | null; worktree: boolean; scene: string; out: string | null; keep: boolean }

function parseRun(argv: string[], mode: RunArgs['mode']): RunArgs | string {
  const a: RunArgs = { mode, base: '', head: null, worktree: false, scene: '', out: null, keep: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = () => argv[++i] ?? '';
    if (k === '--base') a.base = v();
    else if (k === '--head') a.head = v();
    else if (k === '--worktree') a.worktree = true;
    else if (k === '--scene') a.scene = v();
    else if (k === '--out') a.out = v();
    else if (k === '--keep') a.keep = true;
    else return `unknown option ${JSON.stringify(k)}`;
  }
  if (!a.base && mode === 'run') return '--base is required';
  if (a.base && mode === 'try') return 'try takes no --base: it builds the head only';
  if ((a.head === null) === !a.worktree) return 'give one of --head <ref> or --worktree';
  if (!a.scene) return `--scene is required (one of ${Object.keys(SCENES).join(', ')})`;
  return a;
}

const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/** What one build serves that moves Home, read by its own readers under the sandbox (`main.js served`), as its takes read it. */
function sandboxedServed(self: string, build: string, clone: string, side: string, profile: string, claudeDir: string): Served {
  const c = contained(process.execPath, [self, 'served', build, clone], profile);
  const r = spawnSync(c.cmd, c.args, { encoding: 'utf8', maxBuffer: 1 << 26, timeout: LIMITS.step, env: revisionEnv(process.env, { CLAUDE_CONFIG_DIR: claudeDir }) });
  if (r.status === 0) return JSON.parse(r.stdout) as Served;
  throw new Stop('build-failed', `the ${side} build's crew and debris readers couldn't run under the sandbox (${ended(r, LIMITS.step)})`, `${r.stderr ?? ''}`.trimEnd().split('\n').slice(-5));
}

/** Counts only: never a name (the crew view holds the authors' names). */
const servedWords = (x: Served) => `${x.crew ? `a crew of ${x.crew.total}` : 'no crew'}, ${x.debris ? `${x.debris.placed} debris pieces placed` : 'no debris'}`;
const block = (lines: readonly string[]) => ['```', ...lines, '```'];

async function run(a: RunArgs): Promise<number> {
  const cwd = process.cwd();
  const top = git(cwd, 'rev-parse', '--show-toplevel').trim();
  const main = dirname(realpathSync(git(cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim()));
  const evidence = a.out ?? join(main, '.archive', 'docs', 'hackathon', 'evidence');
  if (!existsSync(evidence)) { process.stdout.write(`STOP bad-input: no folder for the record at ${relative(main, evidence) || evidence}; pass --out <dir>\n`); return 3; }
  const scene = SCENES[a.scene];
  if (!scene) { process.stdout.write(`STOP bad-input: no scene ${a.scene}; the scenes are ${Object.keys(SCENES).join(', ')}\n`); return 3; }
  let base: Rev, head: Rev;
  try {
    head = a.worktree ? worktreeRev(top) : resolveRev(top, a.head!);
    base = a.mode === 'try' ? head : resolveRev(top, a.base);
  } catch (e) {
    if (e instanceof Stop) { process.stdout.write(`STOP ${e.code}: ${e.message}\n`); return 3; }
    throw e;
  }
  // The record and the scratch dir share a name, never one an earlier run used
  const trying = a.mode === 'try';
  let id = uniqueName(evidence, trying ? `visual-proof-try-${head.short}-${scene.name}` : `visual-proof-${base.short}-${head.short}-${scene.name}`, ['.md', '']);
  // /tmp itself, resolved: on macOS it is a symlink, and the server refuses state behind one (Rule 2)
  const tmp = realpathSync('/tmp');
  while (existsSync(join(tmp, id))) id = uniqueName(evidence, `${id}-r`, ['.md', '']);
  const scratch = join(tmp, id);
  const out = join(evidence, id);
  const literals: Literal[] = [
    { name: '$SCRATCH', value: scratch }, { name: '$SCRATCH', value: join('/tmp', id) },
    { name: '$MAIN', value: main }, { name: '$CHECKOUT', value: top }, { name: '$HOME', value: homedir() }, { name: '$TMPDIR', value: realpathSync(tmpdir()) },
  ];
  // The commit subjects, the scene's words and the changed paths go into the record, captions and summary: scanned before any is written (PR #199 5b136d3c, Qodo 878c1941)
  const branch = git(top, 'branch', '--show-current').trim();
  const changed = trying ? null : changedFiles(top, base, head);
  const early = privacyHits(runTexts({ base, head, scene, refs: [...(a.base ? [a.base] : []), a.head ?? '--worktree'], branch, ...(changed ? { changed } : {}) }), { literals });
  if (early.length) {
    process.stdout.write(`STOP privacy: ${early.length} hit${early.length === 1 ? '' : 's'} in what the run would write; nothing was written\n`);
    for (const h of early) process.stdout.write(`  ${h.rule} in ${h.where}: ${h.excerpt}\n`);
    return 3;
  }
  // The record's command runs the run again as given, --out and --keep too; the summary's leaves out --out (Qodo be4d46f6, #333)
  const command = commandLine(a, 'summary');
  const record = RunRecord.create(join(evidence, `${id}.md`), trying ? `visual-proof try: ${head.short}, scene ${scene.name}` : `visual-proof: ${base.short} → ${head.short}, scene ${scene.name}`, [
    `Command: \`${commandLine(a, 'record', top, cwd)}\``,
    ...(trying ? ['A try: one build and one take, to check the scene; no before, no comparison, no GIF.'] : [`Base (before): \`${base.sha}\` ${base.subject}`]),
    `Head (after): ${head.worktree ? `the working tree on \`${head.sha}\` (changes sha256 ${head.diffHash})` : `\`${head.sha}\``} ${head.subject}`,
    `Scene: ${scene.name}: ${scene.summary}`,
    `Checkout: $CHECKOUT, branch ${branch || '(detached)'}; the skill's tools at \`${git(top, 'rev-parse', '--short', 'HEAD').trim()}\`${git(top, 'status', '--porcelain', '--', '.claude/skills/visual-proof').trim() ? ' with uncommitted changes' : ''}`,
    `Scratch: $SCRATCH (builds, data clone, raw takes); images and summary: ${relative(main, out)}/`,
    'Paths: $MAIN is the main checkout, $CHECKOUT this checkout, $SCRATCH the run\'s temp dir.',
  ], literals);
  const say = (line: string) => process.stdout.write(`${redact(line, literals)}\n`);
  // Paths on the terminal are absolute, for the agent to open as they are; the record and summary keep $MAIN
  const where = (path: string) => process.stdout.write(`${path}\n`);
  // A command's output, a stop's words: into the record only if the scan finds nothing once this machine's paths are names (PR #199 r2)
  const screened = (lines: readonly string[], what: string) => screen(lines.map((l) => redact(l, literals)), what, { literals: [] });
  // Text a revision made (its dist/web, its data), scanned as it is: any hit stops the run before the record names it (Qodo 648df95e, 878c1941)
  const machinePaths = literals.map((l) => ({ name: `this machine's path (${l.name})`, value: l.value }));
  const refuse = (hits: readonly Hit[]) => { const leak = privacyStop(hits); if (leak) throw leak; };
  process.stdout.write(`record: ${record.path}\n`);
  // Made only now, with the record, and inside the try, so every exit from here on goes through the catch below
  // (Qodo 2abd3347, #330; aa13036f): which settles the scratch dir only once this run made it (makeScratch never
  // takes over a dir that is there, and removes its own when it can't finish it)
  let scratchMade = false;
  try {
    makeScratch(scratch);
    scratchMade = true;
    // 1. Tools
    const node = process.versions.node.split('.').map(Number);
    const has = (cmd: string, args: string[]) => spawnSync(cmd, args, { encoding: 'utf8' }).status === 0;
    const found = {
      node: node[0]! > 20 || (node[0] === 20 && node[1]! >= 19),
      git: has('git', ['--version']), tar: has('tar', ['--version']),
      node_modules: existsSync(join(top, 'node_modules', '@playwright', 'test')) && existsSync(join(top, 'node_modules', '.bin', 'tsc')),
      chromium: existsSync(chromium.executablePath()),
      sandbox: process.platform === 'darwin' && existsSync(SANDBOX_EXEC),
    };
    // Every process that runs a revision's code is contained (PR #199 6683b8a2): no credential store read,
    // no write outside the scratch and temp dirs, no network but localhost, and no token in its environment
    const profile = sandboxProfile({ home: homedir(), env: process.env, writable: [scratch, '/private/tmp', '/private/var/folders', tmpdir(), join(homedir(), '.npm')] });
    record.step('Tools', [`node ${process.versions.node}; ${Object.entries(found).map(([k, v]) => `${k} ${v ? 'found' : 'MISSING'}`).join(', ')}`,
      'No image tool is needed: PNG, GIF and the captions are the skill\'s own TypeScript.',
      "Each build, the data scan, the scene's CLI steps and every take run under sandbox-exec: no credential store, no write outside $SCRATCH and the temp dirs, localhost only, an allowlisted environment."]);
    const missing = missingTools(found);
    if (missing) throw missing;
    // Already sandboxed, no build could start: say so, rather than a build-failed with exit 71
    if (probeSandbox() === 'nested') throw new Stop('tool-missing', NESTED_SANDBOX, ['sandbox: run the skill from a shell that is not itself sandboxed (not the agent runner\'s checks or a sandboxed Bash tool)']);

    // 2. The change (its paths passed the early scan)
    const sides = trying ? (['after'] as const) : SIDES;
    const data = changed ? dataPathsTouched(changed) : [];
    if (changed) record.step('The change', [`${changed.length} paths differ between base and head:`, ...block(changed), data.length ? `Data paths touched (R12): ${data.join(', ')}` : `No path that makes or serves the data is touched (R12: ${DATA_PATHS.join(', ')}).`]);
    if (changed && !changed.length) throw new Stop('no-view-change', 'base and head are the same tree');

    // 3. Builds. What each build wrote into dist/web is scanned before it is named here, served or filmed (Qodo 648df95e)
    const trees = { before: join(scratch, 'base'), after: join(scratch, 'head') };
    const bundles = {} as Record<(typeof SIDES)[number], BuiltBundle>;
    const library = libraryRuns(top);
    const self = process.argv[1]!;
    for (const side of sides) {
      const rev = side === 'before' ? base : head;
      const cmds = [...exportTree(top, rev, trees[side], join(scratch, `${side}.tar`)), ...addNodeModules(top, trees[side])];
      const { ms } = buildTree(trees[side], join(scratch, `build-${side}.log`), side, profile);
      // Read under the sandbox: a process the build left could swap a link in (Qodo af83b6b5)
      bundles[side] = sandboxedBundle(self, trees[side], side, profile);
      refuse(bundleHits(side, bundles[side].contents.map((f) => ({ path: f.path, bytes: Buffer.from(f.base64, 'base64') })), { literals: machinePaths, library }));
      record.step(`Build ${side} (${rev.short})`, [...block(screened([...cmds, `sandbox-exec npm run build   # in ${trees[side]}, ${secs(ms)}, output in $SCRATCH/build-${side}.log`], `the ${side} build step`)),
        `dist/web: ${bundles[side].files.join(', ')}; sha256 ${bundles[side].digest}`]);
    }

    // 4. R11 and R12
    const same = trying ? null : noViewChange(bundles.before, bundles.after);
    if (!trying) record.step('View change? (R11, R12)', [same ? same.message : `yes: the bundles differ (${bundles.before.digest.slice(0, 12)} → ${bundles.after.digest.slice(0, 12)})`,
      data.length ? `the diff touches what the data is made of: ${data.join(', ')}` : 'the data is made the same way on both sides']);
    if (same) throw same;
    if (data.length) throw new Stop('data-change', `the diff touches what the snapshot and layout are made of (${data.join(', ')}): both builds would no longer see the same data. Ask whether to film it anyway with a scene whose data doesn't depend on it`);

    // 5. The data
    const cliTree = trees[sides[0]];
    const clone = join(scratch, 'repo'), claudeDir = join(scratch, 'claude-empty'), stateStart = join(scratch, 'state-start');
    mkdirSync(claudeDir);
    const cli = join(cliTree, 'dist', 'cli.js');
    // Every git call in the data repo turns off core.fsmonitor and hooks (#447), a scene's own builder's too
    const made = scene.repo ? await withScratchGit(() => scene.repo!(clone))
      : scene.fixture ? makeFixtureRepo(scene.fixture.files, scene.fixture.at, clone, scene.fixture.earlier) : makeClone(main, resolveRev(top, scene.repoAt ?? base.sha).sha, clone);
    // Its git config as the run made it: once the revision's scan and CLI steps have run in it, it is read only if unchanged (#447)
    const dataConfig = configDigest(clone, scratch);
    const dataCmds = [...made, ...scanClone(cli, clone, scene.roots ?? ['src'], claudeDir, profile)];
    const state = join(clone, '.git', 'commet');
    // What the revision's scan wrote, read only as regular files under the scratch dir (#241)
    const layout = JSON.parse(readRegular(scratch, join(state, 'layout.json'), "the data clone's layout").toString('utf8')) as import('../../../../src/core/contract/layout.js').LayoutV1;
    const setupCmds: string[] = [];
    const sceneStep = <T>(what: string, f: () => T): T => {
      try { return f(); } catch (e) { if (e instanceof Stop) throw e; throw new Stop('scene-unreachable', `scene ${scene.name} ${what}: ${e instanceof Error ? e.message : String(e)}`); }
    };
    sceneStep('setup', () => scene.setup?.({
      layout,
      cli: (...args) => {
        setupCmds.push(`node ${cli} ${args.join(' ')}`);
        const c = contained(process.execPath, [cli, ...args], profile);
        const r = spawnSync(c.cmd, c.args, { cwd: clone, encoding: 'utf8', timeout: LIMITS.step, env: revisionEnv(process.env, { CLAUDE_CONFIG_DIR: claudeDir }) });
        if (r.status !== 0) throw new Stop('scene-unreachable', `scene setup: commet ${args[0]} ${r.status === null ? ended(r, LIMITS.step) : `exited ${r.status}`}`, `${r.stdout}${r.stderr}`.trimEnd().split('\n').slice(-5));
        return r.stdout;
      },
    }));
    const sessions = snapshotSessions(state, scratch);
    copyState(state, stateStart, scratch); // each file as readRegular reads it: never through a link (#241)
    // HEAD and the files, by git under the sandbox with fsmonitor and hooks off, once the config is unchanged (#447)
    const { repoAt, files } = readDataRepo(clone, profile, dataConfig, scratch);
    const filesJson = join(scratch, 'files.json');
    writeFileSync(filesJson, JSON.stringify(files));
    const parts = sceneStep('parts', () => partsOf(scene));
    // What each build serves that moves Home (the crew's ship, the debris shells), read by its own readers under the
    // sandbox as its takes will read it: the scene's drones are placed from each build's own Home (Qodo efca26c0, #374)
    const served = Object.fromEntries(sides.map((side) => [side, sandboxedServed(self, trees[side], clone, side, profile, claudeDir)]));
    const drones = sceneStep('drones', () => preflightDrones(scene, parts, { layout, files }, served));
    // The repo's subject, and the roots and state files the base build's scan wrote: scanned before the record names them (Qodo 878c1941)
    const roots = JSON.stringify(layout.source.roots), startState = stateDigest(stateStart);
    refuse(privacyHits(dataTexts({ subject: repoAt.subject, roots, state: startState }), { literals: [...machinePaths, { name: 'the data clone path', value: clone }] }));
    record.step('The data (R12)', [...block(screened([...dataCmds, ...setupCmds], 'the data step')),
      `${scene.fixture || scene.repo ? "the scene's own repo" : 'clone'} at \`${repoAt.sha}\` ${repoAt.subject}; ${layout.planets.length} planets; roots ${roots}; ${files.length} files`,
      `snapshot sessions: ${sessions} (--no-ingest, CLAUDE_CONFIG_DIR empty); scripted drones: ${drones}`,
      `what moves Home, as each build serves it: ${Object.entries(served).map(([side, x]) => `${side}: ${servedWords(x)}`).join('; ')}`,
      'state every take starts from:', ...block(startState)]);
    if (sessions) throw new Stop('data-change', `the scan read ${sessions} agent sessions; it must read none (--no-ingest)`);

    // 6. Takes: two per build, each in its own process and browser. A take that fails stops the takes; the stop waits for step 7
    const takes: Record<string, { side: (typeof SIDES)[number]; dir: string; log: TakeLog; ms: number }> = {};
    let failed: TakeFailed | undefined;
    takes: for (const side of sides) {
      for (const n of trying ? [1] : [1, 2]) {
        const name = `${side}-${n}`, dir = join(scratch, 'takes', name);
        mkdirSync(dir, { recursive: true });
        const cfg: TakeConfig = { build: trees[side], clone, stateStart, filesJson, scene: scene.name, out: dir, claudeDir };
        writeFileSync(join(dir, 'take.json'), JSON.stringify(cfg, null, 1));
        const t0 = Date.now();
        const c = contained(process.execPath, [self, 'take', join(dir, 'take.json')], profile);
        // A take that never exits (a server left listening) is stopped at its limit, not waited on (Qodo 593417e0, #340)
        const r = spawnSync(c.cmd, c.args, { encoding: 'utf8', maxBuffer: 1 << 26, timeout: LIMITS.take, env: revisionEnv(process.env, { CLAUDE_CONFIG_DIR: claudeDir }) });
        const ms = Date.now() - t0;
        let log: TakeLog | null = null;
        if (r.status === 0) {
          // a log swapped for a link stops the run (#241); one that isn't JSON is a take that wrote no readable log
          try { log = takeLogOf<TakeLog>(dir, scratch); } catch (e) { if (e instanceof Stop) throw e; log = null; }
        }
        if (!log) {
          // its output goes into the record only if the privacy scan passes it (PR #199 10bde0e3); its dir goes in step 7
          const tail = `${r.stdout}${r.stderr}`.trimEnd().split('\n').slice(-12);
          record.step(`Take ${name}`, [`sandbox-exec node <tools>/main.js take $SCRATCH/takes/${name}/take.json: ${ended(r, LIMITS.take)} after ${secs(ms)}${r.status === 0 ? ', no readable log' : ''}`,
            ...block(screened(tail, `take ${name}`))]);
          failed = { name, dir, error: r.status === 0 ? new Error(`take ${name} wrote no readable log`) : r.status === null && r.error ? new Error(`take ${name} ${ended(r, LIMITS.take)}`) : takeFailure(name, r.status, r.stdout ?? '') };
          break takes;
        }
        takes[name] = { side, dir, log, ms };
        // notes and page errors wait for the privacy scan (step 7) before they are written
        record.step(`Take ${name}`, [`sandbox-exec node <tools>/main.js take $SCRATCH/takes/${name}/take.json: ${log.frames.length} frames in ${secs(ms)}; stills ${log.stills.map((x) => `${x.name} @ ${x.k}`).join(', ')}`,
          `${log.notes.length} scene notes and ${log.errors.length} page errors, written after the privacy scan`,
          ...(log.ticks.length ? [`ticks other than one callback: ${log.ticks.slice(0, 5).join('; ')}`] : [])]);
      }
    }

    // 7. Privacy (R5), then determinism (R2): every take that finished is scanned before any is compared, and a
    // failed take left no log to scan, so its dir goes (PR #199 be6e0044). Also the run's own words and the state files.
    // Each take was served by its build's own tree: every static file must be what the bundle scan read (Qodo 968ff513)
    const scanned = (side: (typeof SIDES)[number]) => new Map(bundles[side].contents.map((f) => [f.path, f.sha256]));
    const done = Object.entries(takes).map(([name, t]) => ({ name, dir: t.dir, log: t.log, scanned: scanned(t.side) }));
    const items: Scanned[] = [...runTexts({ base, head, scene }), { where: 'the stills', text: done.flatMap((t) => t.log.stills.map((x) => x.name)).join('\n') }];
    let stateFiles = 0;
    for (const dir of [stateStart, state]) {
      for (const f of STATE_FILES) {
        if (!existsSync(join(dir, f))) continue;
        const text = readRegular(scratch, join(dir, f), `the ${dir === state ? 'state after the takes' : 'start state'}'s ${f}`).toString('utf8');
        items.push(...servedTexts({ path: `${dir === state ? 'state after the takes' : 'start state'}: ${f}`, body: text }).map((x) => ({ ...x, where: x.where.replace(/^GET /, '') })));
        stateFiles++;
      }
    }
    const checked = await checkTakes({
      done, ...(failed ? { failed } : {}), items,
      pairs: trying || failed ? [] : SIDES.map((side) => [side, `${side}-1`, `${side}-2`] as const),
      ctx: { literals: [...machinePaths, { name: 'the data clone path', value: clone }] },
      tokenHits: done.reduce((n, t) => n + (t.log.tokenHits ?? 0), 0), root: scratch,
    });
    const texts = done.reduce((n, t) => n + t.log.texts.length, 0), responses = done.reduce((n, t) => n + t.log.served.length, 0), assets = done.reduce((n, t) => n + t.log.assets.length, 0);
    record.step('Privacy (R5)', [`scanned ${texts} page texts, ${responses} API responses, ${done.length} event streams and ${stateFiles} state files of ${done.length} finished take(s), and checked ${assets} static files served against the bundle scan: ${checked.hits.length} hits`,
      ...checked.hits.map((h) => `- ${h.rule} in ${h.where}: ${h.excerpt}`),
      ...(checked.removed.length ? [`removed, with nothing to scan: the dir of take ${checked.removed.join(', ')}, which failed`] : [])]);
    if (checked.stop && !(checked.stop instanceof Stop && checked.stop.code === 'takes-differ')) throw checked.stop;
    const compared = checked.compared.reduce((n, x) => n + x.c.frames, 0);
    if (!trying) {
      record.step('Determinism (R2)', [...checked.compared.map(({ side, c }) => `${side}: ${c.differing.length} of ${c.frames} frames differ (${c.differing.reduce((n, d) => n + d.px, 0)} px); logs ${c.logDiffers.length ? `differ in ${c.logDiffers.join(', ')}` : 'match'}`),
        ...(checked.stop instanceof Stop ? checked.stop.detail : [])]);
    }
    if (checked.stop) throw checked.stop;
    const said = done.flatMap((t) => [...t.log.notes.map((x) => `${t.name} note: ${x}`), ...t.log.errors.map((x) => `${t.name} page error: ${x}`)]);
    record.step('Scene notes and page errors (scanned)', said.length ? block(said) : ['none']);

    mkdirSync(out);
    if (trying) return tryResult(takes['after-1']!, id, out, main, record, scratch, a.keep, say, where);

    // 9. Before → after: shots, images, GIF
    const caption = (side: 'before' | 'after', rev: Rev) => `${side.toUpperCase()} ${rev.short} ${rev.subject}`.slice(0, 96);
    const c = compose(id, { take: takes['before-1']!.dir, log: takes['before-1']!.log, caption: caption('before', base) }, { take: takes['after-1']!.dir, log: takes['after-1']!.log, caption: caption('after', head) },
      scene.report, out, scene.gifScale ?? 1, (i) => parts[i]?.gif !== false, scratch);
    record.step('Before → after (R3, R4)', [
      ...c.shots.flatMap((s, i) => [`shot ${i + 1}, ${s.name} (frame ${s.k}): ${s.px} px changed${s.box ? `, box x ${s.box.x0}-${s.box.x1}, y ${s.box.y0}-${s.box.y1}` : ''}; ${s.where.map((w) => `${w.name} ${w.px}`).join(', ')}`,
        ...s.probes.map((p) => `  ${p.name}: ${p.before} before, ${p.after} after`)]),
      `GIF: ${c.gif.frames} frames stored, ${c.gif.colours} colours, ${c.gif.bytes} bytes; read back: ${c.gif.decoded} frames, its last frame as meant`,
      'images:', ...c.images.map((im) => `- ${relative(main, join(out, im.file))} (${im.bytes} bytes): ${im.note}`)]);
    const tooBig = c.images.filter((im) => im.bytes > GITHUB_IMAGE_LIMIT);

    // 10. The summary (R4)
    const sideOf = (rev: Rev, side: 'before' | 'after'): RunSummary['before'] => ({ sha: rev.sha, subject: rev.subject, bundle: bundles[side].files.find((f) => f.endsWith('.js')) ?? bundles[side].files[0]! });
    const summary = summaryText({
      scene: { name: scene.name, summary: scene.summary }, before: sideOf(base, 'before'), after: sideOf(head, 'after'),
      data: { ...viewAndMotion(scene, parts), source: scene.fixture ? `the scene's own ${files.length}-file repo (${scene.fixture.earlier?.length ? `${scene.fixture.earlier.length + 1} commits, head` : 'one commit,'} \`${repoAt.short}\`)` : scene.repo ? `the scene's own ${files.length}-file repo (head \`${repoAt.short}\`)` : `one clone of this repo at \`${repoAt.short}\``, sessions, drones },
      frames: takes['before-1']!.log.frames.length, determinism: { takes: 4, framesCompared: compared, differing: 0 },
      privacy: { texts, responses, files: stateFiles, hits: 0 }, shots: c.shots, images: c.images.filter((im) => !/-(before|after)\.png$/.test(im.file)), command,
    });
    const own = privacyHits([{ where: 'the summary', text: summary }], { literals });
    if (own.length) throw privacyStop(own)!;
    writeFileSync(join(out, 'summary.md'), summary);
    record.step('Summary for the PR description (R4)', [`${relative(main, join(out, 'summary.md'))}, privacy-checked (0 hits):`, '', summary,
      ...(tooBig.length ? [`Over GitHub's 10 MB image limit: ${tooBig.map((im) => im.file).join(', ')}; attach the pairs instead, or shorten the scene.`] : [])]);
    if (!a.keep) rmSync(scratch, { recursive: true, force: true });
    record.finish(`complete${a.keep ? '; scratch kept at $SCRATCH (--keep)' : '; scratch removed'}`);
    say(`DONE: ${c.shots.length} shot(s); 0 of ${compared} frames differ between takes; 0 privacy hits. Read these three in full before you report:`);
    where(`  sheet    ${join(out, c.sheet)}   (every shot, before | after)`);
    where(`  summary  ${join(out, 'summary.md')}   (the text for the PR)`);
    where(`  record   ${record.path}   (every step)`);
    where(`images for the lead to attach, with the GIF (${c.gif.bytes} bytes): ${out}/`);
    return 0;
  } catch (e) {
    const at = record.stepCount;
    if (e instanceof Stop) {
      // A privacy stop's words are masked hits already; any other stop's may carry a build's or a scene's output
      const words = e.code === 'privacy' ? [e.message, ...e.detail] : screened([e.message, ...e.detail], `the ${e.code} stop`);
      const [message, ...detail] = words.length === 1 + e.detail.length ? words : [words[0]!];
      const keepScratch = scratchMade && settleScratch(e, a.keep, scratch);
      record.step(`STOP: ${e.code}`, [message!, ...detail.map((d) => `- ${d}`), '',
        keepScratch ? 'The scratch dir is kept for a look: $SCRATCH (remove it with `rm -rf` when done).'
          : e.code === 'privacy' ? 'The scratch dir, with the raw takes that held it, was removed.' : 'Nothing was captured; the scratch dir (two builds) was removed.']);
      record.finish(`stopped (${e.code}) after step ${at}: ${message}`);
      where(`record: ${record.path}`);
      say(`STOP ${e.code}: ${message}`);
      for (const d of detail) say(`  ${d}`);
      return 3;
    }
    const msg = e instanceof Error ? e.message : String(e);
    // It may have come before the privacy scan read the raw takes: the scratch dir goes unless --keep, and the record says which (Qodo 2abd3347, #330)
    const kept = scratchMade && settleScratch(e instanceof Error ? e : new Error(msg), a.keep, scratch);
    const scratchLine = !scratchMade ? 'No scratch dir was made: this run never had one (a dir already at $SCRATCH is left as it was).'
      : kept ? 'The scratch dir is kept (--keep): $SCRATCH. It may hold raw takes no privacy scan read: look, then remove it with `rm -rf`.'
      : 'The scratch dir (the builds, the data clone, any raw takes) was removed: an internal error may have come before the privacy scan.';
    record.step('Internal error', [...block(screened((e instanceof Error ? (e.stack ?? msg) : msg).split('\n').slice(0, 12), 'the internal error')), '', scratchLine]);
    const first = screened([msg.split('\n')[0] ?? ''], 'the internal error')[0];
    record.finish(`incomplete: internal error after step ${at}: ${first}; scratch ${!scratchMade ? 'never made' : kept ? 'kept at $SCRATCH (--keep)' : 'removed'}`);
    where(`record: ${record.path}`);
    say(`ERROR: ${first}`);
    if (kept) where(`scratch kept (--keep): ${scratch}`);
    else say(scratchMade ? 'scratch removed' : 'no scratch dir was made');
    return 1;
  }
}

/** The summary's viewport and motion words, per part when the parts differ. */
function viewAndMotion(scene: Scene, parts: readonly ScenePart[]): { viewport: string; motion: string } {
  const vp = (p: ScenePart) => { const v = p.viewport ?? scene.viewport ?? { width: 1280, height: 720 }; return `${v.width}x${v.height}`; };
  const mo = (p: ScenePart) => ((p.reducedMotion ?? scene.reducedMotion) ? 'reduced motion (the view clock holds at 0)' : 'motion on');
  const one = (f: (p: ScenePart) => string) => (new Set(parts.map(f)).size === 1 ? f(parts[0]!) : parts.map((p) => `${f(p)} in ${p.name}`).join(', '));
  return { viewport: one(vp), motion: one(mo) };
}

/** A try's result: each still's frame, boxes and probes, and the take's notes, for whoever is writing the scene. */
function tryResult(t: { dir: string; log: TakeLog }, id: string, out: string, main: string, record: RunRecord, scratch: string, keep: boolean, say: (l: string) => void, where: (l: string) => void): number {
  const lines: string[] = [], stills: string[] = [];
  // each still's frame as readRegular reads it, all before any is written: never through a link (#241, bar-raiser on PR #423)
  const copied = copyStills(t.dir, t.log.stills, id, out, scratch);
  t.log.stills.forEach((s, i) => {
    const file = `${id}-still${i + 1}.png`;
    stills.push(copied[i]!);
    const f = t.log.frames[s.k]!;
    const box = (b: { x: number; y: number; w: number; h: number }) => `${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}x${Math.round(b.h)}`;
    lines.push(`still ${i + 1}, ${s.name} (take frame ${s.k}, view frame ${f.frame}): ${relative(main, join(out, file))}`,
      `  heading: ${f.heading ?? '(review panel closed)'}; boxes: ${Object.entries(f.boxes).map(([k, b]) => `${k} ${box(b)}`).join(', ') || 'none'}`,
      ...Object.entries(f.probes).map(([k, v]) => `  ${k}: ${v}`));
  });
  lines.push(...t.log.notes.map((n) => `note: ${n}`), `${t.log.frames.length} frames; page errors: ${t.log.errors.length}`);
  record.step('Try: the stills', lines);
  if (!keep) rmSync(scratch, { recursive: true, force: true });
  record.finish(`complete (a try)${keep ? '; scratch kept at $SCRATCH (--keep)' : '; scratch removed'}`);
  for (const l of lines) say(l);
  say('Look at every still:');
  for (const f of stills) where(`  ${f}`);
  where(`record: ${record.path}`);
  return 0;
}

async function cliMain(argv: string[]): Promise<number> {
  const [cmd, ...rest] = argv;
  if (cmd === 'scenes') {
    for (const s of Object.values(SCENES)) {
      const { viewport, motion } = viewAndMotion(s, partsOf(s));
      process.stdout.write(`${s.name}: ${s.summary} [${viewport}; ${motion}${s.fixture || s.repo ? "; the scene's own repo" : ''}]\n`);
    }
    return 0;
  }
  // dist/web as one build left it, read inside the sandbox the run starts this in (sandboxedBundle)
  if (cmd === 'bundle' && rest.length === 1) {
    try {
      process.stdout.write(JSON.stringify(bundleOf(rest[0]!)));
      return 0;
    } catch (e) {
      if (e instanceof Stop) { process.stdout.write(`STOP ${e.code}: ${e.message}\n`); return 3; }
      throw e;
    }
  }
  // what one build serves that moves Home, read by its own readers inside the sandbox the run starts this in (sandboxedServed)
  if (cmd === 'served' && rest.length === 2) {
    process.stdout.write(JSON.stringify(await readServed(await readersOf(rest[0]!), rest[1]!)));
    return 0;
  }
  if (cmd === 'take' && rest.length === 1) {
    try {
      await takeMain(JSON.parse(readFileSync(rest[0]!, 'utf8')) as TakeConfig, SCENES);
      return 0;
    } catch (e) {
      if (e instanceof Stop) { process.stdout.write(`STOP ${e.code}: ${e.message}\n`); return 3; }
      throw e;
    }
  }
  if (cmd === 'run' || cmd === 'try') {
    const a = parseRun(rest, cmd);
    if (typeof a === 'string') { process.stderr.write(`vp: ${a}\n${USAGE}`); return 2; }
    return run(a);
  }
  process.stderr.write(USAGE);
  return 2;
}

cliMain(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e: unknown) => { process.stderr.write(`vp: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}\n`); process.exitCode = 1; });
