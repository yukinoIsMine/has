import { render, screen } from '@/test-utils/render';
import { Label } from './label';

describe('Label', () => {
  it('should render label with text', () => {
    // Arrange
    render(<Label>Test Label</Label>);

    // Act
    const label = screen.getByText(/test label/i);

    // Assert
    expect(label).toBeInTheDocument();
  });

  it('should associate label with input using htmlFor', () => {
    // Arrange
    render(
      <>
        <Label htmlFor="test-input">Test Label</Label>
        <input id="test-input" />
      </>
    );

    // Act
    const label = screen.getByText(/test label/i);
    const input = screen.getByRole('textbox');

    // Assert
    expect(label).toHaveAttribute('for', 'test-input');
    expect(input).toHaveAttribute('id', 'test-input');
  });

  it('should apply custom className', () => {
    // Arrange
    render(<Label className="custom-class">Test Label</Label>);

    // Act
    const label = screen.getByText(/test label/i);

    // Assert
    expect(label).toHaveClass('custom-class');
  });
});

