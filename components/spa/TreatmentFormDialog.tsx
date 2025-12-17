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
import { Checkbox } from '@/components/ui/checkbox';
import { SpaTreatment, SpaTreatmentCategory } from '@/types';
import { useSpaTreatments } from '@/hooks/useSpaTreatments';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

const treatmentSchema = z.object({
  name: z.string().min(2, 'Treatment name is required'),
  category: z.enum(['massage', 'facial', 'body_treatment', 'nail_care', 'hair_service', 'wellness', 'package']),
  description: z.string().optional(),
  duration: z.number().min(1, 'Duration must be at least 1 minute'),
  price: z.number().min(0, 'Price must be positive'),
  isPackage: z.boolean().default(false),
  packageTreatments: z.array(z.string()).optional(),
  imageUrl: z.string().url('Invalid URL').optional().or(z.literal('')),
  isActive: z.boolean().default(true),
});

type TreatmentFormData = z.infer<typeof treatmentSchema>;

interface TreatmentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  treatment?: SpaTreatment | null;
}

export function TreatmentFormDialog({ open, onOpenChange, treatment }: TreatmentFormDialogProps) {
  const { createTreatment, updateTreatment, treatments, loading } = useSpaTreatments();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<TreatmentFormData>({
    resolver: zodResolver(treatmentSchema),
    defaultValues: {
      name: '',
      category: 'massage',
      description: '',
      duration: 60,
      price: 0,
      isPackage: false,
      packageTreatments: [],
      imageUrl: '',
      isActive: true,
    },
  });

  const isPackage = useWatch({ control, name: 'isPackage' });
  const category = useWatch({ control, name: 'category' });
  const packageTreatments = useWatch({ control, name: 'packageTreatments' }) || [];
  const isActive = useWatch({ control, name: 'isActive' });

  useEffect(() => {
    if (open) {
      if (treatment) {
        setValue('name', treatment.name);
        setValue('category', treatment.category);
        setValue('description', treatment.description || '');
        setValue('duration', treatment.duration);
        setValue('price', treatment.price);
        setValue('isPackage', treatment.isPackage);
        setValue('packageTreatments', treatment.packageTreatments || []);
        setValue('imageUrl', treatment.imageUrl || '');
        setValue('isActive', treatment.isActive);
      } else {
        reset();
      }
    }
  }, [open, treatment, setValue, reset]);

  const onSubmit = async (data: TreatmentFormData) => {
    try {
      // Build treatment data object
      const treatmentDataRaw: Record<string, unknown> = {
        hotelId: '', // Will be set by hook
        name: data.name,
        category: data.category,
        duration: data.duration,
        price: data.price,
        isPackage: data.isPackage,
        isActive: data.isActive,
      };

      // Only add optional fields if they have values (Firestore doesn't accept undefined)
      if (data.description && data.description.trim()) {
        treatmentDataRaw.description = data.description.trim();
      }

      if (data.isPackage && data.packageTreatments && data.packageTreatments.length > 0) {
        treatmentDataRaw.packageTreatments = data.packageTreatments;
      }

      if (data.imageUrl && data.imageUrl.trim()) {
        treatmentDataRaw.imageUrl = data.imageUrl.trim();
      }

      const treatmentData = treatmentDataRaw as Omit<SpaTreatment, 'id' | 'createdAt' | 'updatedAt'>;

      if (treatment) {
        await updateTreatment(treatment.id, treatmentData);
        toast.success('Treatment updated successfully');
      } else {
        await createTreatment(treatmentData);
        toast.success('Treatment created successfully');
      }

      onOpenChange(false);
      reset();
    } catch (err) {
      toast.error(treatment ? 'Failed to update treatment' : 'Failed to create treatment');
      console.error(err);
    }
  };

  // Get available treatments for package selection (exclude current treatment if editing)
  const availableTreatments = treatments.filter(t => 
    t.id !== treatment?.id && t.isActive && !t.isPackage
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{treatment ? 'Edit Treatment' : 'New Treatment'}</DialogTitle>
          <DialogDescription>
            {treatment ? 'Update treatment details' : 'Create a new spa treatment'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((data) => onSubmit(data as unknown as TreatmentFormData))} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Treatment Name *</Label>
              <Input
                id="name"
                {...register('name')}
                placeholder="e.g., Swedish Massage"
              />
              {errors.name && (
                <p className="text-sm text-red-500">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">Category *</Label>
              <Select
                value={category}
                onValueChange={(value) => setValue('category', value as SpaTreatmentCategory)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="massage">Massage</SelectItem>
                  <SelectItem value="facial">Facial</SelectItem>
                  <SelectItem value="body_treatment">Body Treatment</SelectItem>
                  <SelectItem value="nail_care">Nail Care</SelectItem>
                  <SelectItem value="hair_service">Hair Service</SelectItem>
                  <SelectItem value="wellness">Wellness</SelectItem>
                  <SelectItem value="package">Package</SelectItem>
                </SelectContent>
              </Select>
              {errors.category && (
                <p className="text-sm text-red-500">{errors.category.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              {...register('description')}
              placeholder="Treatment description..."
              rows={3}
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="duration">Duration (minutes) *</Label>
              <Input
                id="duration"
                type="number"
                min="1"
                {...register('duration', { valueAsNumber: true })}
              />
              {errors.duration && (
                <p className="text-sm text-red-500">{errors.duration.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="price">Price *</Label>
              <Input
                id="price"
                type="number"
                step="0.01"
                min="0"
                {...register('price', { valueAsNumber: true })}
              />
              {errors.price && (
                <p className="text-sm text-red-500">{errors.price.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="imageUrl">Image URL</Label>
              <Input
                id="imageUrl"
                type="url"
                {...register('imageUrl')}
                placeholder="https://..."
              />
              {errors.imageUrl && (
                <p className="text-sm text-red-500">{errors.imageUrl.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="isPackage"
                checked={isPackage}
                onCheckedChange={(checked) => setValue('isPackage', checked as boolean)}
              />
              <Label htmlFor="isPackage" className="font-normal cursor-pointer">
                This is a package treatment
              </Label>
            </div>
            {isPackage && (
              <p className="text-xs text-gray-500">
                Package treatments can include multiple individual treatments
              </p>
            )}
          </div>

          {isPackage && availableTreatments.length > 0 && (
            <div className="space-y-2">
              <Label>Package Treatments</Label>
              <div className="space-y-2 max-h-40 overflow-y-auto border rounded-lg p-3">
                {availableTreatments.map((t) => {
                  const isSelected = packageTreatments.includes(t.id);
                  return (
                    <div key={t.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={`package-${t.id}`}
                        checked={isSelected}
                        onCheckedChange={(checked) => {
                          const current = packageTreatments;
                          if (checked) {
                            setValue('packageTreatments', [...current, t.id]);
                          } else {
                            setValue('packageTreatments', current.filter(id => id !== t.id));
                          }
                        }}
                      />
                      <Label 
                        htmlFor={`package-${t.id}`} 
                        className="font-normal cursor-pointer flex-1"
                      >
                        {t.name} - {formatCurrency(t.price)} ({t.duration} min)
                      </Label>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="isActive"
                checked={isActive}
                onCheckedChange={(checked) => setValue('isActive', checked as boolean)}
              />
              <Label htmlFor="isActive" className="font-normal cursor-pointer">
                Active (available for booking)
              </Label>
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
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {treatment ? 'Updating...' : 'Creating...'}
                </>
              ) : (
                treatment ? 'Update Treatment' : 'Create Treatment'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
