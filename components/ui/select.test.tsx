import { render, screen, waitFor } from '@/test-utils/render';
import { fireEvent } from '@testing-library/react';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from './select';

describe('Select', () => {
  it('should render select trigger', () => {
    // Arrange
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Select an option" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="option1">Option 1</SelectItem>
        </SelectContent>
      </Select>
    );

    // Act
    const trigger = screen.getByRole('combobox');

    // Assert
    expect(trigger).toBeInTheDocument();
  });

  it('should display placeholder when no value is selected', () => {
    // Arrange
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Select an option" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="option1">Option 1</SelectItem>
        </SelectContent>
      </Select>
    );

    // Act
    const placeholder = screen.getByText(/select an option/i);

    // Assert
    expect(placeholder).toBeInTheDocument();
  });

  it('should open select menu when trigger is clicked', async () => {
    // Arrange
    // Mock hasPointerCapture and scrollIntoView to avoid Radix UI compatibility issues
    const originalHasPointerCapture = HTMLElement.prototype.hasPointerCapture;
    const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.hasPointerCapture = jest.fn(() => false);
    HTMLElement.prototype.scrollIntoView = jest.fn();
    
    render(
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Select an option" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="option1">Option 1</SelectItem>
          <SelectItem value="option2">Option 2</SelectItem>
        </SelectContent>
      </Select>
    );

    // Act
    const trigger = screen.getByRole('combobox');
    fireEvent.pointerDown(trigger);
    fireEvent.click(trigger);

    // Assert
    await waitFor(() => {
      expect(screen.getByText(/option 1/i)).toBeInTheDocument();
      expect(screen.getByText(/option 2/i)).toBeInTheDocument();
    }, { timeout: 2000 });
    
    // Restore
    HTMLElement.prototype.hasPointerCapture = originalHasPointerCapture;
    HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
  });

  it('should select an option when clicked', async () => {
    // Arrange
    // Mock hasPointerCapture and scrollIntoView to avoid Radix UI compatibility issues
    const originalHasPointerCapture = HTMLElement.prototype.hasPointerCapture;
    const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.hasPointerCapture = jest.fn(() => false);
    HTMLElement.prototype.scrollIntoView = jest.fn();
    
    const onValueChange = jest.fn();
    render(
      <Select onValueChange={onValueChange}>
        <SelectTrigger>
          <SelectValue placeholder="Select an option" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="option1">Option 1</SelectItem>
          <SelectItem value="option2">Option 2</SelectItem>
        </SelectContent>
      </Select>
    );

    // Act
    const trigger = screen.getByRole('combobox');
    fireEvent.pointerDown(trigger);
    fireEvent.click(trigger);
    
    await waitFor(() => {
      expect(screen.getByText(/option 1/i)).toBeInTheDocument();
    }, { timeout: 2000 });
    
    const option1 = screen.getByText(/option 1/i);
    fireEvent.click(option1);

    // Assert - verify onValueChange was called with the selected value
    await waitFor(() => {
      expect(onValueChange).toHaveBeenCalledWith('option1');
    }, { timeout: 2000 });
    
    // Restore
    HTMLElement.prototype.hasPointerCapture = originalHasPointerCapture;
    HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
  });

  it('should be disabled when disabled prop is true', () => {
    // Arrange
    render(
      <Select disabled>
        <SelectTrigger>
          <SelectValue placeholder="Select an option" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="option1">Option 1</SelectItem>
        </SelectContent>
      </Select>
    );

    // Act
    const trigger = screen.getByRole('combobox');

    // Assert
    expect(trigger).toBeDisabled();
  });
});

