/**
 * dsh-code-lab — Client half.
 *
 * A floating workspace anchored to the composer:
 *  - a launcher button in `conversation.input.left`
 *  - the panel itself in `shell.overlay`, portalled above the app
 *
 * Everything is rendered from theme tokens so light and dark follow the host.
 */
window.__ModuleLoader__.load({
  id: 'dsh-code-lab',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const CHANNEL = '/code-lab';
    const STYLE_ID = 'code-lab-styles';
    const PANEL_ID = 'code-lab-panel';

    /* ---------------------------------------------------------------- *
     * Strings
     * ---------------------------------------------------------------- */

    const STRINGS = {
      en: {
        launcher: 'Code lab',
        title: 'Code lab',
        close: 'Close',
        tabs: {
          editor: 'Editor',
          lesson: 'Lessons',
          course: 'Course',
          progress: 'Progress',
          notes: 'Notes',
          snippets: 'Snippets',
          handoff: 'Hand off',
        },
        run: 'Run',
        running: 'Running…',
        analyse: 'Send code to chat',
        stdin: 'Optional standard input',
        empty: 'Nothing to show yet.',
        exit: 'Exit',
        elapsed: 'ms',
        timedOut: 'stopped at the time limit',
        stderr: 'stderr',
        sendNote: 'Save note',
        sendSnippet: 'Save snippet',
        submit: 'Submit answer',
        grading: 'Grading…',
        passed: 'Every check passed',
        failed: 'Not passing yet',
        hint: 'Hint',
        reference: 'Reference answer',
        exportJson: 'Export JSON',
        exportMarkdown: 'Export Markdown',
        importCourse: 'Import course',
        coursePlaceholder: 'Paste a course package as JSON…',
        noteTitle: 'Note title',
        noteBody: 'Markdown body',
        snippetTitle: 'Snippet title',
        snippetBody: 'Code',
        copy: 'Copy',
        copied: 'Copied',
        lessonTitle: 'Lesson',
        attempts: 'attempts',
        done: 'Done',
        pending: 'Not done',
        noCourse: 'No course imported yet.',
        noLessons: 'This course has no lessons.',
        handoffHint:
          'The code is delivered as a plain user message, so the conversation answers it there — nothing is shown in this panel.',
        sent: 'Sent to the chat',
        saveFailed: 'Could not save',
        runFailed: 'Could not run',
        pickLanguage: 'Language',
      },
      zh: {
        launcher: '代码实验室',
        title: '代码实验室',
        close: '关闭',
        tabs: {
          editor: '编辑器',
          lesson: '关卡',
          course: '课程',
          progress: '进度',
          notes: '笔记',
          snippets: '片段',
          handoff: '发到对话',
        },
        run: '运行',
        running: '运行中…',
        analyse: '发送到对话',
        stdin: '可选标准输入',
        empty: '暂时没有内容。',
        exit: '退出码',
        elapsed: '毫秒',
        timedOut: '到达时限已停止',
        stderr: '错误输出',
        sendNote: '保存笔记',
        sendSnippet: '保存片段',
        submit: '提交评判',
        grading: '评判中…',
        passed: '全部检查通过',
        failed: '尚未通过',
        hint: '提示',
        reference: '参考答案',
        exportJson: '导出 JSON',
        exportMarkdown: '导出 Markdown',
        importCourse: '导入课程',
        coursePlaceholder: '粘贴课程包 JSON…',
        noteTitle: '笔记标题',
        noteBody: 'Markdown 正文',
        snippetTitle: '片段标题',
        snippetBody: '代码',
        copy: '复制',
        copied: '已复制',
        lessonTitle: '关卡',
        attempts: '次尝试',
        done: '已完成',
        pending: '未完成',
        noCourse: '还没有导入课程。',
        noLessons: '这门课程还没有关卡。',
        handoffHint: '代码会作为一条普通用户消息发进对话，由对话直接作答——本面板不显示分析结果。',
        sent: '已发送到对话',
        saveFailed: '保存失败',
        runFailed: '运行失败',
        pickLanguage: '语言',
      },
    };

    const LANGS = [
      { id: 'python', label: 'Python' },
      { id: 'javascript', label: 'JavaScript' },
      { id: 'typescript', label: 'TypeScript' },
      { id: 'powershell', label: 'PowerShell' },
    ];

    const SAMPLES = {
      python: "print('Hello from the code lab')\n",
      javascript: "console.log('Hello from the code lab')\n",
      typescript: "const greeting: string = 'Hello from the code lab'\nconsole.log(greeting)\n",
      powershell: "Write-Output 'Hello from the code lab'\n",
    };

    /* ---------------------------------------------------------------- *
     * Theme tokens
     * ---------------------------------------------------------------- */

    const T = {
      text: 'var(--dsw-alias-label-primary, inherit)',
      text2: 'var(--dsw-alias-label-secondary, inherit)',
      bg: 'var(--dsw-alias-bg-base, Canvas)',
      bg1: 'var(--dsw-alias-bg-layer-1, Canvas)',
      bg2: 'var(--dsw-alias-bg-layer-2, Canvas)',
      line1: 'var(--dsw-alias-border-l1, rgba(127,127,127,.28))',
      line2: 'var(--dsw-alias-border-l2, rgba(127,127,127,.45))',
      brand: 'var(--dsw-alias-brand-primary, #5b7cfa)',
      ok: 'var(--dsw-alias-state-success-primary, #3fb27f)',
      err: 'var(--dsw-alias-state-error-primary, #e5484d)',
      warn: 'var(--dsw-alias-state-warn-primary, #f5a524)',
      mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      radius: '12px',
      radiusS: '8px',
      radiusXs: '6px',
      dur: '160ms',
    };

    const SYNTAX = {
      keyword: T.brand,
      string: T.ok,
      number: T.warn,
      comment: T.text2,
      fn: T.text,
    };

    /* ---------------------------------------------------------------- *
     * Locale
     * ---------------------------------------------------------------- */

    function pickStrings(locale) {
      const base = String(locale || '').toLowerCase();
      return base.startsWith('zh') ? STRINGS.zh : STRINGS.en;
    }

    /* ---------------------------------------------------------------- *
     * Styles
     * ---------------------------------------------------------------- */

    function buildCss() {
      return [
        `.${PANEL_ID}{position:fixed;display:flex;flex-direction:column;overflow:hidden;`,
        `width:min(520px,calc(100vw - 24px));height:min(78vh,660px);`,
        `background:${T.bg};color:${T.text};border:1px solid ${T.line1};border-radius:${T.radius};`,
        `box-shadow:0 18px 48px rgba(0,0,0,.28),0 2px 8px rgba(0,0,0,.16);`,
        `font:13px/1.55 inherit;z-index:2147482000;}`,
        `.${PANEL_ID} *{box-sizing:border-box;}`,
        `.cl-head{display:flex;align-items:center;gap:10px;height:46px;flex:none;`,
        `padding:0 10px 0 14px;border-bottom:1px solid ${T.line1};`,
        `cursor:grab;user-select:none;}`,
        `.cl-head.dragging{cursor:grabbing;}`,
        `.cl-grip{width:4px;height:18px;border-radius:2px;background:${T.line2};flex:none;}`,
        `.cl-title{font-size:13.5px;font-weight:600;letter-spacing:.2px;flex:1;`,
        `overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}`,
        `.cl-icon{width:28px;height:28px;flex:none;display:inline-flex;align-items:center;`,
        `justify-content:center;border:0;border-radius:${T.radiusS};cursor:pointer;`,
        `background:transparent;color:${T.text2};font-size:15px;transition:background ${T.dur},color ${T.dur};}`,
        `.cl-icon:hover{background:${T.bg2};color:${T.text};}`,
        `.cl-tabs{display:flex;gap:2px;flex:none;padding:8px 10px 0;flex-wrap:wrap;}`,
        `.cl-tab{border:0;cursor:pointer;padding:5px 10px;border-radius:${T.radiusXs};`,
        `background:transparent;color:${T.text2};font-size:12px;font-weight:500;`,
        `transition:background ${T.dur},color ${T.dur};}`,
        `.cl-tab:hover{background:${T.bg2};color:${T.text};}`,
        `.cl-tab[aria-selected="true"]{background:${T.bg2};color:${T.text};font-weight:600;`,
        `box-shadow:inset 0 0 0 1px ${T.line2};}`,
        `.cl-body{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;`,
        `padding:10px 12px 12px;overflow:auto;}`,
        `.cl-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}`,
        `.cl-spacer{flex:1;}`,
        `.cl-btn{appearance:none;border:1px solid ${T.line2};border-radius:${T.radiusS};`,
        `cursor:pointer;padding:0 12px;height:30px;font-size:12.5px;font-weight:500;`,
        `background:${T.bg1};color:${T.text};transition:background ${T.dur},border-color ${T.dur};}`,
        `.cl-btn:hover:not(:disabled){background:${T.bg2};}`,
        `.cl-btn:disabled{opacity:.5;cursor:default;}`,
        /* Emphasis keeps the host's own text colour and only strengthens the
           surface, so it stays legible whether the brand accent is light or dark. */
        `.cl-btn.primary{background:${T.bg2};color:${T.text};font-weight:600;`,
        `border-color:${T.line2};box-shadow:inset 0 0 0 1px ${T.line2};}`,
        `.cl-btn.primary:hover:not(:disabled){filter:brightness(1.06);}`,
        `.cl-seg{display:inline-flex;gap:2px;padding:3px;border-radius:${T.radiusS};`,
        `background:${T.bg2};border:1px solid ${T.line1};}`,
        `.cl-seg button{border:0;cursor:pointer;padding:3px 9px;border-radius:${T.radiusXs};`,
        `background:transparent;color:${T.text2};font-size:11.5px;font-weight:500;}`,
        `.cl-seg button[aria-pressed="true"]{background:${T.bg};color:${T.text};`,
        `font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.16);}`,
        `.cl-input,.cl-textarea,.cl-select{width:100%;padding:7px 10px;font:inherit;`,
        `border-radius:${T.radiusS};border:1px solid ${T.line1};`,
        `background:${T.bg1};color:${T.text};font-size:12.5px;transition:border-color ${T.dur};}`,
        `.cl-input:focus,.cl-textarea:focus,.cl-select:focus{outline:none;border-color:${T.brand};}`,
        `.cl-textarea{resize:vertical;min-height:120px;}`,
        `.cl-editor{position:relative;flex:1;min-height:180px;display:flex;overflow:hidden;`,
        `border:1px solid ${T.line1};border-radius:${T.radiusS};background:${T.bg1};}`,
        `.cl-editor:focus-within{border-color:${T.brand};}`,
        `.cl-editor pre,.cl-editor textarea{margin:0;padding:10px 12px;`,
        `font-family:${T.mono};font-size:12.5px;line-height:1.6;`,
        `white-space:pre;word-break:normal;overflow:auto;`,
        `width:100%;height:100%;border:0;box-sizing:border-box;}`,
        `.cl-editor pre{position:absolute;inset:0;pointer-events:none;color:${T.text};}`,
        `.cl-editor textarea{position:relative;background:transparent;color:transparent;`,
        `caret-color:${T.text};resize:none;outline:none;}`,
        `.cl-editor textarea::selection{background:color-mix(in srgb,${T.brand} 32%,transparent);}`,
        `.cl-code{margin:0;padding:10px 12px;border-radius:${T.radiusS};`,
        `border:1px solid ${T.line1};background:${T.bg1};font-family:${T.mono};`,
        `font-size:12px;line-height:1.6;white-space:pre-wrap;word-break:break-word;`,
        `max-height:240px;overflow:auto;}`,
        `.cl-out{display:flex;flex-direction:column;gap:0;border-radius:${T.radiusS};`,
        `border:1px solid ${T.line1};background:${T.bg1};overflow:hidden;flex:none;}`,
        `.cl-out-head{display:flex;align-items:center;gap:8px;padding:6px 12px;`,
        `background:${T.bg2};border-bottom:1px solid ${T.line1};font-size:11.5px;`,
        `color:${T.text2};font-variant-numeric:tabular-nums;}`,
        `.cl-out-body{max-height:300px;overflow:auto;}`,
        `.cl-out-body pre{margin:0;padding:10px 12px;font-family:${T.mono};`,
        `font-size:12px;line-height:1.6;white-space:pre-wrap;word-break:break-word;}`,
        `.cl-ok{color:${T.ok};font-weight:600;}`,
        `.cl-err{color:${T.err};font-weight:600;}`,
        `.cl-card{border:1px solid ${T.line1};border-radius:${T.radiusS};`,
        `background:${T.bg1};padding:10px 12px;display:flex;flex-direction:column;gap:6px;}`,
        `.cl-card h4{margin:0;font-size:12.5px;font-weight:600;}`,
        `.cl-muted{color:${T.text2};font-size:11.5px;line-height:1.5;}`,
        `.cl-msg{padding:8px 10px;border-radius:${T.radiusS};font-size:12px;border:1px solid transparent;}`,
        `.cl-msg.ok{color:${T.ok};border-color:color-mix(in srgb,${T.ok} 40%,transparent);`,
        `background:color-mix(in srgb,${T.ok} 10%,transparent);}`,
        `.cl-msg.err{color:${T.err};border-color:color-mix(in srgb,${T.err} 40%,transparent);`,
        `background:color-mix(in srgb,${T.err} 10%,transparent);}`,
        `.cl-checks{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:3px;}`,
        `.cl-checks li{font-size:12px;}`,
        `.cl-split{display:flex;flex-direction:column;gap:10px;min-height:0;flex:1;}`,
        `.cl-kw{font-weight:600;}`,
        `.cl-fab{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;`,
        `border:1px solid ${T.line1};border-radius:${T.radiusXs};cursor:pointer;`,
        `background:transparent;color:${T.text2};font-size:12px;font-weight:500;`,
        `transition:background ${T.dur},color ${T.dur};}`,
        `.cl-fab:hover{background:${T.bg2};color:${T.text};}`,
        `.cl-fab[aria-pressed="true"]{background:${T.bg2};border-color:${T.line2};color:${T.text};`,
        `font-weight:600;box-shadow:inset 0 0 0 1px ${T.line2};}`,
        `@media (prefers-reduced-motion: reduce){.${PANEL_ID} *{transition:none!important;}}`,
      ].join('');
    }

    function ensureStyles() {
      if (typeof document === 'undefined') return () => {};
      const existing = document.getElementById(STYLE_ID);
      if (existing) return () => existing.remove();
      const element = document.createElement('style');
      element.id = STYLE_ID;
      element.textContent = buildCss();
      document.head.appendChild(element);
      return () => element.remove();
    }

    /* ---------------------------------------------------------------- *
     * Syntax highlighting
     * ---------------------------------------------------------------- */

    const KEYWORDS = {
      python: `and as assert async await break class continue def del elif else except finally for
        from global if import in is lambda nonlocal not or pass raise return try while with yield
        True False None self`.split(/\s+/),
      javascript: `async await break case catch class const continue debugger default delete do else
        export extends false finally for from function if import in instanceof let new null of
        return static super switch this throw true try typeof undefined var void while with yield`
        .split(/\s+/),
      typescript: `abstract any as async await boolean break case catch class const continue declare
        default delete do else enum export extends false finally for from function if implements
        import in instanceof interface let namespace never new null number object of private
        protected public readonly return static string super switch this throw true try type
        undefined union unknown var void while with yield`.split(/\s+/),
      powershell: `begin break catch class continue data do dynamicparam else elseif end enum exit
        filter finally for foreach from function if in param process return switch throw trap try
        until using var while echo write-output write-host get-childitem set-item foreach-object
        where-object select-object test-path new-item remove-item null true false`.split(/\s+/),
    };

    const KEYWORD_SETS = {};
    for (const id of Object.keys(KEYWORDS)) KEYWORD_SETS[id] = new Set(KEYWORDS[id]);

    const CH = {
      dquote: String.fromCharCode(34),
      squote: String.fromCharCode(39),
      backtick: String.fromCharCode(96),
      backslash: String.fromCharCode(92),
      hash: '#',
      slash: '/',
      star: '*',
      lt: '<',
      gt: '>',
      newline: String.fromCharCode(10),
    };

    function isIdentStart(ch) {
      return /[A-Za-z_$]/.test(ch);
    }
    function isIdentPart(ch) {
      return /[A-Za-z0-9_$]/.test(ch);
    }
    function isDigit(ch) {
      return ch >= '0' && ch <= '9';
    }

    /** Split source into [class, text] runs. Single pass; strings and comments win. */
    function tokenize(source, language) {
      const text = String(source ?? '');
      const keywords = KEYWORD_SETS[language] || KEYWORD_SETS.python;
      const jsLike = language === 'javascript' || language === 'typescript';
      const ps = language === 'powershell';
      const py = !jsLike && !ps;
      const runs = [];
      let buffer = '';

      const flush = () => {
        if (buffer) {
          runs.push(['', buffer]);
          buffer = '';
        }
      };

      let index = 0;
      while (index < text.length) {
        const ch = text[index];
        const two = text.slice(index, index + 2);

        if ((py || ps) && ch === CH.hash) {
          let end = index;
          while (end < text.length && text[end] !== CH.newline) end += 1;
          flush();
          runs.push(['cl-comment', text.slice(index, end)]);
          index = end;
          continue;
        }
        if (jsLike && two === `${CH.slash}${CH.slash}`) {
          let end = index;
          while (end < text.length && text[end] !== CH.newline) end += 1;
          flush();
          runs.push(['cl-comment', text.slice(index, end)]);
          index = end;
          continue;
        }
        if (jsLike && two === `${CH.slash}${CH.star}`) {
          const close = text.indexOf(`${CH.star}${CH.slash}`, index + 2);
          const end = close < 0 ? text.length : close + 2;
          flush();
          runs.push(['cl-comment', text.slice(index, end)]);
          index = end;
          continue;
        }
        if (ps && two === `${CH.lt}${CH.lt}${CH.hash}`.slice(0, 2) && text.startsWith(`${CH.lt}${CH.lt}${CH.hash}`, index)) {
          const close = text.indexOf(`${CH.hash}${CH.gt}`, index + 3);
          const end = close < 0 ? text.length : close + 2;
          flush();
          runs.push(['cl-comment', text.slice(index, end)]);
          index = end;
          continue;
        }

        if (ch === CH.dquote || ch === CH.squote) {
          const triple = text.slice(index, index + 3) === ch + ch + ch;
          const quote = triple ? ch + ch + ch : ch;
          let end = index + quote.length;
          while (end < text.length) {
            if (text.slice(end, end + quote.length) === quote) {
              end += quote.length;
              break;
            }
            end += text[end] === CH.backslash ? 2 : 1;
          }
          flush();
          runs.push(['cl-string', text.slice(index, end)]);
          index = end;
          continue;
        }
        if (jsLike && ch === CH.backtick) {
          let end = index + 1;
          while (end < text.length) {
            if (text[end] === CH.backslash) end += 2;
            else if (text[end] === CH.backtick) {
              end += 1;
              break;
            } else end += 1;
          }
          flush();
          runs.push(['cl-string', text.slice(index, end)]);
          index = end;
          continue;
        }

        if (isDigit(ch)) {
          let end = index;
          while (end < text.length && (isDigit(text[end]) || text[end] === '.' || text[end] === '_')) {
            end += 1;
          }
          flush();
          runs.push(['cl-number', text.slice(index, end)]);
          index = end;
          continue;
        }

        if (isIdentStart(ch)) {
          let end = index;
          while (end < text.length && isIdentPart(text[end])) end += 1;
          const word = text.slice(index, end);
          let lookahead = end;
          while (lookahead < text.length && /[ \t]/.test(text[lookahead])) lookahead += 1;
          const isCall = text[lookahead] === '(';
          flush();
          if (keywords.has(word)) runs.push(['cl-kw', word]);
          else if (isCall) runs.push(['cl-fn', word]);
          else runs.push(['', word]);
          index = end;
          continue;
        }

        buffer += ch;
        index += 1;
      }

      flush();
      return runs;
    }

    function highlight(source, language) {
      const runs = tokenize(source, language);
      return runs.map((run, position) => {
        const [kind, text] = run;
        if (!kind) return text;
        const style =
          kind === 'cl-string'
            ? { color: SYNTAX.string }
            : kind === 'cl-number'
              ? { color: SYNTAX.number }
              : kind === 'cl-comment'
                ? { color: SYNTAX.comment, fontStyle: 'italic' }
                : kind === 'cl-fn'
                  ? { color: SYNTAX.fn }
                  : { color: SYNTAX.keyword };
        return h('span', { key: position, className: kind === 'cl-kw' ? 'cl-kw' : undefined, style }, text);
      });
    }

    /* ---------------------------------------------------------------- *
     * Code editor: highlighted <pre> under a transparent <textarea>
     * ---------------------------------------------------------------- */

    function CodeEditor(props) {
      const textareaRef = React.useRef(null);
      const preRef = React.useRef(null);

      const sync = React.useCallback(() => {
        const area = textareaRef.current;
        const pre = preRef.current;
        if (!area || !pre) return;
        pre.scrollTop = area.scrollTop;
        pre.scrollLeft = area.scrollLeft;
      }, []);

      const onChange = React.useCallback(
        (event) => {
          props.onChange(event.target.value);
          sync();
        },
        [props, sync],
      );

      return h(
        'div',
        { className: 'cl-editor' },
        h(
          'pre',
          { ref: preRef, 'aria-hidden': 'true' },
          highlight(props.value, props.language),
          CH.newline,
        ),
        h('textarea', {
          ref: textareaRef,
          value: props.value,
          spellCheck: false,
          placeholder: props.placeholder,
          onChange,
          onScroll: sync,
          'aria-label': props.label,
        }),
      );
    }

    /* ---------------------------------------------------------------- *
     * Small primitives
     * ---------------------------------------------------------------- */

    const Button = (props) =>
      h(
        'button',
        {
          className: `cl-btn${props.primary ? ' primary' : ''}`,
          onClick: props.onClick,
          disabled: props.disabled,
          title: props.title,
          type: 'button',
        },
        props.children,
      );

    const Segmented = (props) =>
      h(
        'div',
        { className: 'cl-seg', role: 'group', 'aria-label': props.label },
        props.items.map((item) =>
          h(
            'button',
            {
              key: item.id,
              type: 'button',
              'aria-pressed': item.id === props.value,
              onClick: () => props.onChange(item.id),
            },
            item.label,
          ),
        ),
      );

    const Message = (props) => h('div', { className: `cl-msg ${props.kind}` }, props.children);

    function OutputCard(props) {
      const result = props.result;
      const strings = props.strings;
      const failed = result.ok === false || (result.exitCode !== null && result.exitCode !== 0);
      const body = [];
      if (result.error) body.push(result.error);
      if (result.stdout) body.push(result.stdout);
      if (result.stderr) {
        body.push(`${result.stdout ? CH.newline : ''}— ${strings.stderr} —${CH.newline}${result.stderr}`);
      }
      if (!body.length) body.push('(no output)');

      return h(
        'div',
        { className: 'cl-out' },
        h(
          'div',
          { className: 'cl-out-head' },
          h(
            'span',
            { className: failed ? 'cl-err' : 'cl-ok' },
            failed ? '✕' : '✓',
          ),
          h('span', null, `${strings.exit} ${result.exitCode ?? '—'}`),
          h('span', null, `· ${result.ms ?? 0} ${strings.elapsed}`),
          result.timedOut ? h('span', { className: 'cl-err' }, `· ${strings.timedOut}`) : null,
        ),
        h('div', { className: 'cl-out-body' }, h('pre', null, body.join(''))),
      );
    }

    /* ---------------------------------------------------------------- *
     * RPC helper
     * ---------------------------------------------------------------- */

    function useRpc(ctx, sessionRef) {
      return React.useCallback(
        async (endpoint, payload) => {
          // Resolve the connection lazily: the service may not be reachable when
          // apply() runs, and a retained instance can go stale across reloads.
          let connection = null;
          try {
            connection = ctx.connection;
          } catch {
            /* the context may be inactive; report it below */
          }
          if (!connection?.rpc?.call) {
            try {
              connection = ctx.get('connection');
            } catch {
              connection = null;
            }
          }
          if (!connection?.rpc?.call) {
            throw new Error('The connection service is unavailable.');
          }
          const body = { ...(payload ?? {}) };
          const sessionId = sessionRef?.current;
          if (sessionId) body.sessionId = sessionId;
          const envelope = await connection.rpc.call(CHANNEL, endpoint, body);
          // The channel answers with `{ ok, value }`; unwrap so callers see the
          // operation's own result.
          if (envelope && typeof envelope === 'object' && 'ok' in envelope && 'value' in envelope) {
            if (envelope.ok === false) {
              throw new Error(envelope.error || 'The operation failed.');
            }
            return envelope.value;
          }
          if (envelope && envelope.ok === false) {
            throw new Error(envelope.error || 'The operation failed.');
          }
          return envelope;
        },
        [ctx, sessionRef],
      );
    }

    /* ---------------------------------------------------------------- *
     * Tabs
     * ---------------------------------------------------------------- */

    function EditorTab(props) {
      const strings = props.strings;
      const rpc = props.rpc;
      const [language, setLanguage] = React.useState('python');
      const [code, setCode] = React.useState(SAMPLES.python);
      const [stdin, setStdin] = React.useState('');
      const [busy, setBusy] = React.useState(false);
      const [result, setResult] = React.useState(null);
      const [notice, setNotice] = React.useState(null);

      const run = React.useCallback(async () => {
        setBusy(true);
        setResult(null);
        setNotice(null);
        try {
          setResult(await rpc('run', { code, language, stdin }));
        } catch (error) {
          setNotice({ kind: 'err', text: `${strings.runFailed}: ${error.message}` });
        } finally {
          setBusy(false);
        }
      }, [code, language, rpc, stdin, strings.runFailed]);

      const send = React.useCallback(async () => {
        setBusy(true);
        setNotice(null);
        try {
          const response = await rpc('analyse', { code });
          if (response?.ok) setNotice({ kind: 'ok', text: strings.sent });
          else setNotice({ kind: 'err', text: response?.error || strings.runFailed });
        } catch (error) {
          setNotice({ kind: 'err', text: `${strings.runFailed}: ${error.message}` });
        } finally {
          setBusy(false);
        }
      }, [code, rpc, strings.runFailed, strings.sent]);

      return h(
        'div',
        { className: 'cl-split' },
        h(
          'div',
          { className: 'cl-row' },
          h(Segmented, {
            items: LANGS,
            value: language,
            label: strings.pickLanguage,
            onChange: (next) => {
              setLanguage(next);
              setCode(SAMPLES[next]);
              setResult(null);
            },
          }),
          h('span', { className: 'cl-spacer' }),
          h(Button, { onClick: run, disabled: busy, primary: true }, busy ? strings.running : strings.run),
          h(Button, { onClick: send, disabled: busy }, strings.analyse),
        ),
        h(CodeEditor, {
          value: code,
          language,
          onChange: setCode,
          label: strings.tabs.editor,
          placeholder: strings.empty,
        }),
        h('input', {
          className: 'cl-input',
          value: stdin,
          placeholder: strings.stdin,
          onChange: (event) => setStdin(event.target.value),
          'aria-label': strings.stdin,
        }),
        notice ? h(Message, { kind: notice.kind }, notice.text) : null,
        result ? h(OutputCard, { result, strings }) : null,
      );
    }

    function LessonTab(props) {
      const strings = props.strings;
      const rpc = props.rpc;
      const [state, setState] = React.useState(null);
      const [lessonId, setLessonId] = React.useState('');
      const [code, setCode] = React.useState('');
      const [busy, setBusy] = React.useState(false);
      const [result, setResult] = React.useState(null);

      React.useEffect(() => {
        let alive = true;
        rpc('state', {})
          .then((next) => {
            if (!alive) return;
            setState(next);
            const first = next?.course?.lessons?.[0];
            if (first) setLessonId(first.id);
          })
          .catch(() => {});
        return () => {
          alive = false;
        };
      }, [rpc]);

      const lessons = state?.course?.lessons ?? [];
      const lesson = lessons.find((item) => item.id === lessonId);

      const submit = React.useCallback(async () => {
        setBusy(true);
        setResult(null);
        try {
          setResult(await rpc('grade', { lessonId, code }));
        } catch (error) {
          setResult({ ok: false, error: error.message });
        } finally {
          setBusy(false);
        }
      }, [code, lessonId, rpc]);

      if (!state) return h('div', { className: 'cl-muted' }, strings.empty);
      if (!lessons.length) return h('div', { className: 'cl-muted' }, strings.noCourse);

      return h(
        'div',
        { className: 'cl-split' },
        h(
          'select',
          {
            className: 'cl-select',
            value: lessonId,
            onChange: (event) => {
              setLessonId(event.target.value);
              setResult(null);
            },
            'aria-label': strings.lessonTitle,
          },
          lessons.map((item) => {
            const record = state.progress?.[item.id];
            const mark = record?.status === 'completed' ? ` — ${strings.done}` : '';
            return h('option', { key: item.id, value: item.id }, `${item.title}${mark}`);
          }),
        ),
        lesson?.description ? h('div', { className: 'cl-muted' }, lesson.description) : null,
        h(CodeEditor, {
          value: code,
          language: lesson?.language || 'python',
          onChange: setCode,
          label: strings.submit,
          placeholder: strings.empty,
        }),
        h(
          'div',
          { className: 'cl-row' },
          h(Button, { onClick: submit, disabled: busy || !lessonId, primary: true },
            busy ? strings.grading : strings.submit),
        ),
        result?.ok === false ? h(Message, { kind: 'err' }, result.error) : null,
        result?.ok && result.passed !== undefined
          ? h(
              'div',
              { className: 'cl-card' },
              h('h4', { className: result.passed ? 'cl-ok' : 'cl-err' },
                result.passed ? strings.passed : strings.failed),
              h(
                'ul',
                { className: 'cl-checks' },
                (result.checks || []).map((check, position) =>
                  h(
                    'li',
                    { key: position, className: check.passed ? 'cl-ok' : 'cl-err' },
                    `${check.passed ? '✓' : '✕'} ${check.label}`,
                  ),
                ),
              ),
              h('pre', { className: 'cl-code' }, result.stdout || ''),
              result.hint ? h('div', { className: 'cl-muted' }, `${strings.hint}: ${result.hint}`) : null,
              result.reference
                ? h('div', { className: 'cl-muted' }, `${strings.reference}: ${result.reference}`)
                : null,
            )
          : null,
      );
    }

    function CourseTab(props) {
      const strings = props.strings;
      const rpc = props.rpc;
      const [draft, setDraft] = React.useState('');
      const [state, setState] = React.useState(null);
      const [notice, setNotice] = React.useState(null);

      React.useEffect(() => {
        let alive = true;
        rpc('state', {}).then((next) => {
          if (alive) setState(next);
        }).catch(() => {});
        return () => {
          alive = false;
        };
      }, [rpc]);

      const importCourse = React.useCallback(async () => {
        setNotice(null);
        try {
          const response = await rpc('importCourse', { courseJson: draft });
          if (response?.ok) {
            setState((current) => ({ ...current, course: response.course }));
            setNotice({ kind: 'ok', text: response.course.title });
          } else {
            setNotice({ kind: 'err', text: response?.error || strings.saveFailed });
          }
        } catch (error) {
          setNotice({ kind: 'err', text: error.message });
        }
      }, [draft, rpc, strings.saveFailed]);

      const lessons = state?.course?.lessons ?? [];

      return h(
        'div',
        { className: 'cl-split' },
        h('textarea', {
          className: 'cl-textarea',
          value: draft,
          placeholder: strings.coursePlaceholder,
          onChange: (event) => setDraft(event.target.value),
          'aria-label': strings.coursePlaceholder,
        }),
        h('div', { className: 'cl-row' }, h(Button, { onClick: importCourse, primary: true }, strings.importCourse)),
        notice ? h(Message, { kind: notice.kind }, notice.text) : null,
        state?.course
          ? h(
              'div',
              { className: 'cl-card' },
              h('h4', null, state.course.title),
              lessons.length
                ? h(
                    'ul',
                    { className: 'cl-checks' },
                    lessons.map((item) =>
                      h('li', { key: item.id }, `${item.title} (${item.language || 'python'})`),
                    ),
                  )
                : h('div', { className: 'cl-muted' }, strings.noLessons),
            )
          : h('div', { className: 'cl-muted' }, strings.noCourse),
      );
    }

    function ProgressTab(props) {
      const strings = props.strings;
      const rpc = props.rpc;
      const [state, setState] = React.useState(null);
      const [exported, setExported] = React.useState('');

      React.useEffect(() => {
        let alive = true;
        rpc('state', {}).then((next) => {
          if (alive) setState(next);
        }).catch(() => {});
        return () => {
          alive = false;
        };
      }, [rpc]);

      const exportAs = React.useCallback(
        async (format) => {
          try {
            const response = await rpc('export', { format });
            if (response?.ok) setExported(response.content);
          } catch {
            /* the panel shows the last successful export */
          }
        },
        [rpc],
      );

      const lessons = state?.course?.lessons ?? [];

      return h(
        'div',
        { className: 'cl-split' },
        h(
          'div',
          { className: 'cl-row' },
          h(Button, { onClick: () => exportAs('json') }, strings.exportJson),
          h(Button, { onClick: () => exportAs('markdown') }, strings.exportMarkdown),
        ),
        lessons.length
          ? h(
              'div',
              { className: 'cl-split' },
              lessons.map((item) => {
                const record = state.progress?.[item.id] || {};
                const done = record.status === 'completed';
                return h(
                  'div',
                  { key: item.id, className: 'cl-card' },
                  h('h4', null, item.title),
                  h(
                    'div',
                    { className: done ? 'cl-ok' : 'cl-muted' },
                    `${done ? `✓ ${strings.done}` : strings.pending} · ${record.attempts || 0} ${strings.attempts}`,
                  ),
                );
              }),
            )
          : h('div', { className: 'cl-muted' }, strings.noCourse),
        exported ? h('pre', { className: 'cl-code' }, exported) : null,
      );
    }

    function NotesTab(props) {
      const strings = props.strings;
      const rpc = props.rpc;
      const [title, setTitle] = React.useState('');
      const [body, setBody] = React.useState('');
      const [state, setState] = React.useState(null);
      const [notice, setNotice] = React.useState(null);

      React.useEffect(() => {
        let alive = true;
        rpc('state', {}).then((next) => {
          if (alive) setState(next);
        }).catch(() => {});
        return () => {
          alive = false;
        };
      }, [rpc]);

      const save = React.useCallback(async () => {
        setNotice(null);
        if (!title.trim() || !body.trim()) {
          setNotice({ kind: 'err', text: strings.empty });
          return;
        }
        try {
          const response = await rpc('addNote', { title, body });
          if (response?.ok) {
            setState((current) => ({ ...current, notes: [...(current?.notes || []), response.note] }));
            setTitle('');
            setBody('');
          } else {
            setNotice({ kind: 'err', text: response?.error || strings.saveFailed });
          }
        } catch (error) {
          setNotice({ kind: 'err', text: error.message });
        }
      }, [body, rpc, strings.empty, strings.saveFailed, title]);

      const notes = (state?.notes || []).slice().reverse();

      return h(
        'div',
        { className: 'cl-split' },
        h('input', {
          className: 'cl-input',
          value: title,
          placeholder: strings.noteTitle,
          onChange: (event) => setTitle(event.target.value),
          'aria-label': strings.noteTitle,
        }),
        h('textarea', {
          className: 'cl-textarea',
          value: body,
          placeholder: strings.noteBody,
          onChange: (event) => setBody(event.target.value),
          'aria-label': strings.noteBody,
        }),
        h('div', { className: 'cl-row' }, h(Button, { onClick: save, primary: true }, strings.sendNote)),
        notice ? h(Message, { kind: notice.kind }, notice.text) : null,
        notes.length
          ? h(
              'div',
              { className: 'cl-split' },
              notes.map((note) =>
                h(
                  'div',
                  { key: note.id, className: 'cl-card' },
                  h('h4', null, note.title),
                  h('div', { className: 'cl-muted' }, note.createdAt),
                  h('pre', { className: 'cl-code' }, note.body),
                ),
              ),
            )
          : null,
      );
    }

    function SnippetsTab(props) {
      const strings = props.strings;
      const rpc = props.rpc;
      const [title, setTitle] = React.useState('');
      const [code, setCode] = React.useState('');
      const [language, setLanguage] = React.useState('python');
      const [state, setState] = React.useState(null);
      const [notice, setNotice] = React.useState(null);
      const [copied, setCopied] = React.useState('');

      React.useEffect(() => {
        let alive = true;
        rpc('state', {}).then((next) => {
          if (alive) setState(next);
        }).catch(() => {});
        return () => {
          alive = false;
        };
      }, [rpc]);

      const save = React.useCallback(async () => {
        setNotice(null);
        if (!title.trim() || !code.trim()) {
          setNotice({ kind: 'err', text: strings.empty });
          return;
        }
        try {
          const response = await rpc('addSnippet', { title, code, language });
          if (response?.ok) {
            setState((current) => ({
              ...current,
              snippets: [...(current?.snippets || []), response.snippet],
            }));
            setTitle('');
            setCode('');
          } else {
            setNotice({ kind: 'err', text: response?.error || strings.saveFailed });
          }
        } catch (error) {
          setNotice({ kind: 'err', text: error.message });
        }
      }, [code, language, rpc, strings.empty, strings.saveFailed, title]);

      const snippets = (state?.snippets || []).slice().reverse();

      return h(
        'div',
        { className: 'cl-split' },
        h('input', {
          className: 'cl-input',
          value: title,
          placeholder: strings.snippetTitle,
          onChange: (event) => setTitle(event.target.value),
          'aria-label': strings.snippetTitle,
        }),
        h(Segmented, { items: LANGS, value: language, label: strings.pickLanguage, onChange: setLanguage }),
        h(CodeEditor, {
          value: code,
          language,
          onChange: setCode,
          label: strings.snippetBody,
          placeholder: strings.snippetBody,
        }),
        h('div', { className: 'cl-row' }, h(Button, { onClick: save, primary: true }, strings.sendSnippet)),
        notice ? h(Message, { kind: notice.kind }, notice.text) : null,
        snippets.length
          ? h(
              'div',
              { className: 'cl-split' },
              snippets.map((snippet) =>
                h(
                  'div',
                  { key: snippet.id, className: 'cl-card' },
                  h('h4', null, snippet.title),
                  h(
                    'div',
                    { className: 'cl-row' },
                    h('span', { className: 'cl-muted' }, snippet.language),
                    h('span', { className: 'cl-spacer' }),
                    h(
                      Button,
                      {
                        onClick: async () => {
                          try {
                            await navigator.clipboard.writeText(snippet.code);
                            setCopied(snippet.id);
                          } catch {
                            setCopied('');
                          }
                        },
                      },
                      copied === snippet.id ? strings.copied : strings.copy,
                    ),
                  ),
                  h('pre', { className: 'cl-code' }, highlight(snippet.code, snippet.language)),
                ),
              ),
            )
          : null,
      );
    }

    function HandoffTab(props) {
      const strings = props.strings;
      const rpc = props.rpc;
      const [language, setLanguage] = React.useState('python');
      const [code, setCode] = React.useState('');
      const [notice, setNotice] = React.useState(null);
      const [busy, setBusy] = React.useState(false);

      const send = React.useCallback(async () => {
        setBusy(true);
        setNotice(null);
        try {
          const response = await rpc('analyse', { code });
          if (response?.ok) setNotice({ kind: 'ok', text: strings.sent });
          else setNotice({ kind: 'err', text: response?.error || strings.runFailed });
        } catch (error) {
          setNotice({ kind: 'err', text: error.message });
        } finally {
          setBusy(false);
        }
      }, [code, rpc, strings.runFailed, strings.sent]);

      return h(
        'div',
        { className: 'cl-split' },
        h('div', { className: 'cl-muted' }, strings.handoffHint),
        h(Segmented, { items: LANGS, value: language, label: strings.pickLanguage, onChange: setLanguage }),
        h(CodeEditor, {
          value: code,
          language,
          onChange: setCode,
          label: strings.analyse,
          placeholder: strings.empty,
        }),
        h(
          'div',
          { className: 'cl-row' },
          h(Button, { onClick: send, disabled: busy || !code.trim(), primary: true }, strings.analyse),
        ),
        notice ? h(Message, { kind: notice.kind }, notice.text) : null,
      );
    }

    const TAB_ORDER = ['editor', 'lesson', 'course', 'progress', 'notes', 'snippets', 'handoff'];

    const TAB_COMPONENTS = {
      editor: EditorTab,
      lesson: LessonTab,
      course: CourseTab,
      progress: ProgressTab,
      notes: NotesTab,
      snippets: SnippetsTab,
      handoff: HandoffTab,
    };

    /* ---------------------------------------------------------------- *
     * Panel
     * ---------------------------------------------------------------- */

    function Panel(props) {
      const strings = props.strings;
      const rpc = props.rpc;
      const onClose = props.onClose;

      const [tab, setTab] = React.useState('editor');
      const [position, setPosition] = React.useState(null);
      const dragRef = React.useRef(null);

      React.useEffect(() => {
        const width = Math.min(520, window.innerWidth - 24);
        const height = Math.min(Math.round(window.innerHeight * 0.78), 660);
        setPosition({
          left: Math.max(12, window.innerWidth - width - 20),
          top: Math.max(12, Math.round((window.innerHeight - height) / 2)),
          width,
          height,
        });
      }, []);

      const onPointerDown = React.useCallback(
        (event) => {
          if (event.target.closest('button')) return;
          const panel = document.getElementById(PANEL_ID);
          if (!panel) return;
          const box = panel.getBoundingClientRect();
          dragRef.current = { x: event.clientX, y: event.clientY, left: box.left, top: box.top };
          event.currentTarget.classList.add('dragging');
          event.currentTarget.setPointerCapture?.(event.pointerId);

          const move = (moveEvent) => {
            const origin = dragRef.current;
            if (!origin) return;
            const nextLeft = Math.min(
              Math.max(8, origin.left + moveEvent.clientX - origin.x),
              window.innerWidth - 160,
            );
            const nextTop = Math.min(
              Math.max(8, origin.top + moveEvent.clientY - origin.y),
              window.innerHeight - 80,
            );
            setPosition((current) => ({ ...current, left: nextLeft, top: nextTop }));
          };

          const up = () => {
            dragRef.current = null;
            event.currentTarget?.classList?.remove('dragging');
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
          };

          window.addEventListener('pointermove', move);
          window.addEventListener('pointerup', up);
        },
        [],
      );

      const Active = TAB_COMPONENTS[tab] || EditorTab;

      return h(
        'div',
        {
          id: PANEL_ID,
          className: PANEL_ID,
          role: 'dialog',
          'aria-label': strings.title,
          style: position
            ? {
                left: `${position.left}px`,
                top: `${position.top}px`,
                width: `${position.width}px`,
                height: `${position.height}px`,
              }
            : { right: '20px', bottom: '96px' },
        },
        h(
          'div',
          { className: 'cl-head', onPointerDown },
          h('span', { className: 'cl-grip', 'aria-hidden': 'true' }),
          h('span', { className: 'cl-title' }, strings.title),
          h(
            'button',
            { className: 'cl-icon', type: 'button', title: strings.close, onClick: onClose },
            '✕',
          ),
        ),
        h(
          'div',
          { className: 'cl-tabs', role: 'tablist' },
          TAB_ORDER.map((key) =>
            h(
              'button',
              {
                key,
                type: 'button',
                role: 'tab',
                className: 'cl-tab',
                'aria-selected': key === tab,
                onClick: () => setTab(key),
              },
              strings.tabs[key],
            ),
          ),
        ),
        h(
          'div',
          { className: 'cl-body', role: 'tabpanel' },
          h(Active, { key: tab, strings, rpc }),
        ),
      );
    }

    /* ---------------------------------------------------------------- *
     * Launcher
     * ---------------------------------------------------------------- */

    function Launcher(props) {
      const strings = props.strings;
      const open = props.open;
      return h(
        'button',
        {
          className: 'cl-fab',
          type: 'button',
          'aria-pressed': open,
          title: strings.launcher,
          onClick: props.onToggle,
        },
        h('span', { 'aria-hidden': 'true' }, '🧪'),
        h('span', null, strings.launcher),
      );
    }

    /* ---------------------------------------------------------------- *
     * Plugin
     * ---------------------------------------------------------------- */

    return {
      inject: ['slots', 'connection'],
      apply(ctx) {
        const disposeStyles = ensureStyles();
        ctx.effect(() => disposeStyles);

        const locale = ctx.get('locale');
        const strings = pickStrings(
          typeof locale?.current === 'function' ? locale.current() : locale?.current,
        );

        // The session whose composer hosts the launcher; every RPC carries it so
        // the Host stores and grades against the same session.
        const sessionRef = { current: undefined };

        // Shared panel visibility, one panel per session.
        const openState = { current: false };
        const listeners = new Set();
        const emit = () => listeners.forEach((listener) => listener());
        const setOpen = (next) => {
          openState.current = next;
          emit();
        };

        function useOpen() {
          const [, force] = React.useReducer((count) => count + 1, 0);
          React.useEffect(() => {
            listeners.add(force);
            return () => listeners.delete(force);
          }, []);
          return [openState.current, setOpen];
        }

        function PanelHost() {
          const [open] = useOpen();
          const rpc = useRpc(ctx, sessionRef);
          if (!open) return null;
          return h(Panel, { strings, rpc, onClose: () => setOpen(false) });
        }

        function LauncherHost(slotProps) {
          const [open] = useOpen();
          React.useEffect(() => {
            const id = slotProps?.sessionId;
            if (id) sessionRef.current = id;
          }, [slotProps?.sessionId]);
          return h(Launcher, { strings, open, onToggle: () => setOpen(!open) });
        }

        // The panel floats above the app; it must live outside the composer.
        ctx.slots.inject('shell.overlay', () =>
          ctx.slots.register(
            {
              name: 'shell.overlay',
              id: 'code-lab-panel-host',
              order: 90,
              label: strings.title,
            },
            () => h(PanelHost, {}),
          ),
        );

        ctx.slots.inject('conversation.input.left', () =>
          ctx.slots.register(
            {
              name: 'conversation.input.left',
              id: 'code-lab-launcher',
              order: 40,
              label: strings.launcher,
            },
            (slotProps) => h(LauncherHost, { sessionId: slotProps?.sessionId }),
            (sessionId) => ({ sessionId }),
          ),
        );
      },
    };
  },
});
