'use client';

import { useEffect, useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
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
import { PurchaseRequisition, PurchaseRequisitionItem } from '@/types';
import { usePurchaseRequisitions } from '@/hooks/usePurchaseRequisitions';
import { useInventory } from '@/hooks/useInventory';
import { useAuthStore } from '@/stores/authStore';
import { toast } from 'sonner';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

const requisitionSchema = z.object({
  items: z.array(z.object({
    productId: z.string().min(1, 'Product is required'),
    productName: z.string(),
    quantity: z.number().min(1, 'Quantity must be at least 1'),
    unit: z.string().min(1, 'Unit is required'),
    lastOrderPrice: z.number().min(0).optional(),
    estimatedCost: z.number().min(0).optional(),
    justification: z.string().min(1, 'Justification is required'),
  })).min(1, 'At least one item is required'),
  departmentHead: z.string().min(1, 'Department head is required'),
  justification: z.string().min(1, 'Overall justification is required'),
});

type RequisitionFormData = z.infer<typeof requisitionSchema>;

interface RequisitionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  requisition?: PurchaseRequisition | null;
  onSuccess?: () => void;
}

export function RequisitionFormDialog({ open, onOpenChange, requisition, onSuccess }: RequisitionFormDialogProps) {
  const { createRequisition, updateRequisition, submitRequisition, loading } = usePurchaseRequisitions();
  const { products } = useInventory();
  const { user } = useAuthStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<RequisitionFormData>({
    resolver: zodResolver(requisitionSchema),
    defaultValues: {
      items: [],
      departmentHead: user?.uid || '',
      justification: '',
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  const watchedItems = watch('items');
  const totalEstimatedCost = watchedItems.reduce(
    (sum, item) => sum + (item.estimatedCost || item.lastOrderPrice || 0) * item.quantity,
    0
  );

  useEffect(() => {
    if (requisition) {
      setValue('items', requisition.items);
      setValue('departmentHead', requisition.departmentHead);
      setValue('justification', requisition.justification);
    } else {
      reset({
        items: [],
        departmentHead: user?.uid || '',
        justification: '',
      });
    }
  }, [requisition, setValue, reset, user]);

  const addItem = () => {
    append({
      productId: '',
      productName: '',
      quantity: 1,
      unit: 'units',
      lastOrderPrice: undefined,
      estimatedCost: undefined,
      justification: '',
    });
  };

  const handleProductSelect = (index: number, productId: string) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      setValue(`items.${index}.productId`, product.id);
      setValue(`items.${index}.productName`, product.name);
      setValue(`items.${index}.lastOrderPrice`, product.cost);
      setValue(`items.${index}.estimatedCost`, product.cost);
    }
  };

  const onSubmit = async (data: RequisitionFormData) => {
    try {
      setIsSubmitting(true);
      const items: PurchaseRequisitionItem[] = data.items.map(item => ({
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unit: item.unit,
        lastOrderPrice: item.lastOrderPrice,
        estimatedCost: item.estimatedCost,
        justification: item.justification,
      }));

      if (requisition) {
        await updateRequisition(requisition.id, {
          items,
          departmentHead: data.departmentHead,
          justification: data.justification,
        });
        toast.success('Requisition updated successfully');
      } else {
        const totalEstimatedCost = items.reduce((sum, item) => sum + (item.estimatedCost || 0), 0);
        await createRequisition({
          items,
          departmentHead: data.departmentHead,
          justification: data.justification,
          totalEstimatedCost,
        });
        toast.success('Requisition created successfully');
      }
      onOpenChange(false);
      reset();
      onSuccess?.();
    } catch {
      toast.error(requisition ? 'Failed to update requisition' : 'Failed to create requisition');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitForApproval = async (data: RequisitionFormData) => {
    try {
      setIsSubmitting(true);
      if (!requisition) {
        // Create first, then submit
        const items: PurchaseRequisitionItem[] = data.items.map(item => ({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unit: item.unit,
          lastOrderPrice: item.lastOrderPrice,
          estimatedCost: item.estimatedCost,
          justification: item.justification,
        }));

        const totalEstimatedCost = items.reduce((sum, item) => sum + (item.estimatedCost || 0), 0);
        const id = await createRequisition({
          items,
          departmentHead: data.departmentHead,
          justification: data.justification,
          totalEstimatedCost,
        });
        await submitRequisition(id);
      } else {
        await updateRequisition(requisition.id, {
          items: data.items.map(item => ({
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            unit: item.unit,
            lastOrderPrice: item.lastOrderPrice,
            estimatedCost: item.estimatedCost,
            justification: item.justification,
          })),
          departmentHead: data.departmentHead,
          justification: data.justification,
        });
        await submitRequisition(requisition.id);
      }
      toast.success('Requisition submitted for approval');
      onOpenChange(false);
      reset();
      onSuccess?.();
    } catch {
      toast.error('Failed to submit requisition');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{requisition ? 'Edit Purchase Requisition' : 'Create Purchase Requisition'}</DialogTitle>
          <DialogDescription>
            {requisition ? 'Update purchase requisition details' : 'Create a new purchase requisition with items and justification'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((data) => onSubmit(data))} className="space-y-6">
          <div className="space-y-2">
            <Label>Items *</Label>
            <div className="space-y-4">
              {fields.map((field, index) => (
                <div key={field.id} className="border rounded-lg p-4 space-y-4">
                  <div className="flex items-start justify-between">
                    <h4 className="font-medium">Item {index + 1}</h4>
                    {fields.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => remove(index)}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Product *</Label>
                      <Select
                        value={watchedItems[index]?.productId || ''}
                        onValueChange={(value) => handleProductSelect(index, value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select product" />
                        </SelectTrigger>
                        <SelectContent>
                          {products.map((product) => (
                            <SelectItem key={product.id} value={product.id}>
                              {product.name} (Stock: {product.stock})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {errors.items?.[index]?.productId && (
                        <p className="text-sm text-red-500">{errors.items[index]?.productId?.message}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label>Quantity *</Label>
                      <Input
                        type="number"
                        min="1"
                        {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                      />
                      {errors.items?.[index]?.quantity && (
                        <p className="text-sm text-red-500">{errors.items[index]?.quantity?.message}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Last Order Price</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        {...register(`items.${index}.lastOrderPrice`, { valueAsNumber: true })}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Estimated Cost</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        {...register(`items.${index}.estimatedCost`, { valueAsNumber: true })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Justification *</Label>
                    <Textarea
                      placeholder="Why is this item needed?"
                      rows={2}
                      {...register(`items.${index}.justification`)}
                    />
                    {errors.items?.[index]?.justification && (
                      <p className="text-sm text-red-500">{errors.items[index]?.justification?.message}</p>
                    )}
                  </div>
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                onClick={addItem}
                className="w-full"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Item
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="departmentHead">Department Head *</Label>
            <Input
              id="departmentHead"
              value={user?.name || ''}
              disabled
            />
            <p className="text-xs text-gray-500">Current user</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="justification">Overall Justification *</Label>
            <Textarea
              id="justification"
              placeholder="Provide overall justification for this requisition..."
              rows={4}
              {...register('justification')}
            />
            {errors.justification && (
              <p className="text-sm text-red-500">{errors.justification.message}</p>
            )}
          </div>

          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="flex justify-between items-center">
              <span className="font-medium">Total Estimated Cost:</span>
              <span className="text-lg font-bold">{formatCurrency(totalEstimatedCost)}</span>
            </div>
          </div>

          <DialogFooter className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting || loading}
            >
              Cancel
            </Button>
            {!requisition && (
              <Button
                type="button"
                variant="default"
                onClick={handleSubmit((data) => handleSubmitForApproval(data as unknown as RequisitionFormData))}
                disabled={isSubmitting || loading}
              >
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save & Submit for Approval
              </Button>
            )}
            <Button type="submit" disabled={isSubmitting || loading}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {requisition ? 'Update Requisition' : 'Save Draft'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

