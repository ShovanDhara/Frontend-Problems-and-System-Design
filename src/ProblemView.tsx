import { useEffect, useState, type ComponentType } from 'react';

import { getProblemComponent, loadProblem, loadProblemSource } from './problemCatalog';

type ScriptResult = {
  logs: string[];
  error: string | null;
};

type LoadResult = {
  Component: ComponentType | null;
  script: ScriptResult | null;
};

type LogSection = {
  title: string;
  body: string;
};

const loadedProblems = new Map<string, LoadResult>();
const runningProblems = new Map<string, Promise<LoadResult>>();

function formatLogArg(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }

  return formatNested(value);
}

function formatNested(value: unknown, seen = new WeakSet<object>()): string {
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }

  if (typeof value === 'undefined') {
    return 'undefined';
  }

  if (typeof value === 'bigint') {
    return `${value}n`;
  }

  if (typeof value === 'symbol' || typeof value === 'function') {
    return String(value);
  }

  if (value === null) {
    return 'null';
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  if (typeof value !== 'object') {
    return '[Unserializable value]';
  }

  if (seen.has(value)) {
    return '[Circular]';
  }
  seen.add(value);

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return '[]';
    }

    const items = value.map((item) => `  ${indent(formatNested(item, seen))}`);
    return `[\n${items.join(',\n')}\n]`;
  }

  const entries = Object.entries(value);
  if (entries.length === 0) {
    return '{}';
  }

  const lines = entries.map(
    ([key, nested]) => `  ${JSON.stringify(key)}: ${indent(formatNested(nested, seen))}`,
  );
  return `{\n${lines.join(',\n')}\n}`;
}

function indent(text: string): string {
  return text.replace(/\n/g, '\n  ');
}

function groupLogs(logs: string[]): LogSection[] {
  const hasLabeledIo = logs.includes('Input') || logs.includes('Output');

  if (!hasLabeledIo) {
    return logs.length ? [{ title: 'Output', body: logs.join('\n') }] : [];
  }

  const sections: LogSection[] = [];
  let index = 0;

  while (index < logs.length) {
    const line = logs[index];

    if (line === 'Input' || line === 'Output') {
      const title = line;
      const body: string[] = [];
      index += 1;

      while (index < logs.length && logs[index] !== 'Input' && logs[index] !== 'Output') {
        body.push(logs[index]);
        index += 1;
      }

      sections.push({ title, body: body.join('\n') });
      continue;
    }

    const body: string[] = [];
    while (index < logs.length && logs[index] !== 'Input' && logs[index] !== 'Output') {
      body.push(logs[index]);
      index += 1;
    }

    sections.push({ title: 'Output', body: body.join('\n') });
  }

  return sections;
}

async function runProblem(problemId: string): Promise<LoadResult> {
  const logs: string[] = [];
  const original = {
    log: console.log,
    info: console.info,
    warn: console.warn,
    error: console.error,
  };

  const capture =
    (method: keyof typeof original) =>
    (...args: unknown[]) => {
      logs.push(args.map(formatLogArg).join(' '));
      original[method](...args);
    };

  console.log = capture('log');
  console.info = capture('info');
  console.warn = capture('warn');
  console.error = capture('error');

  try {
    const mod = await loadProblem(problemId);
    await Promise.resolve();
    const Component = /\.[jt]sx$/.test(problemId) ? getProblemComponent(mod) : null;

    if (Component) {
      return { Component, script: null };
    }

    return { Component: null, script: { logs, error: null } };
  } catch (error) {
    return {
      Component: null,
      script: {
        logs,
        error: error instanceof Error ? error.message : String(error),
      },
    };
  } finally {
    console.log = original.log;
    console.info = original.info;
    console.warn = original.warn;
    console.error = original.error;
  }
}

async function loadAndRun(problemId: string): Promise<LoadResult> {
  const cached = loadedProblems.get(problemId);
  if (cached) {
    return cached;
  }

  const pending = runningProblems.get(problemId);
  if (pending) {
    return pending;
  }

  const run = runProblem(problemId).then((result) => {
    loadedProblems.set(problemId, result);
    runningProblems.delete(problemId);
    return result;
  });

  runningProblems.set(problemId, run);
  return run;
}

export function ProblemView({ problemId }: { problemId: string }) {
  const [Component, setComponent] = useState<ComponentType | null>(null);
  const [script, setScript] = useState<ScriptResult | null>(null);
  const [source, setSource] = useState('');
  const [status, setStatus] = useState('Loading…');

  useEffect(() => {
    let active = true;

    void Promise.all([loadProblemSource(problemId), loadAndRun(problemId)]).then(
      ([nextSource, result]) => {
        if (!active) {
          return;
        }

        setSource(nextSource);
        setComponent(() => result.Component);
        setScript(result.script);
        setStatus('');
      },
    );

    return () => {
      active = false;
    };
  }, [problemId]);

  if (status) {
    return <p>{status}</p>;
  }

  const sections = groupLogs(script?.logs ?? []);

  return (
    <section className="script-output">
      <section className="io-block snippet">
        <h2>Snippet</h2>
        <pre>
          <code>{source}</code>
        </pre>
      </section>

      {Component ? (
        <section className="io-block">
          <h2>Output</h2>
          <Component />
        </section>
      ) : (
        <>
          <div className="script-toolbar">
            <p>Demo</p>
            <button type="button" onClick={() => window.location.reload()}>
              Run again
            </button>
          </div>
          {sections.length ? (
            sections.map((section, index) => (
              <section key={`${section.title}-${index}`} className="io-block">
                <h2>{section.title}</h2>
                {section.body ? <pre>{section.body}</pre> : <p>No output.</p>}
              </section>
            ))
          ) : (
            <p>No console output.</p>
          )}
          {script?.error ? <pre className="script-error">{script.error}</pre> : null}
        </>
      )}
    </section>
  );
}
