// Mock for firebase/firestore
export const getFirestore = jest.fn(() => ({}));

// Document mocks
export const doc = jest.fn((db, collection, id) => ({
  id: id || 'test-doc-id',
  path: `${collection}/${id || 'test-doc-id'}`,
}));

export const collection = jest.fn((db, collectionName) => ({
  id: collectionName,
  path: collectionName,
}));

export const getDoc = jest.fn();
export const getDocs = jest.fn();
export const setDoc = jest.fn();
export const updateDoc = jest.fn();
export const deleteDoc = jest.fn();
export const addDoc = jest.fn();
export const query = jest.fn();
export const where = jest.fn();
export const orderBy = jest.fn();
export const limit = jest.fn();
export const startAfter = jest.fn();
export const serverTimestamp = jest.fn(() => ({
  toDate: () => new Date(),
}));
export const Timestamp = {
  now: jest.fn(() => ({
    toDate: () => new Date(),
    seconds: Math.floor(Date.now() / 1000),
    nanoseconds: 0,
  })),
  fromDate: jest.fn((date) => ({
    toDate: () => date,
    seconds: Math.floor(date.getTime() / 1000),
    nanoseconds: 0,
  })),
};

// Mock query snapshot
export const createMockQuerySnapshot = (docs: unknown[] = []) => ({
  empty: docs.length === 0,
  size: docs.length,
  docs: docs.map((doc) => ({
    id: doc.id || 'test-id',
    data: () => doc.data || doc,
    exists: () => true,
  })),
  forEach: jest.fn((callback) => {
    docs.forEach((doc) => callback({
      id: doc.id || 'test-id',
      data: () => doc.data || doc,
    }));
  }),
});

// Mock document snapshot
export const createMockDocSnapshot = (data: unknown, id = 'test-id') => ({
  id,
  exists: () => !!data,
  data: () => data,
  ref: doc({}, 'test-collection', id),
});

