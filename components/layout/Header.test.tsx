import { render, screen } from '@/test-utils/render';
import userEvent from '@testing-library/user-event';
import { Header } from './Header';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { useHotelStore } from '@/stores/hotelStore';
import { mockUser, mockSuperAdmin, mockHotel } from '@/test-utils/mockData';

// Mock dependencies
jest.mock('next/navigation');
jest.mock('@/contexts/AuthContext');
jest.mock('@/hooks/useFirebaseAuth');
jest.mock('@/hooks/usePermissions');
jest.mock('@/stores/hotelStore');
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  refresh: jest.fn(),
  back: jest.fn(),
  pathname: '/',
  query: {},
};

describe('Header', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    (useAuth as jest.Mock).mockReturnValue({
      user: mockUser,
      loading: false,
    });
    (useFirebaseAuth as jest.Mock).mockReturnValue({
      logout: jest.fn().mockResolvedValue(undefined),
    });
    (usePermissions as jest.Mock).mockReturnValue({
      customRole: null,
    });
    (useHotelStore as unknown as jest.Mock).mockReturnValue({
      selectedHotel: mockHotel,
      setSelectedHotel: jest.fn(),
    });
  });

  it('should render header with user information', () => {
    // Arrange
    render(<Header onMenuClick={jest.fn()} />);

    // Act
    const userButton = screen.getByRole('button', { name: new RegExp(mockUser.name, 'i') });

    // Assert
    expect(userButton).toBeInTheDocument();
  });

  it('should render mobile menu button', () => {
    // Arrange
    const onMenuClick = jest.fn();
    const { container } = render(<Header onMenuClick={onMenuClick} />);

    // Act
    // Menu button has md:hidden class and contains Menu icon
    const menuButton = container.querySelector('button.md\\:hidden');

    // Assert
    expect(menuButton).toBeInTheDocument();
  });

  it('should call onMenuClick when menu button is clicked', async () => {
    // Arrange
    const onMenuClick = jest.fn();
    const { container } = render(<Header onMenuClick={onMenuClick} />);
    const user = userEvent.setup();

    // Act
    const menuButton = container.querySelector('button.md\\:hidden') as HTMLButtonElement;
    await user.click(menuButton!);

    // Assert
    expect(onMenuClick).toHaveBeenCalledTimes(1);
  });

  it('should render notifications button', () => {
    // Arrange
    const { container } = render(<Header onMenuClick={jest.fn()} />);

    // Act
    // Notifications button contains Bell icon - find by SVG or by position
    const buttons = container.querySelectorAll('button');
    const notificationsButton = Array.from(buttons).find(btn => 
      btn.querySelector('svg') && btn.className.includes('relative')
    );

    // Assert
    expect(notificationsButton).toBeInTheDocument();
  });

  it('should render hotel switcher for super admin with multiple hotels', () => {
    // Arrange
    (useAuth as jest.Mock).mockReturnValue({
      user: mockSuperAdmin,
      loading: false,
    });
    const hotels = [mockHotel, { ...mockHotel, id: 'hotel-2', name: 'Hotel 2' }];
    render(<Header onMenuClick={jest.fn()} hotels={hotels} />);

    // Act
    const hotelSwitcher = screen.getByText(mockHotel.name);

    // Assert
    expect(hotelSwitcher).toBeInTheDocument();
  });

  it('should not render hotel switcher for non-super admin', () => {
    // Arrange
    const hotels = [mockHotel, { ...mockHotel, id: 'hotel-2', name: 'Hotel 2' }];
    render(<Header onMenuClick={jest.fn()} hotels={hotels} />);

    // Assert
    expect(screen.queryByText(mockHotel.name)).not.toBeInTheDocument();
  });

  it('should handle logout when logout button is clicked', async () => {
    // Arrange
    const mockLogout = jest.fn().mockResolvedValue(undefined);
    (useFirebaseAuth as jest.Mock).mockReturnValue({
      logout: mockLogout,
    });
    render(<Header onMenuClick={jest.fn()} />);
    const user = userEvent.setup();

    // Act
    const userButton = screen.getByRole('button', { name: new RegExp(mockUser.name, 'i') });
    await user.click(userButton);
    const logoutButton = screen.getByRole('menuitem', { name: /logout/i });
    await user.click(logoutButton);

    // Assert
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });

  it('should display user name and email in dropdown', async () => {
    // Arrange
    render(<Header onMenuClick={jest.fn()} />);
    const user = userEvent.setup();

    // Act
    const userButton = screen.getByRole('button', { name: new RegExp(mockUser.name, 'i') });
    await user.click(userButton);

    // Assert
    expect(screen.getAllByText(mockUser.name)[0]).toBeInTheDocument();
    expect(screen.getByText(mockUser.email)).toBeInTheDocument();
  });
});

