// Problem: Feature toggle
// Show or hide UI based on a flag.
//
// Example:
//   newDashboard = true  → show the new panel
//   newDashboard = false → show the old panel

import { useState } from 'react';

export function FeatureToggle() {
  const [newDashboard, setNewDashboard] = useState(false);

  return (
    <section>
      <label>
        <input
          type="checkbox"
          checked={newDashboard}
          onChange={(event) => setNewDashboard(event.target.checked)}
        />
        Enable new dashboard
      </label>
      <p>{newDashboard ? 'New dashboard' : 'Old dashboard'}</p>
    </section>
  );
}
