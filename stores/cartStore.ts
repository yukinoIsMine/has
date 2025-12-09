import { create } from 'zustand';
import { OrderItem } from '@/types';

interface CartState {
  items: OrderItem[];
  addItem: (item: OrderItem) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  getTotal: () => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  
  addItem: (item) => set((state) => {
    const existingItem = state.items.find(i => i.productId === item.productId);
    
    if (existingItem) {
      return {
        items: state.items.map(i =>
          i.productId === item.productId
            ? { ...i, quantity: i.quantity + item.quantity, subtotal: (i.quantity + item.quantity) * i.price }
            : i
        ),
      };
    }
    
    return { items: [...state.items, item] };
  }),
  
  removeItem: (productId) => set((state) => ({
    items: state.items.filter(i => i.productId !== productId),
  })),
  
  updateQuantity: (productId, quantity) => set((state) => ({
    items: state.items.map(i =>
      i.productId === productId
        ? { ...i, quantity, subtotal: quantity * i.price }
        : i
    ),
  })),
  
  clearCart: () => set({ items: [] }),
  
  getTotal: () => {
    const state = get();
    return state.items.reduce((total, item) => total + item.subtotal, 0);
  },
}));
