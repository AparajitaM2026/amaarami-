/**
 * Unsaved-changes registry: a screen that holds unsubmitted edits registers a
 * check, and the shell asks before navigating away. One guard at a time.
 */

let guard = null;

export function setUnsavedGuard(check) {
  guard = typeof check === "function" ? check : null;
}

export function clearUnsavedGuard(check) {
  if (guard === check) guard = null;
}

export function hasUnsavedChanges() {
  return Boolean(guard && guard());
}

export default hasUnsavedChanges;