// Mock for AuthContext
import { User } from '@/types';

export const useAuth = jest.fn(() => ({
  user: null as User | null,
  loading: false,
}));

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  return <>{children}</>;
};

