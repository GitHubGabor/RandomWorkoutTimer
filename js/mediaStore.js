/*
 * mediaStore.js
 * Stores audio files, voice recordings and videos in IndexedDB (LocalStorage is
 * too small for them). Files stay on this device only. Falls back to memory if IndexedDB
 * is blocked (then files are lost on refresh, but nothing crashes).
 */
(function (RWT) {
  'use strict';

  const DB_NAME = 'randomWorkoutTimer.media';
  const STORE = 'files';
  const MAX_MB = 60;        // audio
  const MAX_VIDEO_MB = 500; // video (the browser may allow less on a full phone)
  let dbPromise = null;
  const memory = new Map();
  const urls = new Map(); // id → object URL (re-used, revoked on delete)

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve) {
      try {
        const req = window.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () { req.result.createObjectStore(STORE, { keyPath: 'id' }); };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
      } catch (e) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  function tx(mode, fn) {
    return open().then(function (db) {
      if (!db) return fn(null);
      return new Promise(function (resolve, reject) {
        const t = db.transaction(STORE, mode);
        const store = t.objectStore(STORE);
        const result = fn(store);
        t.oncomplete = function () { resolve(result && result.result !== undefined ? result.result : result); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error); };
      });
    });
  }

  /** Save a Blob/File. Resolves with its new id. maxMb defaults to the audio limit. */
  function put(blob, name, maxMb) {
    if (blob.size > (maxMb || MAX_MB) * 1024 * 1024) return Promise.reject(new Error('too-big'));
    const rec = { id: RWT.storage.uid('au'), blob: blob, name: name || 'audio', type: blob.type || '', size: blob.size, createdAt: new Date().toISOString() };
    return tx('readwrite', function (store) {
      if (!store) { memory.set(rec.id, rec); return null; }
      store.put(rec);
      return null;
    }).then(function () { return rec.id; });
  }

  function get(id) {
    if (!id) return Promise.resolve(null);
    if (memory.has(id)) return Promise.resolve(memory.get(id));
    return tx('readonly', function (store) { return store ? store.get(id) : null; }).catch(function () { return null; });
  }

  /** Resolves with an object URL for the file (or null if it is missing). */
  function url(id) {
    if (urls.has(id)) return Promise.resolve(urls.get(id));
    return get(id).then(function (rec) {
      if (!rec || !rec.blob) return null;
      const u = URL.createObjectURL(rec.blob);
      urls.set(id, u);
      return u;
    });
  }

  function remove(id) {
    if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
    memory.delete(id);
    return tx('readwrite', function (store) { if (store) store.delete(id); return null; }).catch(function () {});
  }

  /** Delete every stored file whose id is not in keepIds. */
  function gc(keepIds) {
    const keep = new Set(keepIds);
    return tx('readonly', function (store) { return store ? store.getAllKeys() : null; })
      .then(function (keys) {
        const all = (keys || []).concat(Array.from(memory.keys()));
        return Promise.all(all.filter(function (k) { return !keep.has(k); }).map(remove));
      })
      .catch(function () {});
  }

  function clear() {
    urls.forEach(function (u) { URL.revokeObjectURL(u); });
    urls.clear();
    memory.clear();
    return tx('readwrite', function (store) { if (store) store.clear(); return null; }).catch(function () {});
  }

  RWT.mediaStore = { MAX_MB: MAX_MB, MAX_VIDEO_MB: MAX_VIDEO_MB, put: put, get: get, url: url, remove: remove, gc: gc, clear: clear };
})((window.RWT = window.RWT || {}));
