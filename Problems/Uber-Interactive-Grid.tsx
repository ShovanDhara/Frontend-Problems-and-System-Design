import { useEffect, useState } from 'react';

const GRID_SIZE = 3;
const TOTAL_CELLS = GRID_SIZE * GRID_SIZE;
const DEACTIVATION_DELAY = 500;

export default function App() {
  // Tracks currently activated cells.
  const [activeCells, setActiveCells] = useState<number[]>([]);

  // Stores cells in the order they were activated.
  const [activationOrder, setActivationOrder] = useState<number[]>([]);

  // Indicates whether reverse deactivation has started.
  const [isDeactivating, setIsDeactivating] = useState(false);

  // Handle cell click.
  const handleCellClick = (index: number) => {
    // Ignore clicks during deactivation.
    if (isDeactivating) return;

    // Prevent activating the same cell twice.
    if (activeCells.includes(index)) return;

    // Add the clicked cell to active state.
    const updatedCells = [...activeCells, index];

    // Maintain activation order.
    setActiveCells(updatedCells);
    setActivationOrder(updatedCells);

    // Start deactivation when all cells are activated.
    if (updatedCells.length === TOTAL_CELLS) {
      setIsDeactivating(true);
    }
  };

  // Reverse deactivation effect.
  useEffect(() => {
    // Nothing to do if deactivation hasn't started.
    if (!isDeactivating || activationOrder.length === 0) return;

    // Take the last activated cell.
    const lastCell = activationOrder[activationOrder.length - 1];

    // Wait before deactivating the cell.
    const timer = setTimeout(() => {
      // Remove the last activated cell.
      setActiveCells((prev) => prev.filter((cell) => cell !== lastCell));

      // Remove it from activation history.
      setActivationOrder((prev) => prev.slice(0, -1));

      if (activationOrder.length === 1) {
        setIsDeactivating(false);
      }
    }, DEACTIVATION_DELAY);

    // Cleanup prevents stale timers when the effect reruns
    // or the component unmounts.
    return () => clearTimeout(timer);
  }, [isDeactivating, activationOrder]);

  return (
    <div className="grid-container">
      <div className="grid">
        {Array.from({ length: TOTAL_CELLS }, (_, index) => (
          <button
            key={index}
            className={activeCells.includes(index) ? 'cell active' : 'cell'}
            disabled={isDeactivating}
            onClick={() => handleCellClick(index)}
          >
            {index + 1}
          </button>
        ))}
      </div>

      <button
        onClick={() => {
          setActiveCells([]);
          setActivationOrder([]);
          setIsDeactivating(false);
        }}
      >
        Reset
      </button>
    </div>
  );
}
