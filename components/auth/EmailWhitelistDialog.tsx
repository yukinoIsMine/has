'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuthorizedEmails } from '@/hooks/useAuthorizedEmails';
import { toast } from 'sonner';
import { Loader2, Mail, Plus, Trash2, Shield } from 'lucide-react';
import { useForm } from 'react-hook-form';

interface EmailWhitelistDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface EmailForm {
  email: string;
}

export function EmailWhitelistDialog({ open, onOpenChange }: EmailWhitelistDialogProps) {
  const { authorizedEmails, loading, addAuthorizedEmail, removeAuthorizedEmail } = useAuthorizedEmails();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EmailForm>();

  const onSubmit = async (data: EmailForm) => {
    setAdding(true);
    try {
      await addAuthorizedEmail(data.email);
      toast.success('Email added to authorized list');
      reset();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to add email';
      toast.error(errorMessage);
    } finally {
      setAdding(false);
    }
  };

  const handleRemove = async (id: string, email: string) => {
    if (!confirm(`Are you sure you want to remove ${email} from the authorized list?`)) {
      return;
    }

    setRemoving(id);
    try {
      await removeAuthorizedEmail(id);
      toast.success('Email removed from authorized list');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to remove email';
      toast.error(errorMessage);
    } finally {
      setRemoving(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Email Whitelist Management
          </DialogTitle>
          <DialogDescription>
            Manage the list of authorized email addresses that can register for new accounts. Only emails in this list can sign up.
          </DialogDescription>
        </DialogHeader>

        {/* Add Email Form */}
        <div className="border rounded-lg p-4 bg-gray-50">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Add Authorized Email</Label>
              <div className="flex gap-2">
                <Input
                  id="email"
                  type="email"
                  placeholder="user@example.com"
                  {...register('email', {
                    required: 'Email is required',
                    pattern: {
                      value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                      message: 'Invalid email address',
                    },
                  })}
                  disabled={adding}
                  className="flex-1"
                />
                <Button type="submit" disabled={adding}>
                  {adding ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Adding...
                    </>
                  ) : (
                    <>
                      <Plus className="mr-2 h-4 w-4" />
                      Add Email
                    </>
                  )}
                </Button>
              </div>
              {errors.email && (
                <p className="text-sm text-red-500">{errors.email.message}</p>
              )}
            </div>
          </form>
        </div>

        {/* Authorized Emails List */}
        {loading ? (
          <div className="py-12 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
            <p className="text-gray-600 mt-2">Loading authorized emails...</p>
          </div>
        ) : authorizedEmails.length === 0 ? (
          <div className="py-12 text-center border rounded-lg">
            <Mail className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Authorized Emails</h3>
            <p className="text-gray-600">
              No emails have been authorized yet. Add an email above to get started.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Summary */}
            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">{authorizedEmails.length}</div>
              <div className="text-sm text-gray-600">
                {authorizedEmails.length === 1 ? 'Authorized Email' : 'Authorized Emails'}
              </div>
            </div>

            {/* Emails Table */}
            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Email Address</TableHead>
                    <TableHead>Added By</TableHead>
                    <TableHead>Date Added</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {authorizedEmails.map((authorizedEmail) => (
                    <TableRow key={authorizedEmail.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Mail className="h-4 w-4 text-gray-400" />
                          <span className="font-medium">{authorizedEmail.email}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-gray-600">
                          {authorizedEmail.addedByName || 'Unknown'}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-gray-600">
                          {authorizedEmail.createdAt.toLocaleDateString()}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemove(authorizedEmail.id, authorizedEmail.email)}
                          disabled={removing === authorizedEmail.id}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          {removing === authorizedEmail.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              <Trash2 className="h-4 w-4 mr-1" />
                              Remove
                            </>
                          )}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
