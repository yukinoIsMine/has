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
import { RestaurantTable, TableStatus } from '@/types';
import { useRestaurantTables } from '@/hooks/useRestaurantTables';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

const tableSchema = z.object({
  tableNumber: z.string().min(1, 'Table number is required'),
  capacity: z.number().min(1, 'Capacity must be at least 1'),
  location: z.string().optional(),
  status: z.enum(['available', 'reserved', 'occupied', 'out_of_service']),
  notes: z.string().optional(),
});

type TableFormData = z.infer<typeof tableSchema>;

interface TableFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  table?: RestaurantTable | null;
}

export function TableFormDialog({ open, onOpenChange, table }: TableFormDialogProps) {
  const { createTable, updateTable, loading } = useRestaurantTables();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<TableFormData>({
    resolver: zodResolver(tableSchema),
    defaultValues: {
      tableNumber: '',
      capacity: 2,
      location: '',
      status: 'available',
      notes: '',
    },
  });

  const status = useWatch({ control, name: 'status' });

  useEffect(() => {
    if (table) {
      setValue('tableNumber', table.tableNumber);
      setValue('capacity', table.capacity);
      setValue('location', table.location || '');
      setValue('status', table.status);
      setValue('notes', table.notes || '');
    } else {
      reset();
    }
  }, [table, setValue, reset]);

  const onSubmit = async (data: TableFormData) => {
    try {
      if (table) {
        await updateTable(table.id, data);
        toast.success('Table updated successfully');
      } else {
        await createTable({
          ...data,
          hotelId: '',
        });
        toast.success('Table created successfully');
      }
      onOpenChange(false);
      reset();
    } catch {
      toast.error(table ? 'Failed to update table' : 'Failed to create table');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{table ? 'Edit Table' : 'Add New Table'}</DialogTitle>
          <DialogDescription>
            {table ? 'Update table information' : 'Add a new table to the restaurant'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="tableNumber">Table Number *</Label>
            <Input
              id="tableNumber"
              placeholder="Table 1, T-12, etc."
              {...register('tableNumber')}
              disabled={loading}
            />
            {errors.tableNumber && (
              <p className="text-sm text-red-500">{errors.tableNumber.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="capacity">Capacity *</Label>
            <Input
              id="capacity"
              type="number"
              min="1"
              placeholder="2"
              {...register('capacity', { valueAsNumber: true })}
              disabled={loading}
            />
            {errors.capacity && (
              <p className="text-sm text-red-500">{errors.capacity.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              placeholder="Window, Patio, Main Dining, etc."
              {...register('location')}
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">Status *</Label>
            <Select value={status} onValueChange={(value) => setValue('status', value as TableStatus)}>
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="available">Available</SelectItem>
                <SelectItem value="reserved">Reserved</SelectItem>
                <SelectItem value="occupied">Occupied</SelectItem>
                <SelectItem value="out_of_service">Out of Service</SelectItem>
              </SelectContent>
            </Select>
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
              {table ? 'Update Table' : 'Create Table'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
