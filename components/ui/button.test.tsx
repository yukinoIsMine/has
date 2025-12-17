import { render, screen } from '@/test-utils/render';
import userEvent from '@testing-library/user-event';
import { Button } from './button';

describe('Button', () => {
  it('should render button with text', () => {
    // Arrange
    render(<Button>Click me</Button>);

    // Act
    const button = screen.getByRole('button', { name: /click me/i });

    // Assert
    expect(button).toBeInTheDocument();
  });

  it('should call onClick handler when clicked', async () => {
    // Arrange
    const handleClick = jest.fn();
    render(<Button onClick={handleClick}>Click me</Button>);

    // Act
    const button = screen.getByRole('button', { name: /click me/i });
    await userEvent.click(button);

    // Assert
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('should be disabled when disabled prop is true', () => {
    // Arrange
    render(<Button disabled>Disabled Button</Button>);

    // Act
    const button = screen.getByRole('button', { name: /disabled button/i });

    // Assert
    expect(button).toBeDisabled();
  });

  it('should not call onClick when disabled', async () => {
    // Arrange
    const handleClick = jest.fn();
    render(
      <Button disabled onClick={handleClick}>
        Disabled Button
      </Button>
    );

    // Act
    const button = screen.getByRole('button', { name: /disabled button/i });
    await userEvent.click(button);

    // Assert
    expect(handleClick).not.toHaveBeenCalled();
  });

  describe('Variants', () => {
    it('should render default variant', () => {
      // Arrange
      render(<Button variant="default">Default</Button>);

      // Act
      const button = screen.getByRole('button', { name: /default/i });

      // Assert
      expect(button).toBeInTheDocument();
    });

    it('should render destructive variant', () => {
      // Arrange
      render(<Button variant="destructive">Delete</Button>);

      // Act
      const button = screen.getByRole('button', { name: /delete/i });

      // Assert
      expect(button).toBeInTheDocument();
    });

    it('should render outline variant', () => {
      // Arrange
      render(<Button variant="outline">Outline</Button>);

      // Act
      const button = screen.getByRole('button', { name: /outline/i });

      // Assert
      expect(button).toBeInTheDocument();
    });

    it('should render secondary variant', () => {
      // Arrange
      render(<Button variant="secondary">Secondary</Button>);

      // Act
      const button = screen.getByRole('button', { name: /secondary/i });

      // Assert
      expect(button).toBeInTheDocument();
    });

    it('should render ghost variant', () => {
      // Arrange
      render(<Button variant="ghost">Ghost</Button>);

      // Act
      const button = screen.getByRole('button', { name: /ghost/i });

      // Assert
      expect(button).toBeInTheDocument();
    });

    it('should render link variant', () => {
      // Arrange
      render(<Button variant="link">Link</Button>);

      // Act
      const button = screen.getByRole('button', { name: /link/i });

      // Assert
      expect(button).toBeInTheDocument();
    });
  });

  describe('Sizes', () => {
    it('should render default size', () => {
      // Arrange
      render(<Button size="default">Default Size</Button>);

      // Act
      const button = screen.getByRole('button', { name: /default size/i });

      // Assert
      expect(button).toBeInTheDocument();
    });

    it('should render small size', () => {
      // Arrange
      render(<Button size="sm">Small</Button>);

      // Act
      const button = screen.getByRole('button', { name: /small/i });

      // Assert
      expect(button).toBeInTheDocument();
    });

    it('should render large size', () => {
      // Arrange
      render(<Button size="lg">Large</Button>);

      // Act
      const button = screen.getByRole('button', { name: /large/i });

      // Assert
      expect(button).toBeInTheDocument();
    });

    it('should render icon size', () => {
      // Arrange
      render(<Button size="icon">Icon</Button>);

      // Act
      const button = screen.getByRole('button', { name: /icon/i });

      // Assert
      expect(button).toBeInTheDocument();
    });
  });

  it('should render as child when asChild prop is true', () => {
    // Arrange
    render(
      <Button asChild>
        <a href="/test">Link Button</a>
      </Button>
    );

    // Act
    const link = screen.getByRole('link', { name: /link button/i });

    // Assert
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/test');
  });

  it('should apply custom className', () => {
    // Arrange
    render(<Button className="custom-class">Custom</Button>);

    // Act
    const button = screen.getByRole('button', { name: /custom/i });

    // Assert
    expect(button).toHaveClass('custom-class');
  });
});

