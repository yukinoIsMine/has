import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Hotel } from '@/types';

interface HotelState {
  selectedHotel: Hotel | null;
  hotels: Hotel[];
  setSelectedHotel: (hotel: Hotel | null) => void;
  setHotels: (hotels: Hotel[]) => void;
  clearHotel: () => void;
}

export const useHotelStore = create<HotelState>()(
  persist(
    (set) => ({
      selectedHotel: null,
      hotels: [],
      setSelectedHotel: (hotel) => set({ selectedHotel: hotel }),
      setHotels: (hotels) => set({ hotels }),
      clearHotel: () => set({ selectedHotel: null }),
    }),
    {
      name: 'hotel-storage',
    }
  )
);
