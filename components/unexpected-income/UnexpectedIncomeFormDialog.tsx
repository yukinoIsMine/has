'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { UnexpectedIncome } from '@/types';
import { useUnexpectedIncome } from '@/hooks/useUnexpectedIncome';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

const unexpectedIncomeSchema = z.object({
  description: z.string().min(1, 'Description is required'),
  amount: z.number().min(0.01, 'Amount must be greater than 0'),
  date: z.string().min(1, 'Date is required'),
});

type UnexpectedIncomeFormData = z.infer<typeof unexpectedIncomeSchema>;

interface UnexpectedIncomeFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  income?: UnexpectedIncome | null;
}

export function UnexpectedIncomeFormDialog({ open, onOpenChange, income }: UnexpectedIncomeFormDialogProps) {
  const { createUnexpectedIncome, updateUnexpectedIncome, loading } = useUnexpectedIncome();
  const { user } = useAuth();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<UnexpectedIncomeFormData>({
    resolver: zodResolver(unexpectedIncomeSchema),
    defaultValues: {
      description: '',
      amount: 0,
      date: new Date().toISOString().split('T')[0],
    },
  });

  useEffect(() => {
    if (income) {
      setValue('description', income.description);
      setValue('amount', income.amount);
      setValue('date', income.date.toISOString().split('T')[0]);
    } else {
      reset({
        description: '',
        amount: 0,
        date: new Date().toISOString().split('T')[0],
      });
    }
  }, [income, setValue, reset]);

  const onSubmit = async (data: UnexpectedIncomeFormData) => {
    try {
      if (!user) {
        toast.error('You must be logged in to create unexpected income');
        return;
      }

      const incomeData = {
        ...data,
        date: new Date(data.date),
        hotelId: '', // Will be set by hook
        createdBy: user.uid,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      if (income) {
        await updateUnexpectedIncome(income.id, incomeData);
        toast.success('Unexpected income updated successfully');
      } else {
        await createUnexpectedIncome(incomeData);
        toast.success('Unexpected income created successfully');
      }
      onOpenChange(false);
      reset();
    } catch {
      toast.error(income ? 'Failed to update unexpected income' : 'Failed to create unexpected income');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{income ? 'Edit Unexpected Income' : 'Add New Unexpected Income'}</DialogTitle>
          <DialogDescription>
            {income ? 'Update unexpected income information' : 'Record a new unexpected income entry (e.g., selling water bottles)'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="description">Description *</Label>
            <Textarea
              id="description"
              placeholder="e.g., Sold water bottles to guests"
              {...register('description')}
              disabled={loading}
              rows={3}
            />
            {errors.description && (
              <p className="text-sm text-red-500">{errors.description.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Amount *</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                placeholder="0.00"
                {...register('amount', { valueAsNumber: true })}
                disabled={loading}
              />
              {errors.amount && (
                <p className="text-sm text-red-500">{errors.amount.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="date">Date *</Label>
              <Input
                id="date"
                type="date"
                {...register('date')}
                disabled={loading}
              />
              {errors.date && (
                <p className="text-sm text-red-500">{errors.date.message}</p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {income ? 'Update Income' : 'Create Income'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

