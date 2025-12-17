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
import { RestaurantMenuItem } from '@/types';
import { useRestaurantMenu } from '@/hooks/useRestaurantMenu';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';

const menuItemSchema = z.object({
  name: z.string().min(1, 'Item name is required'),
  category: z.enum(['appetizer', 'main', 'dessert', 'beverage', 'salad', 'soup', 'side']),
  description: z.string().optional(),
  price: z.number().min(0, 'Price must be positive'),
  available: z.boolean(),
  preparationTime: z.number().optional(),
});

type MenuItemFormData = z.infer<typeof menuItemSchema>;

interface MenuItemFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  menuItem?: RestaurantMenuItem | null;
}

export function MenuItemFormDialog({ open, onOpenChange, menuItem }: MenuItemFormDialogProps) {
  const { createMenuItem, updateMenuItem, loading } = useRestaurantMenu();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<MenuItemFormData>({
    resolver: zodResolver(menuItemSchema),
    defaultValues: {
      name: '',
      category: 'main',
      description: '',
      price: 0,
      available: true,
      preparationTime: undefined,
    },
  });

  const available = useWatch({ control, name: 'available' });
  const category = useWatch({ control, name: 'category' });

  useEffect(() => {
    if (menuItem) {
      setValue('name', menuItem.name);
      setValue('category', menuItem.category);
      setValue('description', menuItem.description || '');
      setValue('price', menuItem.price);
      setValue('available', menuItem.available);
      setValue('preparationTime', menuItem.preparationTime);
    } else {
      reset();
    }
  }, [menuItem, setValue, reset]);

  const onSubmit = async (data: MenuItemFormData) => {
    try {
      if (menuItem) {
        await updateMenuItem(menuItem.id, data);
        toast.success('Menu item updated successfully');
      } else {
        await createMenuItem({
          ...data,
          hotelId: '',
        });
        toast.success('Menu item created successfully');
      }
      onOpenChange(false);
      reset();
    } catch (error) {
      console.error('Menu item error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast.error(menuItem ? `Failed to update menu item: ${errorMessage}` : `Failed to create menu item: ${errorMessage}`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{menuItem ? 'Edit Menu Item' : 'Add Menu Item'}</DialogTitle>
          <DialogDescription>
            {menuItem ? 'Update menu item' : 'Add a new item to the restaurant menu'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Item Name *</Label>
            <Input id="name" {...register('name')} disabled={loading} />
            {errors.name && <p className="text-sm text-red-500">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="category">Category *</Label>
            <Select value={category} onValueChange={(value) => setValue('category', value as string)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="appetizer">Appetizer</SelectItem>
                <SelectItem value="main">Main Course</SelectItem>
                <SelectItem value="dessert">Dessert</SelectItem>
                <SelectItem value="beverage">Beverage</SelectItem>
                <SelectItem value="salad">Salad</SelectItem>
                <SelectItem value="soup">Soup</SelectItem>
                <SelectItem value="side">Side</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="price">Price *</Label>
            <Input id="price" type="number" step="0.01" {...register('price', { valueAsNumber: true })} disabled={loading} />
            {errors.price && <p className="text-sm text-red-500">{errors.price.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="preparationTime">Preparation Time (minutes)</Label>
            <Input id="preparationTime" type="number" {...register('preparationTime', { valueAsNumber: true })} disabled={loading} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" rows={3} {...register('description')} disabled={loading} />
          </div>

          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="available"
              checked={available}
              onChange={(e) => setValue('available', e.target.checked)}
              className="rounded"
              disabled={loading}
            />
            <Label htmlFor="available" className="cursor-pointer">Available</Label>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {menuItem ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
