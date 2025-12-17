// Mock for useFirebaseAuth hook
export const useFirebaseAuth = jest.fn(() => ({
  login: jest.fn(),
  register: jest.fn(),
  logout: jest.fn(),
  resetPassword: jest.fn(),
  resendVerificationEmail: jest.fn(),
  checkEmailVerified: jest.fn(),
  loading: false,
  error: null as string | null,
}));

