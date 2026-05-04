import { Scheme, Overseer, Panchayat, Beneficiary, StockTransaction, MaterialType, SystemUser, Material } from '../types';
import { format, isSameDay, parseISO, startOfDay, addDays, subDays } from 'date-fns';

const KEYS = {
  SCHEMES: 'stock_schemes',
  OVERSEERS: 'stock_overseers',
  PANCHAYATS: 'stock_panchayats',
  BENEFICIARIES: 'stock_beneficiaries',
  TRANSACTIONS: 'stock_transactions',
  USERS: 'stock_users',
  MATERIALS: 'stock_materials',
};

export const Storage = {
  getMaterials: (): Material[] => JSON.parse(localStorage.getItem(KEYS.MATERIALS) || '[]'),
  setMaterials: (data: Material[]) => localStorage.setItem(KEYS.MATERIALS, JSON.stringify(data)),

  getSchemes: (): Scheme[] => JSON.parse(localStorage.getItem(KEYS.SCHEMES) || '[]'),
  setSchemes: (data: Scheme[]) => localStorage.setItem(KEYS.SCHEMES, JSON.stringify(data)),
  
  getOverseers: (): Overseer[] => JSON.parse(localStorage.getItem(KEYS.OVERSEERS) || '[]'),
  setOverseers: (data: Overseer[]) => localStorage.setItem(KEYS.OVERSEERS, JSON.stringify(data)),
  
  getPanchayats: (): Panchayat[] => JSON.parse(localStorage.getItem(KEYS.PANCHAYATS) || '[]'),
  setPanchayats: (data: Panchayat[]) => localStorage.setItem(KEYS.PANCHAYATS, JSON.stringify(data)),
  
  getBeneficiaries: (): Beneficiary[] => JSON.parse(localStorage.getItem(KEYS.BENEFICIARIES) || '[]'),
  setBeneficiaries: (data: Beneficiary[]) => localStorage.setItem(KEYS.BENEFICIARIES, JSON.stringify(data)),
  
  getTransactions: (): StockTransaction[] => JSON.parse(localStorage.getItem(KEYS.TRANSACTIONS) || '[]'),
  setTransactions: (data: StockTransaction[]) => localStorage.setItem(KEYS.TRANSACTIONS, JSON.stringify(data)),

  calculateDailyBalance: (material: MaterialType, targetDate: string) => {
    const transactions = Storage.getTransactions().filter(t => t.material === material);
    const sortedDates = [...new Set(transactions.map(t => startOfDay(parseISO(t.date)).toISOString()))].sort();
    
    // Calculate historical balance up to previous day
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

  getUsers: (): SystemUser[] => JSON.parse(localStorage.getItem(KEYS.USERS) || '[]'),
  setUsers: (data: SystemUser[]) => localStorage.setItem(KEYS.USERS, JSON.stringify(data)),
  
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
