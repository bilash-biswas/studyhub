/**
 * Lightweight, zero-dependency client-side IndexedDB caching layer for Medhavi.
 * Caches questions, subjects, and batch catalogs to eliminate repeated Firestore reads
 * and provide instant <20ms page transitions.
 */

const DB_NAME = "medhavi_client_cache";
const STORE_NAME = "cache_entries";
const DB_VERSION = 1;

interface CacheRecord<T> {
  key: string;
  data: T;
  timestamp: number;
  ttlMs: number;
}

const memoryStore = new Map<string, CacheRecord<unknown>>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }

  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "key" });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        console.warn("IndexedDB open error, falling back to memory cache.");
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

/**
 * Retrieves an item from client cache. Returns null if expired or missing.
 */
export async function getCacheItem<T>(key: string): Promise<T | null> {
  const now = Date.now();

  try {
    const db = await openDb();
    if (db) {
      const idbResult = await new Promise<T | null>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, "readonly");
          const store = tx.objectStore(STORE_NAME);
          const req = store.get(key);

          req.onsuccess = () => {
            const rec: CacheRecord<T> | undefined = req.result;
            if (rec && now - rec.timestamp < rec.ttlMs) {
              resolve(rec.data);
            } else {
              resolve(null);
            }
          };

          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });

      if (idbResult !== null) {
        return idbResult;
      }
    }
  } catch (err) {
    console.warn("Error reading from IndexedDB:", err);
  }

  const mem = memoryStore.get(key);
  if (mem && now - mem.timestamp < mem.ttlMs) {
    return mem.data as T;
  }
  return null;
}

/**
 * Stores an item into client cache with an optional Time-To-Live (default 3 days).
 */
export async function setCacheItem<T>(
  key: string,
  data: T,
  ttlMs: number = 3 * 24 * 60 * 60 * 1000
): Promise<void> {
  const record: CacheRecord<T> = {
    key,
    data,
    timestamp: Date.now(),
    ttlMs,
  };

  memoryStore.set(key, record);

  try {
    const db = await openDb();
    if (db) {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(record);
    }
  } catch (err) {
    console.warn("Error writing to IndexedDB:", err);
  }
}

/**
 * Deletes a single key from both memory and IndexedDB caches.
 */
export async function deleteCacheItem(key: string): Promise<void> {
  memoryStore.delete(key);
  try {
    const db = await openDb();
    if (db) {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.delete(key);
    }
  } catch (err) {
    console.warn("Error deleting item from IndexedDB:", err);
  }
}

/**
 * Deletes all cached keys starting with a given prefix (e.g. "sub_counts_").
 */
export async function invalidateCachePrefix(prefix: string): Promise<void> {
  for (const key of Array.from(memoryStore.keys())) {
    if (key.startsWith(prefix)) {
      memoryStore.delete(key);
    }
  }

  try {
    const db = await openDb();
    if (db) {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const req = store.openCursor();
        req.onsuccess = () => {
          const cursor = req.result;
          if (cursor) {
            if (typeof cursor.key === "string" && cursor.key.startsWith(prefix)) {
              cursor.delete();
            }
            cursor.continue();
          } else {
            resolve();
          }
        };
        req.onerror = () => resolve();
      });
    }
  } catch (err) {
    console.warn("Error invalidating prefix in IndexedDB:", err);
  }
}

/**
 * Clears all client caches.
 */
export async function clearClientCache(): Promise<void> {
  memoryStore.clear();
  try {
    const db = await openDb();
    if (db) {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.clear();
    }
  } catch (err) {
    console.warn("Error clearing IndexedDB:", err);
  }
}
