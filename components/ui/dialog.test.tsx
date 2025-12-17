import { render, screen } from '@/test-utils/render';
import userEvent from '@testing-library/user-event';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from './dialog';
import { Button } from './button';

describe('Dialog', () => {
  it('should render dialog trigger', () => {
    // Arrange
    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Open Dialog</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Test Dialog</DialogTitle>
        </DialogContent>
      </Dialog>
    );

    // Act
    const trigger = screen.getByRole('button', { name: /open dialog/i });

    // Assert
    expect(trigger).toBeInTheDocument();
  });

  it('should open dialog when trigger is clicked', async () => {
    // Arrange
    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Open Dialog</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Test Dialog</DialogTitle>
        </DialogContent>
      </Dialog>
    );
    const user = userEvent.setup();

    // Act
    const trigger = screen.getByRole('button', { name: /open dialog/i });
    await user.click(trigger);

    // Assert
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/test dialog/i)).toBeInTheDocument();
  });

  it('should render dialog title', async () => {
    // Arrange
    render(
      <Dialog open>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dialog Title</DialogTitle>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );

    // Act
    const title = screen.getByText(/dialog title/i);

    // Assert
    expect(title).toBeInTheDocument();
  });

  it('should render dialog description', async () => {
    // Arrange
    render(
      <Dialog open>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dialog Title</DialogTitle>
            <DialogDescription>Dialog Description</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );

    // Act
    const description = screen.getByText(/dialog description/i);

    // Assert
    expect(description).toBeInTheDocument();
  });

  it('should render dialog footer', async () => {
    // Arrange
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Dialog Title</DialogTitle>
          <DialogFooter>
            <Button>Cancel</Button>
            <Button>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );

    // Act
    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    const saveButton = screen.getByRole('button', { name: /save/i });

    // Assert
    expect(cancelButton).toBeInTheDocument();
    expect(saveButton).toBeInTheDocument();
  });

  it('should close dialog when close button is clicked', async () => {
    // Arrange
    const onOpenChange = jest.fn();
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Test Dialog</DialogTitle>
        </DialogContent>
      </Dialog>
    );
    const user = userEvent.setup();

    // Act
    const closeButton = screen.getByRole('button', { name: /close/i });
    await user.click(closeButton);

    // Assert
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('should close dialog when DialogClose is clicked', async () => {
    // Arrange
    const onOpenChange = jest.fn();
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Test Dialog</DialogTitle>
          <DialogFooter>
            <DialogClose asChild>
              <Button>Close</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
    const user = userEvent.setup();

    // Act
    const closeButtons = screen.getAllByRole('button', { name: /close/i });
    await user.click(closeButtons[closeButtons.length - 1]); // Click the footer close button

    // Assert
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('should not render dialog when open is false', () => {
    // Arrange
    render(
      <Dialog open={false}>
        <DialogTrigger asChild>
          <Button>Open Dialog</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Test Dialog</DialogTitle>
        </DialogContent>
      </Dialog>
    );

    // Assert
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('should apply custom className to DialogContent', async () => {
    // Arrange
    render(
      <Dialog open>
        <DialogContent className="custom-dialog">
          <DialogTitle>Test Dialog</DialogTitle>
        </DialogContent>
      </Dialog>
    );

    // Act
    const dialog = screen.getByRole('dialog');

    // Assert
    expect(dialog).toHaveClass('custom-dialog');
  });
});

