/**
 * Photos a diner made with the Share feature, kept on this phone (IndexedDB, so full-size photos fit).
 * Every photo is private until the diner switches it to public. Nothing leaves the phone yet.
 * When Menuz accounts live on a server, this same shape syncs up.
 */
export interface DinerPhoto {
  id: string;
  ownerId: string; // diner id, or "guest" before sign-in
  restaurantId: string;
  restaurantName: string;
  createdAt: number;
  isPublic: boolean;
  blob: Blob;
}

const DB = 'menuz_photos_v1';
const STORE = 'photos';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const st = req.result.createObjectStore(STORE, { keyPath: 'id' });
      st.createIndex('ownerId', 'ownerId');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const done = <T,>(r: IDBRequest<T>) => new Promise<T>((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export async function addPhoto(p: Omit<DinerPhoto, 'id' | 'createdAt' | 'isPublic'>): Promise<DinerPhoto | null> {
  try {
    const db = await open();
    const photo: DinerPhoto = { ...p, id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, createdAt: Date.now(), isPublic: false };
    await done(db.transaction(STORE, 'readwrite').objectStore(STORE).put(photo));
    return photo;
  } catch { return null; }
}

export async function listPhotos(ownerId: string, publicOnly = false): Promise<DinerPhoto[]> {
  try {
    const db = await open();
    const all = await done(db.transaction(STORE).objectStore(STORE).index('ownerId').getAll(ownerId));
    return (all as DinerPhoto[]).filter((p) => !publicOnly || p.isPublic).sort((a, b) => b.createdAt - a.createdAt);
  } catch { return []; }
}

export async function setPhotoPublic(id: string, isPublic: boolean): Promise<void> {
  try {
    const db = await open();
    const st = db.transaction(STORE, 'readwrite').objectStore(STORE);
    const p = (await done(st.get(id))) as DinerPhoto | undefined;
    if (p) await done(st.put({ ...p, isPublic }));
  } catch { /* ignore */ }
}

export async function deletePhoto(id: string): Promise<void> {
  try { const db = await open(); await done(db.transaction(STORE, 'readwrite').objectStore(STORE).delete(id)); } catch { /* ignore */ }
}

/** Photos taken before signing in move to the account the first time the diner signs in. */
export async function adoptGuestPhotos(ownerId: string): Promise<void> {
  const guest = await listPhotos('guest');
  try {
    const db = await open();
    const st = db.transaction(STORE, 'readwrite').objectStore(STORE);
    for (const p of guest) await done(st.put({ ...p, ownerId }));
  } catch { /* ignore */ }
}
