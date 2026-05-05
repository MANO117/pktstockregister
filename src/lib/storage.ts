import { Scheme, Overseer, Panchayat, Beneficiary, StockTransaction, MaterialType, SystemUser, Material } from '../types';
import { isSameDay, parseISO, startOfDay, subDays } from 'date-fns';

const KEYS = {
  SCHEMES: 'stock_schemes',
  OVERSEERS: 'stock_overseers',
  PANCHAYATS: 'stock_panchayats',
  BENEFICIARIES: 'stock_beneficiaries',
  TRANSACTIONS: 'stock_transactions',
  USERS: 'stock_users',
  MATERIALS: 'stock_materials',
} as const;

type CollectionKey = typeof KEYS[keyof typeof KEYS];

const pendingPushes = new Map<CollectionKey, ReturnType<typeof setTimeout>>();

const pushToServer = (key: CollectionKey, value: unknown) => {
  const existing = pendingPushes.get(key);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(() => {
    pendingPushes.delete(key);
    fetch(`/api/collections/${key}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    }).catch((err) => {
      console.warn(`Failed to sync ${key} to database`, err);
    });
  }, 200);
  pendingPushes.set(key, timer);
};

const writeLocal = <T>(key: CollectionKey, value: T): void => {
  localStorage.setItem(key, JSON.stringify(value));
  pushToServer(key, value);
};

const readLocal = <T>(key: CollectionKey): T => JSON.parse(localStorage.getItem(key) || '[]');

export const Storage = {
  hydrate: async (): Promise<void> => {
    try {
      const res = await fetch('/api/collections');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const remote = (await res.json()) as Record<string, unknown>;
      for (const key of Object.values(KEYS)) {
        if (Array.isArray(remote[key])) {
          localStorage.setItem(key, JSON.stringify(remote[key]));
        }
      }
    } catch (err) {
      console.warn('Database hydrate failed; using local cache', err);
    }
  },

  getMaterials: (): Material[] => readLocal(KEYS.MATERIALS),
  setMaterials: (data: Material[]) => writeLocal(KEYS.MATERIALS, data),

  getSchemes: (): Scheme[] => readLocal(KEYS.SCHEMES),
  setSchemes: (data: Scheme[]) => writeLocal(KEYS.SCHEMES, data),

  getOverseers: (): Overseer[] => readLocal(KEYS.OVERSEERS),
  setOverseers: (data: Overseer[]) => writeLocal(KEYS.OVERSEERS, data),

  getPanchayats: (): Panchayat[] => readLocal(KEYS.PANCHAYATS),
  setPanchayats: (data: Panchayat[]) => writeLocal(KEYS.PANCHAYATS, data),

  getBeneficiaries: (): Beneficiary[] => readLocal(KEYS.BENEFICIARIES),
  setBeneficiaries: (data: Beneficiary[]) => writeLocal(KEYS.BENEFICIARIES, data),

  getTransactions: (): StockTransaction[] => readLocal(KEYS.TRANSACTIONS),
  setTransactions: (data: StockTransaction[]) => writeLocal(KEYS.TRANSACTIONS, data),

  calculateDailyBalance: (material: MaterialType, targetDate: string) => {
    const transactions = Storage.getTransactions().filter(t => t.material === material);

    const getBalanceAtEndOf = (dateIso: string) => {
      const dayEnd = parseISO(dateIso);
      return transactions
        .filter(t => parseISO(t.date) <= dayEnd)
        .reduce((acc, t) => acc + (t.type === 'RECEIPT' ? t.quantity : -t.quantity), 0);
    };

    const targetStart = startOfDay(parseISO(targetDate));
    const yesterday = subDays(targetStart, 1);

    const openingBalance = getBalanceAtEndOf(yesterday.toISOString());
    const dayTransactions = transactions.filter(t => isSameDay(parseISO(t.date), targetStart));

    const receipts = dayTransactions.filter(t => t.type === 'RECEIPT').reduce((acc, t) => acc + t.quantity, 0);
    const issues = dayTransactions.filter(t => t.type === 'ISSUE').reduce((acc, t) => acc + t.quantity, 0);
    const closingBalance = openingBalance + receipts - issues;

    return { openingBalance, receipts, issues, closingBalance };
  },

  getStockBalance: (material: MaterialType): number => {
    const transactions = Storage.getTransactions().filter(t => t.material === material);
    return transactions.reduce((acc, t) => acc + (t.type === 'RECEIPT' ? t.quantity : -t.quantity), 0);
  },

  getUsers: (): SystemUser[] => readLocal(KEYS.USERS),
  setUsers: (data: SystemUser[]) => writeLocal(KEYS.USERS, data),

  approveUser: (userId: string) => {
    const users = Storage.getUsers();
    Storage.setUsers(users.map(u => u.id === userId ? { ...u, status: 'APPROVED' } : u));
  },

  rejectUser: (userId: string) => {
    const users = Storage.getUsers();
    Storage.setUsers(users.map(u => u.id === userId ? { ...u, status: 'REJECTED' } : u));
  },

  generateId: (): string => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
  }
};
