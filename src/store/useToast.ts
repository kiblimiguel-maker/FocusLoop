import { create } from 'zustand';

export interface ToastMessage {
  id: number;
  text: string;
  icon: string;
  action?: { label: string; run: () => void };
}

interface ToastState {
  toast: ToastMessage | null;
  show: (toast: Omit<ToastMessage, 'id'>) => void;
  hide: (id: number) => void;
}

let nextId = 1;

export const useToast = create<ToastState>((set, get) => ({
  toast: null,
  show: (toast) => set({ toast: { ...toast, id: nextId++ } }),
  hide: (id) => {
    if (get().toast?.id === id) set({ toast: null });
  },
}));
