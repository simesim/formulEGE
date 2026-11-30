/* Хранение отметок ученика. Работает локально, без аккаунтов и отправки данных. */
(function () {
  'use strict';
  const KEY = 'mathege:v1:learned:' + location.pathname.replace(/[^a-z\d/_.-]/gi, '_');
  let fallback = new Set();
  let memoryOnly = false;
  function read() {
    if (memoryOnly) return new Set(fallback);
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (!Array.isArray(parsed)) return new Set();
      return new Set(parsed.filter(v => typeof v === 'string' && /^\d\d-\d\d$/.test(v)));
    } catch (_) { return new Set(fallback); }
  }
  function write(values) {
    fallback = new Set(values);
    try { localStorage.setItem(KEY, JSON.stringify([...values])); return true; }
    catch (_) { memoryOnly = true; return false; }
  }
  window.MathStore = {
    read,
    has(id) { return read().has(id); },
    set(id, value) { const ids = read(); value ? ids.add(id) : ids.delete(id); return write(ids); },
    reset() { fallback = new Set(); try { localStorage.removeItem(KEY); return true; } catch (_) { return false; } }
  };
})();
