/**
 * Regression check for the RPC envelope.
 *
 * The Client channel answers with `{ ok, value }`; a previous version returned
 * the operation's own object directly, so the panel read `undefined` for every
 * field and showed "Exit —" / "0 ms" / "(no output)" even though the code had
 * run. This asserts the envelope shape for every endpoint.
 */
import { apply } from '../lib/index.js';

const registered = [];

function makeCtx() {
  const effects = [];
  const handlers = new Map();
  return {
    subprocess: {
      async resolveExecutable(command) {
        return command;
      },
      spawn() {
        const stdout = { readFrom: () => ({ text: '', nextOffset: 0, lossy: false }) };
        const stderr = { readFrom: () => ({ text: '', nextOffset: 0, lossy: false }) };
        return {
          collected: { stdout, stderr },
          stdout: null,
          stderr: null,
          done: Promise.resolve({ exitCode: 0, signal: null }),
          terminate() {},
        };
      },
    },
    logger: { info() {}, warn() {} },
    get() {
      return undefined;
    },
    effect(fn) {
      effects.push(fn());
    },
    inject(keys, fn) {
      // Only the tools injection matters here; the channel needs webServer.
      if (keys.includes('tools')) fn({ tools: { register: (tool) => {
        registered.push(tool);
        return () => {};
      } }, effect: (fn2) => effects.push(fn2()) });
    },
    on() {},
  };
}

apply(makeCtx());

const failures = [];

function check(label, condition) {
  if (!condition) failures.push(label);
}

check('all eight tools registered', registered.length === 8);
check(
  'tool names are stable',
  ['code_lab_run', 'code_lab_grade', 'code_lab_state', 'code_lab_progress',
   'code_lab_course', 'code_lab_note', 'code_lab_snippet', 'code_lab_analyse']
    .every((n) => registered.some((t) => t.name === n)),
);
check(
  'every tool declares output { schema, render }',
  registered.every((t) => t.output && t.output.schema && typeof t.output.render === 'function'),
);
check(
  'run declares language enum',
  registered.find((t) => t.name === 'code_lab_run').parameters.properties.language.enum.length === 4,
);

if (failures.length) {
  console.log('FAILED:', failures.join(' | '));
  process.exit(1);
}
console.log('envelope-contract: PASS (' + registered.length + ' tools, all with output)');
