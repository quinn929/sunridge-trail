const SAVE_KEY = 'sunridge_v5_save';

function getStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function loadSave(disabled = false) {
  if (disabled) return null;
  try {
    const storage = getStorage();
    if (!storage) return null;
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== 5) return null;
    return data;
  } catch {
    return null;
  }
}

export function writeSave(payload, disabled = false) {
  if (disabled) return false;
  try {
    const storage = getStorage();
    if (!storage) return false;
    storage.setItem(SAVE_KEY, JSON.stringify({ ...payload, version: 5, savedAt: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

export function clearSave() {
  try {
    const storage = getStorage();
    if (!storage) return;
    storage.removeItem(SAVE_KEY);
  } catch {}
}
