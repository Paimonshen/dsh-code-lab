# dsh-code-lab

Code lab for DeepSeek Harness — run Python, JavaScript, TypeScript and PowerShell in a floating panel, grade course lessons, keep notes and snippets, and hand code to the conversation for the main model to answer.

## Features

- **Four languages** with stdout, stderr, exit code and duration. Runs are capped at 20 seconds and start in the session working directory.
- **Syntax highlighting** while you type, following the host light/dark theme.
- **Graded lessons** from a JSON course package, with attempts and completion recorded per session.
- **Progress export** as JSON or Markdown.
- **Notes and snippets**, stored per session.
- **Hand-off**: the code is delivered as a plain user message, so the chat answers it there.
- **Eight agent tools** mirroring every panel action.

## Install

```bash
dsh plugin add dsh-code-lab
```

Or, on the Plugins page, **Add plugin** and choose this directory.

The launcher appears in the composer tool row after a page refresh. The `code_lab_*` tools join the tool set of the **next** session you open, because a session's tools are fixed when it starts.

## Agent tools

| Tool | Purpose |
| --- | --- |
| `code_lab_run` | Run a snippet and return its output |
| `code_lab_grade` | Grade an answer for a lesson |
| `code_lab_state` | Read the course, progress, notes and snippets |
| `code_lab_progress` | Export progress as JSON or Markdown |
| `code_lab_course` | Import a course package |
| `code_lab_note` | Save a note |
| `code_lab_snippet` | Save a snippet |
| `code_lab_analyse` | Send code into the conversation |

## Course package format

```json
{
  "title": "Python basics",
  "lessons": [
    {
      "id": "hello",
      "title": "Say hello",
      "language": "python",
      "description": "Print a greeting.",
      "checks": [{ "label": "Prints the greeting", "contains": "Hello" }],
      "hint": "Use print().",
      "reference": "print('Hello')"
    }
  ]
}
```

## How it fits together

```
lib/index.js       Host half
                   ├─ ctx.subprocess      real execution, collect or piped output
                   ├─ per-session store   course, progress, notes, snippets as JSON
                   ├─ rpc.handle          the /code-lab channel
                   └─ ctx.tools.register  the eight agent tools
client/client.js   Client half
                   ├─ shell.overlay            the floating panel
                   └─ conversation.input.left  the launcher button
```

Both halves call the same functions, so the panel and the tools cannot drift apart.

## Implementation notes

These are the things that were not obvious and are easy to get wrong again:

- **The channel envelope is `{ ok, value }`.** The payload rides in `value`; a failure carries `error`. Returning the operation's own object directly makes every field read as `undefined` on the Client.
- **`resolveExecutable` uses a scrubbed PATH.** On Windows that often omits per-user installs, so the Host tries absolute install locations first and only then bare names.
- **`DSH_PROFILE` is empty in the Host process.** Use `DSH_PROFILE_DIR`, which is set, or data lands in the wrong directory.
- **Never hardcode white text on `--dsw-alias-brand-primary`.** In the dark theme the accent is light, so `color: #fff` becomes invisible. Emphasis uses the host's own text colour over a strengthened surface.
- **`ctx.connection` may be unreachable when `apply` runs.** Resolve it per call, with `ctx.get('connection')` as a fallback.
- **`process.cwd()` is unreliable inside an archive.** Pick the first directory that actually exists.

## Tests

```bash
node test/host-smoke.mjs        # Host loads outside DSH with fake services
node test/run-e2e.mjs           # real subprocess, real stdout
node test/envelope-contract.mjs # every tool declares output; names are stable
```

## Limitations

- TypeScript needs Node 22.6 or newer, which provides `--experimental-strip-types`.
- A missing interpreter is reported instead of failing silently.
- Session data is per session, not shared across sessions.

## Licence

MIT
