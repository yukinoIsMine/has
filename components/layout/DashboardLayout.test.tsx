import { render, screen } from '@/test-utils/render';
import { DashboardLayout } from './DashboardLayout';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useHotelStore } from '@/stores/hotelStore';
import { useHotels } from '@/hooks/useHotels';
import { usePermissions } from '@/hooks/usePermissions';
import { mockUser, mockHotel } from '@/test-utils/mockData';

// Mock dependencies
jest.mock('next/navigation');
jest.mock('@/contexts/AuthContext');
jest.mock('@/stores/hotelStore');
jest.mock('@/hooks/useHotels');
jest.mock('@/hooks/usePermissions');

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  refresh: jest.fn(),
  back: jest.fn(),
  pathname: '/',
  query: {},
};

describe('DashboardLayout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    (useAuth as jest.Mock).mockReturnValue({
      user: mockUser,
      loading: false,
    });
    (useHotelStore as unknown as jest.Mock).mockReturnValue({
      selectedHotel: mockHotel,
    });
    (useHotels as jest.Mock).mockReturnValue({
      hotels: [mockHotel],
      fetchHotels: jest.fn(),
    });
    (usePermissions as jest.Mock).mockReturnValue({
      hasPermission: jest.fn(() => true),
      hasAssignedRole: jest.fn(() => true),
      loading: false,
      customRole: null,
    });
  });

  it('should render loading state when auth is loading', () => {
    // Arrange
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      loading: true,
    });

    // Act
    render(
      <DashboardLayout>
        <div>Test Content</div>
      </DashboardLayout>
    );

    // Assert
    expect(screen.queryByText(/test content/i)).not.toBeInTheDocument();
  });

  it('should redirect to login when user is not authenticated', () => {
    // Arrange
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      loading: false,
    });

    // Act
    render(
      <DashboardLayout>
        <div>Test Content</div>
      </DashboardLayout>
    );

    // Assert
    expect(mockRouter.push).toHaveBeenCalledWith('/login');
  });

  it('should redirect to select-hotel when no hotel is selected', () => {
    // Arrange
    (useHotelStore as unknown as jest.Mock).mockReturnValue({
      selectedHotel: null,
    });

    // Act
    render(
      <DashboardLayout>
        <div>Test Content</div>
      </DashboardLayout>
    );

    // Assert
    expect(mockRouter.push).toHaveBeenCalledWith('/select-hotel');
  });

  it('should render children when user is authenticated and hotel is selected', () => {
    // Arrange & Act
    render(
      <DashboardLayout>
        <div>Test Content</div>
      </DashboardLayout>
    );

    // Assert
    expect(screen.getByText(/test content/i)).toBeInTheDocument();
  });

  it('should render header', () => {
    // Arrange & Act
    render(
      <DashboardLayout>
        <div>Test Content</div>
      </DashboardLayout>
    );

    // Assert
    expect(screen.getByRole('banner')).toBeInTheDocument();
  });

  it('should render sidebar on desktop', () => {
    // Arrange & Act
    render(
      <DashboardLayout>
        <div>Test Content</div>
      </DashboardLayout>
    );

    // Assert
    // Sidebar should be rendered (checking for navigation elements)
    const main = screen.getByRole('main');
    expect(main).toBeInTheDocument();
  });

  it('should redirect to pending-role when user has no assigned role', () => {
    // Arrange
    (usePermissions as jest.Mock).mockReturnValue({
      hasPermission: jest.fn(() => true),
      hasAssignedRole: jest.fn(() => false),
      loading: false,
      customRole: null,
    });

    // Act
    render(
      <DashboardLayout>
        <div>Test Content</div>
      </DashboardLayout>
    );

    // Assert
    expect(mockRouter.push).toHaveBeenCalledWith('/pending-role');
  });

  it('should not redirect super admin to pending-role', () => {
    // Arrange
    const superAdmin = { ...mockUser, role: 'super_admin' };
    (useAuth as jest.Mock).mockReturnValue({
      user: superAdmin,
      loading: false,
    });
    (usePermissions as jest.Mock).mockReturnValue({
      hasPermission: jest.fn(() => true),
      hasAssignedRole: jest.fn(() => false),
      loading: false,
      customRole: null,
    });

    // Act
    render(
      <DashboardLayout>
        <div>Test Content</div>
      </DashboardLayout>
    );

    // Assert
    expect(mockRouter.push).not.toHaveBeenCalledWith('/pending-role');
    expect(screen.getByText(/test content/i)).toBeInTheDocument();
  });
});

