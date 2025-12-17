import { render, screen } from '@/test-utils/render';
import userEvent from '@testing-library/user-event';
import { Input } from './input';

describe('Input', () => {
  it('should render input element', () => {
    // Arrange
    render(<Input />);

    // Act
    const input = screen.getByRole('textbox');

    // Assert
    expect(input).toBeInTheDocument();
  });

  it('should render with placeholder', () => {
    // Arrange
    render(<Input placeholder="Enter text" />);

    // Act
    const input = screen.getByPlaceholderText(/enter text/i);

    // Assert
    expect(input).toBeInTheDocument();
  });

  it('should accept and display value', async () => {
    // Arrange
    render(<Input defaultValue="test value" />);

    // Act
    const input = screen.getByRole('textbox') as HTMLInputElement;

    // Assert
    expect(input.value).toBe('test value');
  });

  it('should handle user input', async () => {
    // Arrange
    render(<Input />);
    const user = userEvent.setup();

    // Act
    const input = screen.getByRole('textbox');
    await user.type(input, 'Hello World');

    // Assert
    expect(input).toHaveValue('Hello World');
  });

  it('should be disabled when disabled prop is true', () => {
    // Arrange
    render(<Input disabled />);

    // Act
    const input = screen.getByRole('textbox');

    // Assert
    expect(input).toBeDisabled();
  });

  it('should not accept input when disabled', async () => {
    // Arrange
    render(<Input disabled />);
    const user = userEvent.setup();

    // Act
    const input = screen.getByRole('textbox');
    await user.type(input, 'test');

    // Assert
    expect(input).toHaveValue('');
  });

  it('should render with different input types', () => {
    // Arrange
    const { rerender, container } = render(<Input type="email" />);

    // Act
    let input = screen.getByRole('textbox') as HTMLInputElement;

    // Assert
    expect(input.type).toBe('email');

    // Arrange
    rerender(<Input type="password" />);

    // Act
    // Password inputs don't have role="textbox", query by container
    input = container.querySelector('input[type="password"]') as HTMLInputElement;

    // Assert
    expect(input.type).toBe('password');
  });

  it('should apply custom className', () => {
    // Arrange
    render(<Input className="custom-class" />);

    // Act
    const input = screen.getByRole('textbox');

    // Assert
    expect(input).toHaveClass('custom-class');
  });

  it('should forward ref', () => {
    // Arrange
    const ref = { current: null };
    render(<Input ref={ref} />);

    // Assert
    expect(ref.current).toBeInstanceOf(HTMLInputElement);
  });

  it('should handle onChange event', async () => {
    // Arrange
    const handleChange = jest.fn();
    render(<Input onChange={handleChange} />);
    const user = userEvent.setup();

    // Act
    const input = screen.getByRole('textbox');
    await user.type(input, 'a');

    // Assert
    expect(handleChange).toHaveBeenCalled();
  });
});

