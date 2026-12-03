// Every third click on a title also opens a sponsored page in a new tab. The
// count is kept in localStorage so the cadence holds across reloads instead of
// restarting at zero every visit.
const KEY = "math_class_ad_click_count";
const EVERY = 3;

let count = null;

function readCount() {
  if (count !== null) return count;
  try {
    const stored = Number.parseInt(window.localStorage.getItem(KEY) || "0", 10);
    count = Number.isFinite(stored) && stored >= 0 ? stored : 0;
  } catch {
    count = 0;
  }
  return count;
}

function saveCount(value) {
  count = value;
  try {
    window.localStorage.setItem(KEY, String(value));
  } catch {
    // Private mode: the in-memory count still runs for this page.
  }
}

// True on every third call, then the cadence starts again.
export function shouldOpenAdTab() {
  const next = readCount() + 1;
  if (next < EVERY) {
    saveCount(next);
    return false;
  }
  saveCount(0);
  return true;
}

// Must run inside the click handler: a tab opened any later is popup-blocked.
export function openAdTab() {
  try {
    const tab = window.open("/ad.html", "_blank");
    if (tab) tab.opener = null;
  } catch {
    // The browser refused the tab; the ad gate still shows its sponsored slot.
  }
}
