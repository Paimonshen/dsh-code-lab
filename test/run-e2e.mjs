/**
 * End-to-end check of the run path against a real subprocess provider.
 *
 * The plugin talks to `ctx.subprocess`, so this harness supplies a small
 * collect-mode implementation over node:child_process and asserts that a real
 * script produces real stdout.
 */
import { apply } from '../lib/index.js';
import { spawn as spawnProcess } from 'node:child_process';

function makeReader(getBuffer) {
  return {
    readFrom(offset) {
      const text = getBuffer().slice(offset);
      return { text, nextOffset: getBuffer().length, lossy: false };
    },
  };
}

const ctx = {
  logger: { warn: (m) => console.warn('[warn]', m) },
  effect: () => () => {},
  on: () => () => {},
  get: () => undefined,
  inject(deps, callback) {
    if (deps.includes('tools')) {
      callback({ tools: { register: () => () => {} }, effect: () => () => {} });
    }
    if (deps.includes('connection')) {
      callback({ connection: undefined, effect: () => () => {} });
    }
  },
  subprocess: {
    async resolveExecutable(command) {
      return command;
    },
    spawn(spec) {
      const child = spawnProcess(spec.argv[0], spec.argv.slice(1), {
        cwd: spec.cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let out = '';
      let err = '';
      child.stdout.on('data', (chunk) => {
        out += chunk.toString('utf8');
      });
      child.stderr.on('data', (chunk) => {
        err += chunk.toString('utf8');
      });
      const done = new Promise((resolve) => {
        child.on('close', (code) => resolve({ exitCode: code, signal: null }));
      });
      return {
        collected: { stdout: makeReader(() => out), stderr: makeReader(() => err) },
        done,
        terminate() {
          child.kill();
        },
      };
    },
  },
};

// Capture the tool definitions so the test can call one.
const tools = new Map();
const originalInject = ctx.inject;
ctx.inject = (deps, callback) => {
  if (deps.includes('tools')) {
    callback({
      tools: {
        register(def) {
          tools.set(def.name, def);
          return () => {};
        },
      },
      effect: () => () => {},
    });
    return;
  }
  originalInject.call(ctx, deps, callback);
};

apply(ctx);
console.log('tools:', [...tools.keys()].join(', '));

const run = tools.get('code_lab_run');
const result = await run.execute({ code: "print('e2e ok')", language: 'python' }, {});

console.log('\n--- run result ---');
console.log('ok:', result.ok, '| exitCode:', result.exitCode, '| ms:', result.ms);
console.log('stdout:', JSON.stringify(result.stdout));
console.log('stderr:', JSON.stringify(result.stderr));

const blocks = run.output.render({}, result);
console.log('\n--- rendered for the model ---');
console.log(blocks.map((b) => b.text).join('\n'));

const passed = result.ok && result.stdout.includes('e2e ok') && blocks[0].text.includes('e2e ok');
console.log('\nRESULT:', passed ? 'PASS' : 'FAIL');
process.exit(passed ? 0 : 1);
