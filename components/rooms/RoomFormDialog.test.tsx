import { render, screen, waitFor } from '@/test-utils/render';
import userEvent from '@testing-library/user-event';
import { RoomFormDialog } from './RoomFormDialog';
import { useRooms } from '@/hooks/useRooms';
import { mockRoom } from '@/test-utils/mockData';

// Mock dependencies
jest.mock('@/hooks/useRooms');
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

describe('RoomFormDialog', () => {
  const mockCreateRoom = jest.fn();
  const mockUpdateRoom = jest.fn();
  const mockOnOpenChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useRooms as jest.Mock).mockReturnValue({
      createRoom: mockCreateRoom,
      updateRoom: mockUpdateRoom,
      loading: false,
    });
  });

  it('should render dialog when open', () => {
    // Arrange
    render(
      <RoomFormDialog open={true} onOpenChange={mockOnOpenChange} />
    );

    // Act
    const dialog = screen.getByRole('dialog');

    // Assert
    expect(dialog).toBeInTheDocument();
  });

  it('should not render dialog when closed', () => {
    // Arrange
    render(
      <RoomFormDialog open={false} onOpenChange={mockOnOpenChange} />
    );

    // Assert
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('should display "Add New Room" title in create mode', () => {
    // Arrange
    render(
      <RoomFormDialog open={true} onOpenChange={mockOnOpenChange} />
    );

    // Act
    const title = screen.getByText(/add new room/i);

    // Assert
    expect(title).toBeInTheDocument();
  });

  it('should display "Edit Room" title in edit mode', () => {
    // Arrange
    render(
      <RoomFormDialog open={true} onOpenChange={mockOnOpenChange} room={mockRoom} />
    );

    // Act
    const title = screen.getByText(/edit room/i);

    // Assert
    expect(title).toBeInTheDocument();
  });

  it('should pre-populate form fields when editing', async () => {
    // Arrange
    render(
      <RoomFormDialog open={true} onOpenChange={mockOnOpenChange} room={mockRoom} />
    );

    // Act
    await waitFor(() => {
      const numberInput = screen.getByLabelText(/room number/i) as HTMLInputElement;
      expect(numberInput.value).toBe(mockRoom.number);
    });

    // Assert
    const numberInput = screen.getByLabelText(/room number/i) as HTMLInputElement;
    expect(numberInput.value).toBe(mockRoom.number);
  });

  it('should validate required fields', async () => {
    // Arrange
    render(
      <RoomFormDialog open={true} onOpenChange={mockOnOpenChange} />
    );
    const user = userEvent.setup();

    // Act
    const submitButton = screen.getByRole('button', { name: /create room/i });
    await user.click(submitButton);

    // Assert
    await waitFor(() => {
      expect(screen.getByText(/room number is required/i)).toBeInTheDocument();
    });
  });

  it('should create room with valid data', async () => {
    // Arrange
    mockCreateRoom.mockResolvedValue(undefined);
    render(
      <RoomFormDialog open={true} onOpenChange={mockOnOpenChange} />
    );
    const user = userEvent.setup();

    // Act
    await user.type(screen.getByLabelText(/room number/i), '101');
    await user.type(screen.getByLabelText(/price per night/i), '100');
    await user.type(screen.getByLabelText(/hourly rate/i), '20');
    await user.type(screen.getByLabelText(/floor/i), '1');
    await user.type(screen.getByLabelText(/max occupancy/i), '2');

    const submitButton = screen.getByRole('button', { name: /create room/i });
    await user.click(submitButton);

    // Assert
    await waitFor(() => {
      expect(mockCreateRoom).toHaveBeenCalled();
    });
  });

  it('should update room with valid data', async () => {
    // Arrange
    mockUpdateRoom.mockResolvedValue(undefined);
    render(
      <RoomFormDialog open={true} onOpenChange={mockOnOpenChange} room={mockRoom} />
    );
    const user = userEvent.setup();

    // Act
    const numberInput = screen.getByLabelText(/room number/i);
    await user.clear(numberInput);
    await user.type(numberInput, '102');

    const submitButton = screen.getByRole('button', { name: /update room/i });
    await user.click(submitButton);

    // Assert
    await waitFor(() => {
      expect(mockUpdateRoom).toHaveBeenCalledWith(mockRoom.id, expect.objectContaining({
        number: '102',
      }));
    });
  });

  it('should close dialog when cancel is clicked', async () => {
    // Arrange
    render(
      <RoomFormDialog open={true} onOpenChange={mockOnOpenChange} />
    );
    const user = userEvent.setup();

    // Act
    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    await user.click(cancelButton);

    // Assert
    expect(mockOnOpenChange).toHaveBeenCalledWith(false);
  });

  it('should disable submit button when loading', () => {
    // Arrange
    (useRooms as jest.Mock).mockReturnValue({
      createRoom: mockCreateRoom,
      updateRoom: mockUpdateRoom,
      loading: true,
    });
    render(
      <RoomFormDialog open={true} onOpenChange={mockOnOpenChange} />
    );

    // Act
    const submitButton = screen.getByRole('button', { name: /create room/i });

    // Assert
    expect(submitButton).toBeDisabled();
  });
});

