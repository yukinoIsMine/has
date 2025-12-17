'use client';

import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FitnessMember, PaymentMethod } from '@/types';
import { useFitnessMembers } from '@/hooks/useFitnessMembers';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';

const memberSchema = z.object({
  memberName: z.string().min(1, 'Member name is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().optional(),
  membershipStartDate: z.string().min(1, 'Start date is required'),
  membershipEndDate: z.string().min(1, 'End date is required'),
  membershipPrice: z.number().min(0.01, 'Price must be greater than 0'),
  paymentMethod: z.enum(['cash', 'card', 'charge_to_room']),
  notes: z.string().optional(),
}).refine((data) => {
  if (data.membershipStartDate && data.membershipEndDate) {
    return new Date(data.membershipEndDate) > new Date(data.membershipStartDate);
  }
  return true;
}, {
  message: 'End date must be after start date',
  path: ['membershipEndDate'],
});

type MemberFormData = z.infer<typeof memberSchema>;

interface FitnessMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member?: FitnessMember | null;
}

export function FitnessMemberDialog({ open, onOpenChange, member }: FitnessMemberDialogProps) {
  const { createMember, updateMember, loading } = useFitnessMembers();
  const { user } = useAuthStore();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<MemberFormData>({
    resolver: zodResolver(memberSchema),
    defaultValues: {
      memberName: '',
      email: '',
      phone: '',
      membershipStartDate: '',
      membershipEndDate: '',
      membershipPrice: 0,
      paymentMethod: 'cash',
      notes: '',
    },
  });

  const paymentMethod = useWatch({ control, name: 'paymentMethod' });

  useEffect(() => {
    if (member) {
      setValue('memberName', member.memberName);
      setValue('email', member.email || '');
      setValue('phone', member.phone || '');
      setValue('membershipStartDate', member.membershipStartDate.toISOString().split('T')[0]);
      setValue('membershipEndDate', member.membershipEndDate.toISOString().split('T')[0]);
      setValue('membershipPrice', member.membershipPrice);
      setValue('paymentMethod', member.paymentMethod);
      setValue('notes', member.notes || '');
    } else {
      reset();
    }
  }, [member, setValue, reset]);

  const onSubmit = async (data: MemberFormData) => {
    try {
      // Validate dates
      const startDate = new Date(data.membershipStartDate);
      const endDate = new Date(data.membershipEndDate);
      
      if (isNaN(startDate.getTime())) {
        toast.error('Invalid start date');
        return;
      }
      if (isNaN(endDate.getTime())) {
        toast.error('Invalid end date');
        return;
      }
      if (endDate <= startDate) {
        toast.error('End date must be after start date');
        return;
      }

      if (!user?.uid) {
        toast.error('User not authenticated');
        return;
      }

      const memberData = {
        hotelId: '', // Will be set by hook
        memberName: data.memberName,
        email: data.email || undefined,
        phone: data.phone || undefined,
        membershipStartDate: startDate,
        membershipEndDate: endDate,
        membershipPrice: data.membershipPrice,
        paymentMethod: data.paymentMethod as PaymentMethod,
        isActive: endDate >= new Date(),
        notes: data.notes || undefined,
        createdBy: user.uid,
      };

      if (member) {
        await updateMember(member.id, memberData);
        toast.success('Member updated successfully');
      } else {
        await createMember(memberData);
        toast.success('Member created successfully');
      }
      onOpenChange(false);
      reset();
    } catch (error) {
      console.error('Error creating/updating member:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast.error(member ? `Failed to update member: ${errorMessage}` : `Failed to create member: ${errorMessage}`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {member ? 'Edit Member' : 'Add Member'}
          </DialogTitle>
          <DialogDescription>
            {member ? 'Update member information' : 'Create a new fitness center member'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="memberName">Member Name *</Label>
            <Input
              id="memberName"
              placeholder="Member name"
              {...register('memberName')}
              disabled={loading}
            />
            {errors.memberName && (
              <p className="text-sm text-red-500">{errors.memberName.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="email@example.com"
              {...register('email')}
              disabled={loading}
            />
            {errors.email && (
              <p className="text-sm text-red-500">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              placeholder="Phone number"
              {...register('phone')}
              disabled={loading}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="membershipStartDate">Start Date *</Label>
              <Input
                id="membershipStartDate"
                type="date"
                {...register('membershipStartDate')}
                disabled={loading}
              />
              {errors.membershipStartDate && (
                <p className="text-sm text-red-500">{errors.membershipStartDate.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="membershipEndDate">End Date *</Label>
              <Input
                id="membershipEndDate"
                type="date"
                {...register('membershipEndDate')}
                disabled={loading}
              />
              {errors.membershipEndDate && (
                <p className="text-sm text-red-500">{errors.membershipEndDate.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="membershipPrice">Membership Price *</Label>
            <Input
              id="membershipPrice"
              type="number"
              step="0.01"
              placeholder="0.00"
              {...register('membershipPrice', { valueAsNumber: true })}
              disabled={loading}
            />
            {errors.membershipPrice && (
              <p className="text-sm text-red-500">{errors.membershipPrice.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="paymentMethod">Payment Method *</Label>
            <Select value={paymentMethod} onValueChange={(value) => setValue('paymentMethod', value as PaymentMethod)}>
              <SelectTrigger>
                <SelectValue placeholder="Select payment method" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="card">Card</SelectItem>
              </SelectContent>
            </Select>
            {errors.paymentMethod && (
              <p className="text-sm text-red-500">{errors.paymentMethod.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Input
              id="notes"
              placeholder="Additional notes"
              {...register('notes')}
              disabled={loading}
            />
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
              {member ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
