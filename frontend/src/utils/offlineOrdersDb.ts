import { CreateSalesOrderDTO } from '../types/salesOrder';

const DB_NAME = 'OrderToAuditOfflineDB';
const DB_VERSION = 1;
const STORE_PENDING_ORDERS = 'pending_orders';
const STORE_CACHE = 'offline_cache';

export interface OfflineQueuedOrder {
  clientRequestId: string;
  payload: CreateSalesOrderDTO;
  customerName: string;
  itemCount: number;
  estimatedTotal: number;
  createdAt: string;
  syncError?: string;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_PENDING_ORDERS)) {
        db.createObjectStore(STORE_PENDING_ORDERS, { keyPath: 'clientRequestId' });
      }
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        db.createObjectStore(STORE_CACHE, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export const offlineOrdersDb = {
  async savePendingOrder(order: OfflineQueuedOrder): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PENDING_ORDERS, 'readwrite');
      tx.objectStore(STORE_PENDING_ORDERS).put(order);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async getPendingOrders(): Promise<OfflineQueuedOrder[]> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PENDING_ORDERS, 'readonly');
      const req = tx.objectStore(STORE_PENDING_ORDERS).getAll();
      req.onsuccess = () => {
        const list = (req.result || []) as OfflineQueuedOrder[];
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  },

  async removePendingOrder(clientRequestId: string): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PENDING_ORDERS, 'readwrite');
      tx.objectStore(STORE_PENDING_ORDERS).delete(clientRequestId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async setCache(key: string, value: any): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CACHE, 'readwrite');
      tx.objectStore(STORE_CACHE).put({ key, value, updatedAt: new Date().toISOString() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async getCache<T = any>(key: string): Promise<T | null> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CACHE, 'readonly');
      const req = tx.objectStore(STORE_CACHE).get(key);
      req.onsuccess = () => resolve(req.result ? req.result.value : null);
      req.onerror = () => reject(req.error);
    });
  },
};
