import { useMemo, useState, type FormEvent, type KeyboardEvent } from 'react';

import { ProblemView } from './ProblemView';
import { getDefaultProblem, listProblems } from './problemCatalog';
import { rankProblems } from './problemSearch';

const SUGGESTION_LIMIT = 8;

export function App() {
  const problems = useMemo(() => listProblems(), []);
  const [problemId, setProblemId] = useState(() => getDefaultProblem(problems));
  const [query, setQuery] = useState('');
  const [pickedId, setPickedId] = useState(problemId);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const matches = useMemo(() => rankProblems(problems, query), [problems, query]);
  const suggestions = matches.slice(0, SUGGESTION_LIMIT);

  const searching = query.trim().length > 0;
  const selectValue = searching
    ? matches.includes(pickedId)
      ? pickedId
      : (matches[0] ?? '')
    : problemId;

  function selectProblem(nextProblem: string) {
    if (!nextProblem) {
      return;
    }

    const url = new URL(window.location.href);
    url.searchParams.set('problem', nextProblem);
    window.history.replaceState({}, '', url);
    setProblemId(nextProblem);
    setPickedId(nextProblem);
    setSuggestionsOpen(false);
  }

  function highlightSuggestion(index: number) {
    const nextProblem = suggestions[index];
    setActiveIndex(index);
    if (nextProblem) {
      setPickedId(nextProblem);
    }
  }

  function runSearchSelection() {
    const nextProblem = suggestions[activeIndex] ?? selectValue;
    if (nextProblem) {
      selectProblem(nextProblem);
    }
  }

  function onSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runSearchSelection();
  }

  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSuggestionsOpen(true);
      highlightSuggestion(Math.min(activeIndex + 1, Math.max(suggestions.length - 1, 0)));
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSuggestionsOpen(true);
      highlightSuggestion(Math.max(activeIndex - 1, 0));
      return;
    }

    if (event.key === 'Escape') {
      setSuggestionsOpen(false);
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      runSearchSelection();
    }
  }

  function onQueryChange(nextQuery: string) {
    setQuery(nextQuery);
    setActiveIndex(0);

    const nextMatches = rankProblems(problems, nextQuery);
    setSuggestionsOpen(nextQuery.trim().length > 0);

    if (!nextQuery.trim()) {
      setPickedId(problemId);
      return;
    }

    if (nextMatches.length === 0) {
      return;
    }

    setPickedId(nextMatches.includes(pickedId) ? pickedId : nextMatches[0]);
  }

  function onSelectChange(nextProblem: string) {
    setPickedId(nextProblem);
    const nextIndex = suggestions.indexOf(nextProblem);
    if (nextIndex >= 0) {
      setActiveIndex(nextIndex);
    }
    if (!searching) {
      selectProblem(nextProblem);
    }
  }

  return (
    <main className="app">
      {import.meta.env.BASE_URL !== '/' ? (
        <p className="site-link">
          <a href="/">← Portfolio</a>
        </p>
      ) : null}
      <h1>Problems</h1>
      <form className="problem-picker" onSubmit={onSearchSubmit}>
        <label>
          Search
          <div className="search-field">
            <input
              type="search"
              value={query}
              placeholder="debounce, lru, react…"
              autoComplete="off"
              role="combobox"
              aria-expanded={suggestionsOpen && searching}
              aria-controls="problem-suggestions"
              aria-autocomplete="list"
              onChange={(event) => onQueryChange(event.target.value)}
              onFocus={() => {
                if (searching) {
                  setSuggestionsOpen(true);
                }
              }}
              onBlur={() => {
                window.setTimeout(() => setSuggestionsOpen(false), 120);
              }}
              onKeyDown={onSearchKeyDown}
            />
            {suggestionsOpen && searching ? (
              <ul id="problem-suggestions" className="suggestion-list" role="listbox">
                {suggestions.length === 0 ? (
                  <li className="suggestion-empty">No close matches</li>
                ) : (
                  suggestions.map((problem, index) => (
                    <li key={problem} role="option" aria-selected={index === activeIndex}>
                      <button
                        type="button"
                        className={index === activeIndex ? 'is-active' : undefined}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => highlightSuggestion(index)}
                        onClick={() => selectProblem(problem)}
                      >
                        {problem}
                      </button>
                    </li>
                  ))
                )}
              </ul>
            ) : null}
          </div>
        </label>
        <label>
          Problem
          <select
            value={selectValue}
            onChange={(event) => onSelectChange(event.target.value)}
            disabled={matches.length === 0}
          >
            {matches.length === 0 ? <option value="">No matching problems</option> : null}
            {matches.map((problem) => (
              <option key={problem} value={problem}>
                {problem}
              </option>
            ))}
          </select>
        </label>
        <p className="problem-count">
          {matches.length} of {problems.length} problems
          {searching ? ' · Press Enter to run the selected problem' : ''}
        </p>
      </form>
      <p>
        Switch problems here, then open DevTools → Sources and set breakpoints in the selected file.
      </p>
      {problemId ? (
        <ProblemView key={problemId} problemId={problemId} />
      ) : (
        <p>Add a file under Problems/.</p>
      )}
    </main>
  );
}
