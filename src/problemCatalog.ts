import type { ComponentType } from 'react';

export type ProblemModule = Record<string, unknown>;

const modules = import.meta.glob<ProblemModule>([
  '../Problems/**/*.{ts,tsx,js,jsx}',
  '../System Design/**/*.{ts,tsx,js,jsx}',
]);

const sources = import.meta.glob<string>(
  ['../Problems/**/*.{ts,tsx,js,jsx}', '../System Design/**/*.{ts,tsx,js,jsx}'],
  {
    query: '?raw',
    import: 'default',
  },
);

export function listProblems(): string[] {
  return Object.keys(modules)
    .map((path) => path.replace(/^\.\.\//, ''))
    .sort((left, right) => left.localeCompare(right));
}

export function loadProblem(id: string): Promise<ProblemModule> {
  const loader = modules[`../${id}`];

  if (!loader) {
    return Promise.reject(new Error(`Unknown problem: ${id}`));
  }

  return loader();
}

export function loadProblemSource(id: string): Promise<string> {
  const loader = sources[`../${id}`];

  if (!loader) {
    return Promise.reject(new Error(`Unknown problem: ${id}`));
  }

  return loader();
}

export function getProblemComponent(mod: ProblemModule): ComponentType | null {
  if (typeof mod.default === 'function') {
    return mod.default as ComponentType;
  }

  for (const [name, value] of Object.entries(mod)) {
    if (/^[A-Z]/.test(name) && typeof value === 'function') {
      return value as ComponentType;
    }
  }

  return null;
}

export function getDefaultProblem(problems: string[]): string {
  const fromUrl = new URLSearchParams(window.location.search).get('problem');

  if (fromUrl && problems.includes(fromUrl)) {
    return fromUrl;
  }

  const counter = problems.find((problem) => problem.endsWith('/counter/Counter.tsx'));
  return counter ?? problems[0] ?? '';
}
