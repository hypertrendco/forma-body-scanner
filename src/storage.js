const open = new Promise((resolve, reject) => {
  const request = indexedDB.open('forma-body-journal', 1)
  request.onupgradeneeded = () => request.result.createObjectStore('scans', { keyPath: 'id' })
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})

async function transact(mode, action) {
  const db = await open
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('scans', mode)
    const request = action(transaction.objectStore('scans'))
    transaction.oncomplete = () => resolve(request.result)
    transaction.onabort = () => reject(transaction.error)
  })
}

export const readScans = () => transact('readonly', store => store.getAll())
export const saveScan = scan => transact('readwrite', store => store.put(scan))
export const deleteScan = id => transact('readwrite', store => store.delete(id))
