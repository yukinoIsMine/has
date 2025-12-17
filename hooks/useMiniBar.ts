import { useState, useEffect, useCallback } from 'react';
import { 
  collection, 
  query, 
  onSnapshot,
  doc, 
  getDoc,
  serverTimestamp,
  runTransaction,
  where
} from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { MiniBarItem, MiniBarConsumption, Room } from '@/types';
import { useHotelStore } from '@/stores/hotelStore';

export const useMiniBar = (roomId?: string) => {
  const [miniBarItems, setMiniBarItems] = useState<MiniBarItem[]>([]);
  const [consumptionHistory, setConsumptionHistory] = useState<MiniBarConsumption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { selectedHotel } = useHotelStore();

  // Get current mini-bar items from room document
  const getMiniBarItems = useCallback(async (targetRoomId: string): Promise<MiniBarItem[]> => {
    if (!selectedHotel) return [];
    
    try {
      const roomDoc = await getDoc(doc(db, 'hotels', selectedHotel.id, 'rooms', targetRoomId));
      if (roomDoc.exists()) {
        const roomData = roomDoc.data() as Room;
        return roomData.miniBar || [];
      }
      return [];
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      console.error('Error fetching mini-bar items:', err);
      return [];
    }
  }, [selectedHotel]);

  // Stock mini-bar with items from inventory
  const stockMiniBar = async (
    targetRoomId: string, 
    items: { productId: string; productName: string; quantity: number; price: number }[]
  ) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      await runTransaction(db, async (transaction) => {
        const roomRef = doc(db, 'hotels', selectedHotel.id, 'rooms', targetRoomId);
        const roomDoc = await transaction.get(roomRef);
        
        if (!roomDoc.exists()) {
          throw new Error('Room not found');
        }

        const roomData = roomDoc.data() as Room;
        const currentMiniBar = roomData.miniBar || [];

        // Update or add items to mini-bar
        const updatedMiniBar = [...currentMiniBar];
        
        // FIRST: Read all inventory documents (all reads must happen before writes)
        const inventoryDataMap = new Map();
        for (const item of items) {
          const inventoryRef = doc(db, 'hotels', selectedHotel.id, 'inventory', item.productId);
          const inventoryDoc = await transaction.get(inventoryRef);
          
          if (!inventoryDoc.exists()) {
            throw new Error(`Product ${item.productName} not found in inventory`);
          }

          const inventoryData = inventoryDoc.data();
          if (inventoryData.stock < item.quantity) {
            throw new Error(`Insufficient stock for ${item.productName}. Available: ${inventoryData.stock}`);
          }

          inventoryDataMap.set(item.productId, {
            item,
            inventoryRef,
            inventoryData,
          });
        }

        // THEN: Perform all writes (inventory updates and room update)
        for (const { item, inventoryRef, inventoryData } of inventoryDataMap.values()) {
          // Deduct from inventory
          transaction.update(inventoryRef, {
            stock: inventoryData.stock - item.quantity,
            updatedAt: serverTimestamp(),
          });

          // Update mini-bar
          const existingItemIndex = updatedMiniBar.findIndex(i => i.productId === item.productId);
          if (existingItemIndex >= 0) {
            updatedMiniBar[existingItemIndex].quantity += item.quantity;
            updatedMiniBar[existingItemIndex].lastRestocked = new Date();
          } else {
            updatedMiniBar.push({
              productId: item.productId,
              productName: item.productName,
              quantity: item.quantity,
              price: item.price,
              lastRestocked: new Date(),
            });
          }
        }

        // Update room with new mini-bar items
        transaction.update(roomRef, {
          miniBar: updatedMiniBar,
          updatedAt: serverTimestamp(),
        });
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Record guest consumption and charge to booking
  const recordConsumption = async (
    targetRoomId: string,
    bookingId: string | undefined,
    items: { productId: string; productName: string; quantity: number; price: number }[],
    recordedBy: string
  ) => {
    if (!selectedHotel) {
      throw new Error('No hotel selected');
    }

    setError(null);
    try {
      await runTransaction(db, async (transaction) => {
        // FIRST: Read all documents (all reads must happen before writes)
        const roomRef = doc(db, 'hotels', selectedHotel.id, 'rooms', targetRoomId);
        const roomDoc = await transaction.get(roomRef);
        
        if (!roomDoc.exists()) {
          throw new Error('Room not found');
        }

        const roomData = roomDoc.data() as Room;
        const currentMiniBar = roomData.miniBar || [];

        // Read booking document if bookingId is provided (must be read before writes)
        let bookingDoc = null;
        if (bookingId) {
          const bookingRef = doc(db, 'hotels', selectedHotel.id, 'bookings', bookingId);
          bookingDoc = await transaction.get(bookingRef);
          
          if (!bookingDoc.exists()) {
            throw new Error('Booking not found');
          }
        }

        // THEN: Perform all calculations and writes
        // Deduct consumed items from mini-bar
        const updatedMiniBar = [...currentMiniBar];
        let totalAmount = 0;

        const consumedItems = items.map(item => {
          const miniBarItemIndex = updatedMiniBar.findIndex(i => i.productId === item.productId);
          
          if (miniBarItemIndex < 0) {
            throw new Error(`${item.productName} not found in mini-bar`);
          }

          if (updatedMiniBar[miniBarItemIndex].quantity < item.quantity) {
            throw new Error(`Insufficient quantity for ${item.productName} in mini-bar`);
          }

          // Deduct from mini-bar
          updatedMiniBar[miniBarItemIndex].quantity -= item.quantity;
          
          // Remove item if quantity is 0
          if (updatedMiniBar[miniBarItemIndex].quantity === 0) {
            updatedMiniBar.splice(miniBarItemIndex, 1);
          }

          const subtotal = item.price * item.quantity;
          totalAmount += subtotal;

          return {
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            price: item.price,
            subtotal,
          };
        });

        // Update room mini-bar
        transaction.update(roomRef, {
          miniBar: updatedMiniBar,
          updatedAt: serverTimestamp(),
        });

        // Create consumption record
        const consumptionRef = collection(db, 'hotels', selectedHotel.id, 'minibar_consumption');
        transaction.set(doc(consumptionRef), {
          roomId: targetRoomId,
          bookingId: bookingId || null,
          items: consumedItems,
          totalAmount,
          recordedBy,
          createdAt: serverTimestamp(),
        });

        // If bookingId provided, add transaction to booking and update balance
        if (bookingId && bookingDoc) {
          const transactionRef = collection(db, 'hotels', selectedHotel.id, 'bookings', bookingId, 'transactions');
          transaction.set(doc(transactionRef), {
            type: 'room_charge',
            amount: totalAmount,
            description: `Mini-bar consumption: ${items.map(i => `${i.quantity}x ${i.productName}`).join(', ')}`,
            details: { items: consumedItems },
            createdBy: recordedBy,
            createdAt: serverTimestamp(),
          });

          // Update booking balance (bookingDoc was already read above)
          const bookingRef = doc(db, 'hotels', selectedHotel.id, 'bookings', bookingId);
          const bookingData = bookingDoc.data();
          transaction.update(bookingRef, {
            totalAmount: (bookingData.totalAmount || 0) + totalAmount,
            balance: (bookingData.balance || 0) + totalAmount,
            updatedAt: serverTimestamp(),
          });
        }
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred';
      setError(errorMessage);
      throw err;
    }
  };

  // Real-time listener for consumption history
  useEffect(() => {
    if (!selectedHotel || !roomId) {
      queueMicrotask(() => setConsumptionHistory([]));
      return;
    }
    
    queueMicrotask(() => {
      setLoading(true);
      setError(null);
    });

    const consumptionRef = collection(db, 'hotels', selectedHotel.id, 'minibar_consumption');
    const q = query(
      consumptionRef, 
      where('roomId', '==', roomId)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const consumptionData: MiniBarConsumption[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          hotelId: selectedHotel.id,
          createdAt: doc.data().createdAt?.toDate() || new Date(),
        } as MiniBarConsumption));

        // Sort by createdAt descending in memory (no index needed)
        consumptionData.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

        setConsumptionHistory(consumptionData);
        setLoading(false);
      },
      (err) => {
        const errorMessage = err instanceof Error ? err.message : 'An error occurred';
        setError(errorMessage);
        console.error('Error fetching consumption history:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel, roomId]);

  // Fetch mini-bar items when roomId changes
  useEffect(() => {
    if (!selectedHotel || !roomId) {
      queueMicrotask(() => setMiniBarItems([]));
      return;
    }

    const fetchItems = async () => {
      const items = await getMiniBarItems(roomId);
      setMiniBarItems(items);
    };

    fetchItems();

    // Set up real-time listener for room changes
    const roomRef = doc(db, 'hotels', selectedHotel.id, 'rooms', roomId);
    const unsubscribe = onSnapshot(roomRef, (snapshot) => {
      if (snapshot.exists()) {
        const roomData = snapshot.data() as Room;
        setMiniBarItems(roomData.miniBar || []);
      }
    });

    return () => unsubscribe();
  }, [selectedHotel, roomId, getMiniBarItems]);

  return {
    miniBarItems,
    consumptionHistory,
    loading,
    error,
    getMiniBarItems,
    stockMiniBar,
    recordConsumption,
  };
};


