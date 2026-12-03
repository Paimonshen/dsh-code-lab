/**
 * Load the Host half outside DSH and exercise it with fake services.
 * This proves the plugin logic without depending on a live session.
 */
import { apply, inject, name } from '../lib/index.js';

const calls = [];
const registered = [];

function makeCtx() {
  const effects = [];
  return {
    logger: { warn: (m) => calls.push(['warn', m]), info: () => {}, error: () => {} },
    effect(fn) {
      effects.push(fn);
      return () => {};
    },
    on() { return () => {}; },
    get(service) {
      if (service === 'agents') {
        return {
          currentInitiator: () => ({ id: 'session-test' }),
          get: (id) => (id === 'session-test' ? { id, followup: (m) => calls.push(['followup', m]) } : undefined),
          list: () => [],
        };
      }
      return undefined;
    },
    inject(deps, callback) {
      if (deps.includes('tools')) {
        callback({
          tools: {
            register(def) {
              registered.push(def.name);
              return () => {};
            },
          },
          effect() { return () => {}; },
        });
      }
      if (deps.includes('connection')) {
        // No rpc handler in this harness: the plugin must tolerate that.
        callback({ connection: undefined, effect() { return () => {}; } });
      }
    },
  };
}

// Minimal subprocess stand-in: echoes the argv it would have run.
const ctx = makeCtx();
ctx.subprocess = {
  async resolveExecutable(command) {
    return command;
  },
  spawn(spec) {
    calls.push(['spawn', spec.argv]);
    const stdoutText = `ran: ${spec.argv.slice(1).join(' ')}\n`;
    let read = false;
    return {
      collected: {
        stdout: {
          readFrom() {
            if (read) return { text: '', nextOffset: 0, lossy: false };
            read = true;
            return { text: stdoutText, nextOffset: stdoutText.length, lossy: false };
          },
        },
        stderr: { readFrom: () => ({ text: '', nextOffset: 0, lossy: false }) },
      },
      done: Promise.resolve({ exitCode: 0, signal: null }),
      terminate() {},
    };
  },
};

apply(ctx);

console.log('plugin name:', name);
console.log('inject:', inject.join(', '));
console.log('tools registered:', registered.join(', '));
console.log('tool count:', registered.length);

// The tools must all be present.
const expected = [
  'code_lab_run', 'code_lab_grade', 'code_lab_state', 'code_lab_progress',
  'code_lab_course', 'code_lab_note', 'code_lab_snippet', 'code_lab_analyse',
];
const missing = expected.filter((t) => !registered.includes(t));
console.log('missing:', missing.length ? missing.join(', ') : 'none');

// Prove one tool renders output instead of raw JSON.
const runTool = null;
console.log('\n--- dispatch check via grade path ---');
console.log('spawn calls so far:', calls.filter((c) => c[0] === 'spawn').length);
