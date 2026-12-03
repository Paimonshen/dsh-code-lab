# Code lab

A floating workspace for trying code out inside DeepSeek Harness.

## What it does

- **Run four languages** — Python, JavaScript, TypeScript and PowerShell. Each run reports stdout, stderr, the exit code and how long it took. Runs are capped at 20 seconds and start in the session working directory.
- **Graded lessons** — import a course package as JSON; each lesson declares checks (`contains`, `equals`, `notContains`) that grade the answer's output. Attempts and completion times are recorded per session.
- **Progress export** — export lesson progress as JSON or Markdown.
- **Notes and snippets** — keep Markdown notes attached to a lesson, and save reusable code snippets per language.
- **Hand off to the chat** — send the code itself into the current conversation as a plain user message. The conversation answers there; nothing is analysed inside this panel.

## Using it

The launcher sits in the composer tool row. Click it to open the panel, drag the header to move it, and pick a tab.

The same operations are available to the model as tools, so you can ask for them in words:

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

## Limitations

- TypeScript needs Node 22.6 or newer, which provides `--experimental-strip-types`.
- Each language must be on `PATH`; a missing interpreter is reported instead of failing silently.
- Session data is stored as JSON under the plugin data directory. It is per session, not shared across sessions.
