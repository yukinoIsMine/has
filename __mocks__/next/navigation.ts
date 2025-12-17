// Mock for next/navigation
export const useRouter = jest.fn(() => ({
  push: jest.fn(),
  replace: jest.fn(),
  refresh: jest.fn(),
  back: jest.fn(),
  forward: jest.fn(),
  prefetch: jest.fn(),
  pathname: '/',
  query: {},
  asPath: '/',
}));

export const usePathname = jest.fn(() => '/');

export const useSearchParams = jest.fn(() => ({
  get: jest.fn(),
  getAll: jest.fn(),
  has: jest.fn(),
  keys: jest.fn(() => []),
  values: jest.fn(() => []),
  entries: jest.fn(() => []),
  forEach: jest.fn(),
  toString: jest.fn(() => ''),
  size: 0,
}));

export const useParams = jest.fn(() => ({}));

export const notFound = jest.fn();

export const redirect = jest.fn((url: string) => {
  throw new Error(`Redirect to ${url}`);
});

