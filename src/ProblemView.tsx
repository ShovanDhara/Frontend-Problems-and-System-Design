import { useEffect, useState, type ComponentType } from 'react';

import { getProblemComponent, loadProblem } from './problemCatalog';

type ScriptResult = {
  logs: string[];
  error: string | null;
};

const scriptResults = new Map<string, ScriptResult>();

function formatValue(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }

  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

async function loadAndRun(problemId: string): Promise<{
  Component: ComponentType | null;
  script: ScriptResult | null;
}> {
  const cached = scriptResults.get(problemId);

  if (cached) {
    return { Component: null, script: cached };
  }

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
      logs.push(args.map(formatValue).join(' '));
      original[method](...args);
    };

  console.log = capture('log');
  console.info = capture('info');
  console.warn = capture('warn');
  console.error = capture('error');

  try {
    const mod = await loadProblem(problemId);
    const Component = /\.[jt]sx$/.test(problemId) ? getProblemComponent(mod) : null;

    if (Component) {
      return { Component, script: null };
    }

    const script = { logs, error: null };
    scriptResults.set(problemId, script);
    return { Component: null, script };
  } catch (error) {
    const script = {
      logs,
      error: error instanceof Error ? error.message : String(error),
    };
    scriptResults.set(problemId, script);
    return { Component: null, script };
  } finally {
    console.log = original.log;
    console.info = original.info;
    console.warn = original.warn;
    console.error = original.error;
  }
}

export function ProblemView({ problemId }: { problemId: string }) {
  const [Component, setComponent] = useState<ComponentType | null>(null);
  const [script, setScript] = useState<ScriptResult | null>(null);
  const [status, setStatus] = useState('Loading…');

  useEffect(() => {
    let active = true;

    void loadAndRun(problemId).then((result) => {
      if (!active) {
        return;
      }

      setComponent(() => result.Component);
      setScript(result.script);
      setStatus('');
    });

    return () => {
      active = false;
    };
  }, [problemId]);

  if (status) {
    return <p>{status}</p>;
  }

  if (Component) {
    return <Component />;
  }

  return (
    <section className="script-output">
      <div className="script-toolbar">
        <p>Script output</p>
        <button type="button" onClick={() => window.location.reload()}>
          Run again
        </button>
      </div>
      {script?.logs.length ? <pre>{script.logs.join('\n')}</pre> : <p>No console output.</p>}
      {script?.error ? <pre className="script-error">{script.error}</pre> : null}
    </section>
  );
}
