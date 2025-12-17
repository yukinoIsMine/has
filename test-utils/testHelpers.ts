// Common test helper functions
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/**
 * Wait for an element to appear and return it
 */
export const waitForElement = async (query: () => HTMLElement | null) => {
  return waitFor(() => {
    const element = query();
    if (!element) {
      throw new Error('Element not found');
    }
    return element;
  });
};

/**
 * Fill a form field by label
 */
export const fillFieldByLabel = async (label: string, value: string) => {
  const field = screen.getByLabelText(label);
  await userEvent.clear(field);
  await userEvent.type(field, value);
};

/**
 * Click a button by text
 */
export const clickButton = async (text: string | RegExp) => {
  const button = screen.getByRole('button', { name: text });
  await userEvent.click(button);
};

/**
 * Select an option from a select dropdown
 */
export const selectOption = async (label: string, optionText: string) => {
  const select = screen.getByLabelText(label);
  await userEvent.click(select);
  const option = await screen.findByText(optionText);
  await userEvent.click(option);
};

/**
 * Wait for loading spinner to disappear
 */
export const waitForLoadingToFinish = async () => {
  await waitFor(() => {
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
};

/**
 * Mock window.location
 */
export const mockWindowLocation = (url: string) => {
  delete (window as Window & { location?: URL }).location;
  (window as Window & { location: URL }).location = new URL(url);
};

