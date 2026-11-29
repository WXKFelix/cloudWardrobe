import * as FileSystem from 'expo-file-system';
import { Platform } from 'react-native';
import type { StateStorage } from 'zustand/middleware';

function browserStorage<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open('cloud-wardrobe', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('state');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('state', mode);
      const request = run(transaction.objectStore('state'));
      transaction.oncomplete = () => { db.close(); resolve(request.result); };
      transaction.onabort = () => { db.close(); reject(transaction.error); };
      transaction.onerror = () => { db.close(); reject(transaction.error); };
    };
  });
}

let pending = Promise.resolve();

export const deviceStorage: StateStorage = {
  async getItem(key) {
    if (Platform.OS === 'web') {
      if (typeof indexedDB === 'undefined') return null;
      return (await browserStorage('readonly', (store) => store.get(key))) ?? null;
    }
    const path = `${FileSystem.documentDirectory}${key}.json`;
    return (await FileSystem.getInfoAsync(path)).exists
      ? FileSystem.readAsStringAsync(path)
      : null;
  },
  async setItem(key, value) {
    if (Platform.OS === 'web' && typeof indexedDB === 'undefined') return;
    const write = pending.then(async () => {
      if (Platform.OS === 'web') {
        await browserStorage('readwrite', (store) => store.put(value, key));
        return;
      }
      const path = `${FileSystem.documentDirectory}${key}.json`;
      const temp = `${path}.tmp`;
      await FileSystem.writeAsStringAsync(temp, value);
      await FileSystem.moveAsync({ from: temp, to: path });
    });
    pending = write.catch(() => console.warn('无法保存本机衣橱数据'));
    await pending;
  },
  async removeItem(key) {
    await pending;
    if (Platform.OS === 'web') {
      if (typeof indexedDB !== 'undefined') await browserStorage('readwrite', (store) => store.delete(key));
    } else {
      await FileSystem.deleteAsync(`${FileSystem.documentDirectory}${key}.json`, { idempotent: true });
    }
  },
};
