function compact(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function fileLabel(path: string): string {
  const fileName = path.split('/').pop() ?? path;
  return fileName.replace(/\.[^.]+$/, '');
}

function isSubsequence(text: string, query: string): boolean {
  let index = 0;

  for (const char of text) {
    if (char === query[index]) {
      index += 1;
    }
    if (index === query.length) {
      return true;
    }
  }

  return false;
}

function levenshtein(left: string, right: string): number {
  const rows = left.length + 1;
  const cols = right.length + 1;
  const grid = Array.from({ length: rows }, () => Array<number>(cols).fill(0));

  for (let row = 0; row < rows; row += 1) {
    grid[row][0] = row;
  }
  for (let col = 0; col < cols; col += 1) {
    grid[0][col] = col;
  }

  for (let row = 1; row < rows; row += 1) {
    for (let col = 1; col < cols; col += 1) {
      const cost = left[row - 1] === right[col - 1] ? 0 : 1;
      grid[row][col] = Math.min(
        grid[row - 1][col] + 1,
        grid[row][col - 1] + 1,
        grid[row - 1][col - 1] + cost,
      );
    }
  }

  return grid[left.length][right.length];
}

function scoreProblem(problem: string, needle: string, compactNeedle: string): number | null {
  const label = compact(fileLabel(problem));
  const path = compact(problem);

  if (label === compactNeedle) {
    return 0;
  }
  if (label.startsWith(compactNeedle)) {
    return 10 + label.length;
  }
  if (label.includes(compactNeedle)) {
    return 100 + label.indexOf(compactNeedle);
  }
  if (problem.toLowerCase().includes(needle) || path.includes(compactNeedle)) {
    return 200 + path.indexOf(compactNeedle);
  }
  if (compactNeedle.length >= 2 && isSubsequence(label, compactNeedle)) {
    return 300 + label.length - compactNeedle.length;
  }

  if (compactNeedle.length >= 3) {
    const maxDistance = compactNeedle.length <= 5 ? 2 : 3;
    const prefix = label.slice(0, Math.min(label.length, compactNeedle.length + maxDistance));
    const distance = Math.min(
      levenshtein(label, compactNeedle),
      levenshtein(prefix, compactNeedle),
    );

    if (distance <= maxDistance) {
      return 400 + distance * 10 + label.length;
    }
  }

  return null;
}

export function rankProblems(problems: string[], query: string): string[] {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return problems;
  }

  const compactNeedle = compact(needle);

  return problems
    .map((problem) => ({
      problem,
      score: scoreProblem(problem, needle, compactNeedle),
    }))
    .filter((item): item is { problem: string; score: number } => item.score !== null)
    .sort((left, right) => left.score - right.score || left.problem.localeCompare(right.problem))
    .map((item) => item.problem);
}
