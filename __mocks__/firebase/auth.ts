// Mock for firebase/auth
export const getAuth = jest.fn(() => ({
  currentUser: null,
}));

export const signInWithEmailAndPassword = jest.fn();
export const createUserWithEmailAndPassword = jest.fn();
export const signOut = jest.fn();
export const sendPasswordResetEmail = jest.fn();
export const updateProfile = jest.fn();
export const sendEmailVerification = jest.fn();
export const onAuthStateChanged = jest.fn(() => jest.fn());

// Mock user object
export const createMockUser = (overrides = {}) => ({
  uid: 'test-uid',
  email: 'test@example.com',
  emailVerified: true,
  displayName: 'Test User',
  reload: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

