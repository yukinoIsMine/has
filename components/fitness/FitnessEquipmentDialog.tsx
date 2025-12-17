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
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FitnessEquipment, FitnessEquipmentStatus } from '@/types';
import { useFitnessEquipment } from '@/hooks/useFitnessEquipment';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

const equipmentSchema = z.object({
  name: z.string().min(1, 'Equipment name is required'),
  category: z.enum(['cardio', 'strength', 'flexibility', 'functional']),
  brand: z.string().optional(),
  model: z.string().optional(),
  status: z.enum(['available', 'in_use', 'maintenance', 'out_of_order']),
  location: z.string().optional(),
  notes: z.string().optional(),
});

type EquipmentFormData = z.infer<typeof equipmentSchema>;

interface FitnessEquipmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  equipment?: FitnessEquipment | null;
}

export function FitnessEquipmentDialog({ open, onOpenChange, equipment }: FitnessEquipmentDialogProps) {
  const { createEquipment, updateEquipment, loading } = useFitnessEquipment();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<EquipmentFormData>({
    resolver: zodResolver(equipmentSchema),
    defaultValues: {
      name: '',
      category: 'cardio',
      brand: '',
      model: '',
      status: 'available',
      location: '',
      notes: '',
    },
  });

  const category = useWatch({ control, name: 'category' });
  const status = useWatch({ control, name: 'status' });

  useEffect(() => {
    if (equipment) {
      setValue('name', equipment.name);
      setValue('category', equipment.category);
      setValue('brand', equipment.brand || '');
      setValue('model', equipment.model || '');
      setValue('status', equipment.status);
      setValue('location', equipment.location || '');
      setValue('notes', equipment.notes || '');
    } else {
      reset();
    }
  }, [equipment, setValue, reset]);

  const onSubmit = async (data: EquipmentFormData) => {
    try {
      if (equipment) {
        await updateEquipment(equipment.id, data);
        toast.success('Equipment updated successfully');
      } else {
        await createEquipment({
          ...data,
          hotelId: '', // Will be set by hook
        });
        toast.success('Equipment created successfully');
      }
      onOpenChange(false);
      reset();
    } catch {
      toast.error(equipment ? 'Failed to update equipment' : 'Failed to create equipment');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{equipment ? 'Edit Equipment' : 'Add New Equipment'}</DialogTitle>
          <DialogDescription>
            {equipment ? 'Update equipment information' : 'Add new fitness equipment to the gym'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Equipment Name *</Label>
            <Input
              id="name"
              placeholder="Treadmill, Dumbbells, etc."
              {...register('name')}
              disabled={loading}
            />
            {errors.name && (
              <p className="text-sm text-red-500">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="category">Category *</Label>
            <Select value={category} onValueChange={(value) => setValue('category', value as string)}>
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cardio">Cardio</SelectItem>
                <SelectItem value="strength">Strength</SelectItem>
                <SelectItem value="flexibility">Flexibility</SelectItem>
                <SelectItem value="functional">Functional</SelectItem>
              </SelectContent>
            </Select>
            {errors.category && (
              <p className="text-sm text-red-500">{errors.category.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="brand">Brand</Label>
              <Input
                id="brand"
                placeholder="Brand name"
                {...register('brand')}
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="model">Model</Label>
              <Input
                id="model"
                placeholder="Model number"
                {...register('model')}
                disabled={loading}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">Status *</Label>
            <Select value={status} onValueChange={(value) => setValue('status', value as FitnessEquipmentStatus)}>
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="available">Available</SelectItem>
                <SelectItem value="in_use">In Use</SelectItem>
                <SelectItem value="maintenance">Maintenance</SelectItem>
                <SelectItem value="out_of_order">Out of Order</SelectItem>
              </SelectContent>
            </Select>
            {errors.status && (
              <p className="text-sm text-red-500">{errors.status.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              placeholder="Main Floor, Upper Level, etc."
              {...register('location')}
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (Optional)</Label>
            <Textarea
              id="notes"
              placeholder="Additional notes..."
              rows={3}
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
              {equipment ? 'Update Equipment' : 'Create Equipment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
