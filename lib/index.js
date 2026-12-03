/**
 * dsh-code-lab — Host half.
 *
 * Responsibilities:
 *  1. Run code through ctx.subprocess (collect-mode readers, non-blocking).
 *  2. Own the per-session learning data (course, progress, notes, snippets) as
 *     plain JSON under the plugin's data directory.
 *  3. Expose everything to the Client through one RPC channel, and to the model
 *     through matching agent tools that call the same functions.
 *  4. Hand code to the conversation for the main model to analyse.
 */

import { mkdirSync, readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';

export const name = 'code-lab';
export const inject = ['subprocess'];

const CHANNEL = '/code-lab';
const RUN_TIMEOUT_MS = 20000;
const GRACE_MS = 2000;
const MAX_OUTPUT_BYTES = 256 * 1024;

/* ------------------------------------------------------------------ *
 * Language table
 * ------------------------------------------------------------------ */

const LANGUAGE_IDS = ['python', 'javascript', 'typescript', 'powershell'];

/**
 * Each language lists candidate executables in preference order. The first one
 * the provider can resolve wins, so a machine where Node lives outside PATH
 * still runs JavaScript as long as any candidate resolves.
 */
const LANGUAGES = {
  python: {
    extension: 'py',
    candidates: ['python', 'python3', 'py'],
    argv: (exe, file) => [exe, '-u', file],
    preamble: [
      'import sys',
      'try:',
      "    sys.stdout.reconfigure(encoding='utf-8')",
      "    sys.stderr.reconfigure(encoding='utf-8')",
      'except Exception:',
      '    pass',
      '',
    ].join('\n'),
  },
  javascript: {
    extension: 'js',
    candidates: ['node'],
    argv: (exe, file) => [exe, file],
    preamble: '',
  },
  typescript: {
    extension: 'ts',
    candidates: ['node'],
    argv: (exe, file) => [exe, '--experimental-strip-types', file],
    preamble: '',
  },
  powershell: {
    extension: 'ps1',
    candidates: ['powershell', 'pwsh'],
    argv: (exe, file) => [exe, '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file],
    preamble: ['[Console]::OutputEncoding=[System.Text.Encoding]::UTF8', ''].join('\n'),
    bom: true,
  },
};

function languageOf(value) {
  return LANGUAGE_IDS.includes(value) ? value : 'python';
}

/* ------------------------------------------------------------------ *
 * Data directory + per-session store
 * ------------------------------------------------------------------ */

function dataRoot(ctx) {
  const envHome = process.env.DSH_HOME;
  const base = envHome && envHome.trim() ? envHome : join(homedir(), '.dsh');
  // DSH_PROFILE is not set in the host process; DSH_PROFILE_DIR is, and it is
  // the authoritative directory for this profile.
  const profileDir = process.env.DSH_PROFILE_DIR;
  if (profileDir && profileDir.trim()) {
    return join(profileDir, 'plugin-data', name);
  }
  const profile = process.env.DSH_PROFILE;
  return profile && profile.trim()
    ? join(base, 'profiles', profile, 'plugin-data', name)
    : join(base, 'plugin-data', name);
}

function emptySessionState() {
  return { course: null, progress: {}, notes: [], snippets: [] };
}

/**
 * Session data lives in one JSON file. Writes go through a temp file plus
 * rename so a crash mid-write cannot leave truncated JSON behind.
 */
function createStore(ctx) {
  const root = dataRoot(ctx);
  const file = join(root, 'sessions.json');
  let cache = null;
  let dirty = false;

  function load() {
    if (cache) return cache;
    try {
      const parsed = JSON.parse(readFileSync(file, 'utf8'));
      cache = parsed && typeof parsed === 'object' && parsed.sessions ? parsed : { sessions: {} };
    } catch {
      cache = { sessions: {} };
    }
    return cache;
  }

  function flush() {
    if (!dirty || !cache) return;
    try {
      mkdirSync(dirname(file), { recursive: true });
      const temp = `${file}.tmp`;
      writeFileSync(temp, JSON.stringify(cache), 'utf8');
      renameSync(temp, file);
      dirty = false;
    } catch (err) {
      ctx.logger?.warn?.(`code-lab: could not persist session data: ${err}`);
    }
  }

  return {
    file,
    root,
    /** State for one session, created on first use. */
    state(sessionId) {
      const db = load();
      const key = sessionId || '__default__';
      if (!db.sessions[key]) {
        db.sessions[key] = emptySessionState();
        dirty = true;
        flush();
      }
      return db.sessions[key];
    },
    touch() {
      dirty = true;
      flush();
    },
  };
}

/* ------------------------------------------------------------------ *
 * Code execution
 * ------------------------------------------------------------------ */

function tempFile(ctx, language, source) {
  const dir = join(dataRoot(ctx), 'runs');
  mkdirSync(dir, { recursive: true });
  const spec = LANGUAGES[language];
  const file = join(dir, `run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${spec.extension}`);
  const body = (spec.preamble || '') + source;
  writeFileSync(file, spec.bom ? `\uFEFF${body}` : body, 'utf8');
  return { file, candidates: spec.candidates, argv: (exe) => spec.argv(exe, file) };
}

/** `process.cwd()` throws or is meaningless when the host runs inside an archive. */
function safeCwd() {
  try {
    return process.cwd();
  } catch {
    return undefined;
  }
}

/** First candidate that exists as a directory; falls back to the home directory. */
function firstExistingDirectory(candidates) {
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      if (existsSync(candidate)) return candidate;
    } catch {
      /* unreadable candidate: try the next one */
    }
  }
  return homedir();
}

/**
 * Absolute install locations worth trying before falling back to a PATH name.
 * The provider resolves bare names against a scrubbed PATH, which on Windows
 * often omits per-user installs, so absolute paths are the reliable route.
 */
function absoluteCandidates(language) {
  const local = process.env.LOCALAPPDATA;
  const programFiles = process.env.ProgramFiles;
  const programFilesX86 = process.env['ProgramFiles(x86)'];
  const systemRoot = process.env.SystemRoot || 'C:\\Windows';

  if (language === 'python') {
    return [
      local && join(local, 'Programs', 'Python', 'Python311', 'python.exe'),
      local && join(local, 'Programs', 'Python', 'Python312', 'python.exe'),
      local && join(local, 'Programs', 'Python', 'Python310', 'python.exe'),
      local && join(local, 'Programs', 'Python', 'Python313', 'python.exe'),
      programFiles && join(programFiles, 'Python311', 'python.exe'),
      programFiles && join(programFiles, 'Python312', 'python.exe'),
      'C:\\Python311\\python.exe',
      'C:\\Python312\\python.exe',
    ].filter(Boolean);
  }
  if (language === 'powershell') {
    return [
      join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      programFiles && join(programFiles, 'PowerShell', '7', 'pwsh.exe'),
    ].filter(Boolean);
  }
  if (language === 'javascript' || language === 'typescript') {
    // DSH ships its own Node; its directory is the reliable interpreter here.
    const execPath = safeExecPath();
    return [
      execPath,
      programFiles && join(programFiles, 'nodejs', 'node.exe'),
      programFilesX86 && join(programFilesX86, 'Node.JS', 'node.exe'),
    ].filter(Boolean);
  }
  return [];
}

/** `process.execPath` is the Node binary running this host. */
function safeExecPath() {
  try {
    return process.execPath;
  } catch {
    return undefined;
  }
}

/** Drain one collect-mode reader from `offset` and return the accumulated text. */function drain(reader, offset) {
  if (!reader) return { text: '', offset };
  try {
    const chunk = reader.readFrom(offset);
    if (!chunk) return { text: '', offset };
    return {
      text: typeof chunk.text === 'string' ? chunk.text : '',
      offset: typeof chunk.nextOffset === 'number' ? chunk.nextOffset : offset,
      lossy: Boolean(chunk.lossy),
    };
  } catch {
    return { text: '', offset };
  }
}

async function execute(ctx, options) {
  const language = languageOf(options.language);
  const source = String(options.code ?? '');
  const spec = LANGUAGES[language];
  // The host process may run from inside an archive, so never trust its cwd
  // blindly: prefer the caller's directory, then the workspace, then the home
  // directory, and keep only a candidate that actually exists.
  const cwd = firstExistingDirectory([
    options.cwd,
    safeCwd(),
    process.env.DSH_WORKSPACE,
    homedir(),
  ]);

  if (!source.trim()) {
    return { ok: false, error: 'There is no code to run.' };
  }

  let job;
  try {
    job = tempFile(ctx, language, source);
  } catch (err) {
    return { ok: false, error: `Could not write the temp file: ${err.message}` };
  }

  const [first, ...args] = job.argv(job.candidates[0]);
  // Try absolute install locations first, then the bare names the provider can
  // resolve against its scrubbed PATH, then the bare name as a last resort.
  let executable = first;
  const resolution = [];
  const ordered = [...absoluteCandidates(language), ...job.candidates];
  for (const candidate of ordered) {
    try {
      const resolved = await ctx.subprocess.resolveExecutable(candidate);
      resolution.push(`${candidate}=${resolved ?? 'null'}`);
      if (typeof resolved === 'string' && resolved) {
        executable = resolved;
        break;
      }
    } catch (err) {
      resolution.push(`${candidate}!${err?.message ?? err}`);
    }
  }
  ctx.logger?.info?.(`code-lab: resolve ${language} -> ${executable} [${resolution.join(' | ')}] cwd=${cwd}`);

  const controller = new AbortController();
  const killTimer = setTimeout(() => controller.abort(), RUN_TIMEOUT_MS);
  const started = Date.now();

  let handle;
  try {
    const spawnArgv = [executable, ...args];
    ctx.logger?.info?.(`code-lab: spawn argv=${JSON.stringify(spawnArgv)} cwd=${cwd}`);
    handle = ctx.subprocess.spawn({
      argv: spawnArgv,
      cwd,
      stdio: {
        stdin:
          typeof options.stdin === 'string' && options.stdin.length > 0
            ? { data: options.stdin }
            : 'ignore',
        stdout: 'pipe',
        stderr: 'pipe',
      },
      graceMs: GRACE_MS,
      signal: controller.signal,
      env: process.env,
    });
    ctx.logger?.info?.(
      `code-lab: handle pid=${handle?.pid ?? 'n/a'} stdout=${Boolean(handle?.stdout)} stderr=${Boolean(handle?.stderr)} collected=${Boolean(handle?.collected)}`,
    );
  } catch (err) {
    clearTimeout(killTimer);
    const reason = err && err.message ? err.message : String(err);
    ctx.logger?.warn?.(`code-lab: spawn failed: ${reason}`);
    return {
      ok: false,
      error: `The process could not start: ${reason}`,
      language,
      ms: Date.now() - started,
    };
  }

  let stdout = '';
  let stderr = '';
  let stdoutOffset = 0;
  let stderrOffset = 0;
  let lossy = false;

  // Collect-mode readers when the provider exposes them, otherwise drain the
  // piped streams. Both are offset-safe, so this never double-counts.
  const collect = () => {
    const out = drain(handle.collected?.stdout, stdoutOffset);
    stdout += out.text;
    stdoutOffset = out.offset;
    const err = drain(handle.collected?.stderr, stderrOffset);
    stderr += err.text;
    stderrOffset = err.offset;
    lossy = lossy || Boolean(out.lossy) || Boolean(err.lossy);
  };

  const streamOut = [];
  const streamErr = [];
  handle.stdout?.on?.('data', (chunk) => streamOut.push(chunk));
  handle.stderr?.on?.('data', (chunk) => streamErr.push(chunk));

  let outcome;
  let timedOut = false;
  try {
    const ticker = setInterval(collect, 120);
    try {
      outcome = await handle.done;
    } finally {
      clearInterval(ticker);
    }
  } catch (err) {
    timedOut = controller.signal.aborted;
    outcome = { exitCode: null, signal: null };
    const reason = err && err.message ? err.message : String(err);
    ctx.logger?.warn?.(`code-lab: done rejected (${reason}) aborted=${timedOut}`);
    if (!timedOut) stderr += `${stderr ? '\n' : ''}${reason}`;
  } finally {
    clearTimeout(killTimer);
    collect();
    try {
      handle.terminate?.();
    } catch {
      /* the process may already be gone */
    }
  }

  if (controller.signal.aborted) timedOut = true;
  const ms = Date.now() - started;
  const exitCode = typeof outcome?.exitCode === 'number' ? outcome.exitCode : null;

  // Prefer collected readers; fall back to whatever the piped streams gave us.
  if (!stdout && streamOut.length) stdout = Buffer.concat(streamOut).toString('utf8');
  if (!stderr && streamErr.length) stderr = Buffer.concat(streamErr).toString('utf8');

  ctx.logger?.info?.(
    `code-lab: done exit=${exitCode} ms=${ms} stdout=${stdout.length}B stderr=${stderr.length}B file=${job.file}`,
  );

  return {
    ok: true,
    language,
    stdout,
    stderr,
    exitCode,
    signal: outcome?.signal ?? null,
    timedOut,
    lossy,
    ms,
    ...(timedOut ? { error: `Stopped after ${Math.round(RUN_TIMEOUT_MS / 1000)}s.` } : {}),
  };
}

/* ------------------------------------------------------------------ *
 * Course grading
 * ------------------------------------------------------------------ */

function evaluateChecks(checks, output) {
  const list = Array.isArray(checks) ? checks : [];
  return list.map((check) => {
    let passed = true;
    const text = String(check.contains ?? check.equals ?? check.notContains ?? '');
    if (check.contains !== undefined) passed = output.includes(String(check.contains));
    if (check.equals !== undefined) passed = output.trim() === String(check.equals);
    if (check.notContains !== undefined) passed = !output.includes(String(check.notContains));
    return { label: check.label || `Expects output ${passed ? '' : 'not '}to contain “${text}”`, passed };
  });
}

async function grade(ctx, store, options) {
  const sessionId = options.sessionId;
  const state = store.state(sessionId);

  if (!state.course) {
    return { ok: false, error: 'No course is imported yet. Import one on the Course tab first.' };
  }
  const lesson = (state.course.lessons || []).find((item) => item.id === options.lessonId);
  if (!lesson) {
    return { ok: false, error: `No lesson with id “${options.lessonId}”.` };
  }

  const run = await execute(ctx, {
    language: lesson.language || 'python',
    code: `${lesson.preamble || ''}${options.code ?? ''}`,
    stdin: options.stdin,
    cwd: options.cwd,
  });

  if (!run.ok) return { ...run, lessonTitle: lesson.title };

  const checks = evaluateChecks(lesson.checks, run.stdout || '');
  const passed = checks.length > 0 && checks.every((check) => check.passed);

  const record = state.progress[options.lessonId] || { attempts: 0, status: 'pending' };
  record.attempts = (record.attempts || 0) + 1;
  if (passed) {
    record.status = 'completed';
    record.completedAt = new Date().toISOString();
  }
  state.progress[options.lessonId] = record;
  store.touch();

  return {
    ok: true,
    passed,
    lessonTitle: lesson.title,
    stdout: run.stdout,
    stderr: run.stderr,
    exitCode: run.exitCode,
    ms: run.ms,
    checks,
    ...(passed
      ? {}
      : {
          hint: lesson.hint || '',
          reference: lesson.reference || '',
        }),
  };
}

/* ------------------------------------------------------------------ *
 * Progress export
 * ------------------------------------------------------------------ */

function exportProgress(store, options) {
  const state = store.state(options.sessionId);
  const lessons = state.course?.lessons || [];

  if (options.format === 'markdown') {
    const lines = [
      `# Learning progress${state.course?.title ? `: ${state.course.title}` : ''}`,
      '',
      '| Lesson | Status | Attempts | Completed at |',
      '| --- | --- | --- | --- |',
    ];
    for (const lesson of lessons) {
      const record = state.progress[lesson.id] || { status: 'pending', attempts: 0 };
      lines.push(
        `| ${lesson.title} | ${record.status === 'completed' ? 'Done' : 'Not done'} | ${
          record.attempts || 0
        } | ${record.completedAt || '-'} |`,
      );
    }
    return { ok: true, format: 'markdown', content: lines.join('\n') };
  }

  return {
    ok: true,
    format: 'json',
    content: JSON.stringify(
      { course: state.course?.title ?? null, progress: state.progress },
      null,
      2,
    ),
  };
}

/* ------------------------------------------------------------------ *
 * Imports, notes, snippets
 * ------------------------------------------------------------------ */

function importCourse(store, options) {
  let course;
  try {
    course = typeof options.courseJson === 'string' ? JSON.parse(options.courseJson) : options.courseJson;
  } catch (err) {
    return { ok: false, error: `That is not valid JSON: ${err.message}` };
  }
  if (!course || !Array.isArray(course.lessons)) {
    return { ok: false, error: 'A course needs a `lessons` array.' };
  }
  const state = store.state(options.sessionId);
  state.course = course;
  store.touch();
  return { ok: true, course };
}

function addNote(store, options) {
  const state = store.state(options.sessionId);
  const note = {
    id: `note-${Date.now()}`,
    title: options.title || 'Untitled note',
    body: options.body || '',
    lessonId: options.lessonId || null,
    createdAt: new Date().toISOString(),
  };
  state.notes.push(note);
  store.touch();
  return { ok: true, note };
}

function addSnippet(store, options) {
  const state = store.state(options.sessionId);
  const snippet = {
    id: `snippet-${Date.now()}`,
    title: options.title || 'Untitled snippet',
    code: options.code || '',
    language: languageOf(options.language),
    createdAt: new Date().toISOString(),
  };
  state.snippets.push(snippet);
  store.touch();
  return { ok: true, snippet };
}

function snapshot(store, options) {
  const state = store.state(options.sessionId);
  return {
    ok: true,
    sessionId: options.sessionId,
    course: state.course,
    progress: state.progress,
    notes: state.notes,
    snippets: state.snippets,
    capabilities: {
      languages: LANGUAGE_IDS,
      timeoutMs: RUN_TIMEOUT_MS,
    },
  };
}

/* ------------------------------------------------------------------ *
 * Hand code to the conversation
 * ------------------------------------------------------------------ */

async function analyse(ctx, options) {
  const agents = ctx.get('agents');
  const sessionId = options.sessionId;

  if (!sessionId) {
    return { ok: false, error: 'No session is active, so there is nowhere to send the code.' };
  }
  const agent = agents?.get?.(sessionId) ?? agents?.list?.().find((item) => item.id === sessionId);
  if (!agent) {
    return { ok: false, error: 'That session is not live. Reopen it and try again.' };
  }

  const code = String(options.code ?? '');
  if (!code.trim()) return { ok: false, error: 'There is no code to send.' };

  try {
    agent.followup({
      role: 'user',
      id: `code-lab-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
      content: [{ type: 'text', text: code }],
      source: { kind: 'user' },
    });
  } catch (err) {
    return { ok: false, error: `Could not reach the conversation: ${err.message}` };
  }

  return { ok: true, sentToConversation: true, sessionId };
}

/* ------------------------------------------------------------------ *
 * Tool result rendering
 * ------------------------------------------------------------------ */

/**
 * Turn one dispatch result into the text blocks the model reads. Tool output
 * must be a `ContentBlock[]`, so every branch ends in `{ type: 'text' }`.
 */
function renderToolResult(value) {
  if (!value || typeof value !== 'object') {
    return [{ type: 'text', text: String(value) }];
  }
  if (value.ok === false) {
    return [{ type: 'text', text: `Error: ${value.error || 'the operation failed'}` }];
  }

  const lines = [];

  if (value.sentToConversation) {
    lines.push('The code was sent into the conversation as a user message; the answer appears there.');
  } else if (value.passed !== undefined) {
    lines.push(value.passed ? `Passed: ${value.lessonTitle || 'the lesson'}.` : `Not passing yet: ${value.lessonTitle || 'the lesson'}.`);
    for (const check of value.checks || []) {
      lines.push(`  ${check.passed ? 'PASS' : 'FAIL'} ${check.label}`);
    }
    if (value.hint) lines.push(`Hint: ${value.hint}`);
    if (value.reference) lines.push(`Reference answer:\n${value.reference}`);
  } else if (value.course) {
    lines.push(`Course imported: ${value.course.title || '(untitled)'} with ${(value.course.lessons || []).length} lesson(s).`);
  } else if (value.note) {
    lines.push(`Note saved: ${value.note.title}`);
  } else if (value.snippet) {
    lines.push(`Snippet saved: ${value.snippet.title} (${value.snippet.language})`);
  } else if (value.content !== undefined) {
    lines.push(String(value.content));
  } else if (value.stdout !== undefined || value.exitCode !== undefined) {
    lines.push(`Exit code ${value.exitCode ?? 'unknown'} · ${value.ms ?? 0} ms${value.timedOut ? ' · stopped at the time limit' : ''}`);
    if (value.stdout) lines.push(`stdout:\n${value.stdout}`);
    if (value.stderr) lines.push(`stderr:\n${value.stderr}`);
  } else if (value.notes || value.snippets) {
    lines.push(
      `Course: ${value.course?.title || 'none'}; ${(value.course?.lessons || []).length} lesson(s), ` +
        `${Object.keys(value.progress || {}).length} with progress, ` +
        `${(value.notes || []).length} note(s), ${(value.snippets || []).length} snippet(s).`,
    );
  }

  if (!lines.length) lines.push(JSON.stringify(value, null, 2));
  return [{ type: 'text', text: lines.join('\n') }];
}

/* ------------------------------------------------------------------ *
 * Plugin entry
 * ------------------------------------------------------------------ */

export function apply(ctx) {
  const store = createStore(ctx);

  /** One dispatcher serves both the Client RPC channel and the agent tools. */
  // The channel envelope is `{ ok, value }`: the payload always rides in
  // `value`, and a failure carries `error` instead.
  const ok = (value) => ({ ok: true, value });
  const fail = (message) => ({ ok: false, error: message });

  async function dispatch(endpoint, payload = {}) {
    switch (endpoint) {
      case 'state':
        return ok(snapshot(store, payload));
      case 'run':
        return ok(await execute(ctx, payload));
      case 'grade':
        return ok(await grade(ctx, store, payload));
      case 'export':
        return ok(exportProgress(store, payload));
      case 'importCourse':
        return ok(importCourse(store, payload));
      case 'addNote':
        return ok(addNote(store, payload));
      case 'addSnippet':
        return ok(addSnippet(store, payload));
      case 'analyse':
        return ok(await analyse(ctx, payload));
      default:
        return fail(`Unknown endpoint: ${endpoint}`);
    }
  }

  // Client <-> Host channel. `connection` alone is not enough: rpc.handle
  // registers on the web server, so the scope must include it, and the rpc
  // getter must be rebound to that injected context.
  ctx.inject(['connection', 'webServer'], (scoped) => {
    const connection = scoped.connection;
    if (!connection?.rpc?.handle) return;
    const raw = connection[Symbol.for('cordis.original')] ?? connection;
    const bound = raw?.[Symbol.for('cordis.extend')]?.({ ctx: scoped }) ?? connection;
    if (!bound?.rpc?.handle) return;
    const dispose = bound.rpc.handle(
      CHANNEL,
      (endpoint, payload, signal) => {
        if (signal?.aborted) return { ok: false, error: 'cancelled' };
        return dispatch(endpoint, payload ?? {});
      },
      { authority: 'loopback' },
    );
    scoped.effect(() => dispose);
  });

  // Agent tools: same operations, same meanings.
  ctx.inject(['tools'], (scoped) => {
    const tools = scoped.tools;
    if (!tools?.register) return;

    const sessionOf = (exec) => {
      try {
        const agents = ctx.get('agents');
        const active = agents?.currentInitiator?.();
        if (active?.id) return active.id;
      } catch {
        /* fall through */
      }
      return exec?.agent?.id;
    };

    const withSession = (execute) => (args, exec) =>
      execute({ ...(args || {}), sessionId: sessionOf(exec) });

    /** Every tool must declare `output`; these render the value the model reads. */
    const OUTPUT = { schema: { type: 'object' }, render: (args, value) => renderToolResult(value) };

    const registrations = [
      {
        name: 'code_lab_run',
        description:
          'Run a snippet and return its stdout, stderr, exit code and duration. Supports python, javascript, typescript and powershell. Runs inside the session working directory with a 20 second cap.',
        parameters: {
          type: 'object',
          properties: {
            code: { type: 'string', description: 'Source code to run.' },
            language: {
              type: 'string',
              enum: LANGUAGE_IDS,
              description: 'Language of the snippet.',
            },
            stdin: { type: 'string', description: 'Optional text piped to standard input.' },
          },
          required: ['code', 'language'],
          additionalProperties: false,
        },
        output: OUTPUT,
        execute: (args) => execute(ctx, args),
      },
      {
        name: 'code_lab_grade',
        description:
          'Submit an answer for a course lesson and grade it against the lesson checks, recording the attempt.',
        parameters: {
          type: 'object',
          properties: {
            lessonId: { type: 'string', description: 'Id of the lesson to grade.' },
            code: { type: 'string', description: 'The answer to grade.' },
          },
          required: ['lessonId', 'code'],
          additionalProperties: false,
        },
        output: OUTPUT,
        execute: withSession((args) => grade(ctx, store, args)),
      },
      {
        name: 'code_lab_state',
        description:
          'Read the code lab state for this session: imported course, lesson progress, notes and snippets.',
        parameters: { type: 'object', properties: {}, additionalProperties: false },
        output: OUTPUT,
        execute: withSession((args) => snapshot(store, args)),
      },
      {
        name: 'code_lab_progress',
        description: 'Export lesson progress as JSON or Markdown.',
        parameters: {
          type: 'object',
          properties: {
            format: { type: 'string', enum: ['json', 'markdown'], description: 'Export format.' },
          },
          additionalProperties: false,
        },
        output: OUTPUT,
        execute: withSession((args) => exportProgress(store, args)),
      },
      {
        name: 'code_lab_course',
        description: 'Import a course package so its lessons can be graded.',
        parameters: {
          type: 'object',
          properties: {
            courseJson: {
              type: 'string',
              description: 'Course package as a JSON string with a `lessons` array.',
            },
          },
          required: ['courseJson'],
          additionalProperties: false,
        },
        output: OUTPUT,
        execute: withSession((args) => importCourse(store, args)),
      },
      {
        name: 'code_lab_note',
        description: 'Save a Markdown note, optionally attached to a lesson.',
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Note title.' },
            body: { type: 'string', description: 'Markdown body.' },
            lessonId: { type: 'string', description: 'Lesson to attach the note to.' },
          },
          required: ['title', 'body'],
          additionalProperties: false,
        },
        output: OUTPUT,
        execute: withSession((args) => addNote(store, args)),
      },
      {
        name: 'code_lab_snippet',
        description: 'Save a reusable code snippet.',
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Snippet title.' },
            code: { type: 'string', description: 'Snippet source.' },
            language: { type: 'string', enum: LANGUAGE_IDS, description: 'Snippet language.' },
          },
          required: ['title', 'code'],
          additionalProperties: false,
        },
        output: OUTPUT,
        execute: withSession((args) => addSnippet(store, args)),
      },
      {
        name: 'code_lab_analyse',
        description:
          'Send the code itself into the current conversation as a user message, so the main model answers it there. Nothing else is attached.',
        parameters: {
          type: 'object',
          properties: {
            code: { type: 'string', description: 'The exact code to hand over.' },
          },
          required: ['code'],
          additionalProperties: false,
        },
        output: OUTPUT,
        execute: withSession((args) => analyse(ctx, args)),
      },
    ];

    for (const registration of registrations) {
      const dispose = tools.register(registration);
      scoped.effect(() => dispose);
    }
  });

  // Keep the store readable from the Plugin page without activating anything.
  ctx.effect(() => () => store.touch());
}
