let connection: Promise<IDBDatabase> | undefined;
function database() {
  if (!connection)
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("frame-media", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("thumbnails");
      open.onerror = () => reject(open.error);
      open.onblocked = () => reject(new Error("Image database blocked"));
      open.onsuccess = () => resolve(open.result);
    });
  return connection;
}
export async function readImage(id: string) {
  const db = await database();
  return new Promise<string | undefined>((resolve, reject) => {
    const req = db.transaction("thumbnails").objectStore("thumbnails").get(id);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
}
export async function writeImages(changes: Map<string, string | undefined>) {
  if (!changes.size) return;
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("thumbnails", "readwrite");
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    const store = tx.objectStore("thumbnails");
    for (const [id, data] of changes)
      if (data) store.put(data, id);
      else store.delete(id);
  });
}
