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
import { PoolMaintenance, PoolMaintenanceType } from '@/types';
import { usePoolMaintenance } from '@/hooks/usePoolMaintenance';
import { usePools } from '@/hooks/usePools';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';

const maintenanceSchema = z.object({
  poolId: z.string().min(1, 'Pool is required'),
  maintenanceType: z.enum(['cleaning', 'chemical_treatment', 'equipment_check', 'safety_inspection']),
  chlorineLevel: z.number().optional(),
  pHLevel: z.number().optional(),
  waterTemperature: z.number().optional(),
  notes: z.string().optional(),
  maintenanceDate: z.string().min(1, 'Maintenance date is required'),
});

type MaintenanceFormData = z.infer<typeof maintenanceSchema>;

interface PoolMaintenanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  maintenance?: PoolMaintenance | null;
  poolId?: string;
}

export function PoolMaintenanceDialog({ open, onOpenChange, maintenance, poolId: defaultPoolId }: PoolMaintenanceDialogProps) {
  const { createMaintenance, loading } = usePoolMaintenance();
  const { pools } = usePools();
  const { user } = useAuthStore();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors },
  } = useForm<MaintenanceFormData>({
    resolver: zodResolver(maintenanceSchema),
    defaultValues: {
      poolId: defaultPoolId || '',
      maintenanceType: 'cleaning',
      chlorineLevel: undefined,
      pHLevel: undefined,
      waterTemperature: undefined,
      notes: '',
      maintenanceDate: new Date().toISOString().split('T')[0],
    },
  });

  const maintenanceType = useWatch({ control, name: 'maintenanceType' });
  const poolId = useWatch({ control, name: 'poolId' });

  useEffect(() => {
    if (maintenance) {
      setValue('poolId', maintenance.poolId);
      setValue('maintenanceType', maintenance.maintenanceType);
      setValue('chlorineLevel', maintenance.chlorineLevel);
      setValue('pHLevel', maintenance.pHLevel);
      setValue('waterTemperature', maintenance.waterTemperature);
      setValue('notes', maintenance.notes || '');
      setValue('maintenanceDate', new Date(maintenance.maintenanceDate).toISOString().split('T')[0]);
    } else if (defaultPoolId) {
      setValue('poolId', defaultPoolId);
    }
  }, [maintenance, defaultPoolId, setValue]);

  const onSubmit = async (data: MaintenanceFormData) => {
    try {
      await createMaintenance({
        ...data,
        hotelId: '',
        poolId: data.poolId,
        maintenanceType: data.maintenanceType,
        performedBy: user?.uid || '',
        performedByName: user?.name,
        maintenanceDate: new Date(data.maintenanceDate),
      });
      toast.success('Maintenance record created successfully');
      onOpenChange(false);
      reset();
    } catch {
      toast.error('Failed to create maintenance record');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Log Pool Maintenance</DialogTitle>
          <DialogDescription>
            Record maintenance activities for the pool
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="poolId">Pool *</Label>
            <Select value={poolId} onValueChange={(value) => setValue('poolId', value)} disabled={!!maintenance || !!defaultPoolId}>
              <SelectTrigger>
                <SelectValue placeholder="Select pool" />
              </SelectTrigger>
              <SelectContent>
                {pools.map((pool) => (
                  <SelectItem key={pool.id} value={pool.id}>
                    {pool.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.poolId && (
              <p className="text-sm text-red-500">{errors.poolId.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="maintenanceType">Maintenance Type *</Label>
            <Select value={maintenanceType} onValueChange={(value) => setValue('maintenanceType', value as PoolMaintenanceType)}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cleaning">Cleaning</SelectItem>
                <SelectItem value="chemical_treatment">Chemical Treatment</SelectItem>
                <SelectItem value="equipment_check">Equipment Check</SelectItem>
                <SelectItem value="safety_inspection">Safety Inspection</SelectItem>
              </SelectContent>
            </Select>
            {errors.maintenanceType && (
              <p className="text-sm text-red-500">{errors.maintenanceType.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="maintenanceDate">Maintenance Date *</Label>
            <Input
              id="maintenanceDate"
              type="date"
              {...register('maintenanceDate')}
              disabled={loading}
            />
            {errors.maintenanceDate && (
              <p className="text-sm text-red-500">{errors.maintenanceDate.message}</p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="chlorineLevel">Chlorine (ppm)</Label>
              <Input
                id="chlorineLevel"
                type="number"
                step="0.1"
                placeholder="2.0"
                {...register('chlorineLevel', { valueAsNumber: true })}
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="pHLevel">pH Level</Label>
              <Input
                id="pHLevel"
                type="number"
                step="0.1"
                placeholder="7.4"
                {...register('pHLevel', { valueAsNumber: true })}
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="waterTemperature">Temp (°C)</Label>
              <Input
                id="waterTemperature"
                type="number"
                step="0.1"
                placeholder="28"
                {...register('waterTemperature', { valueAsNumber: true })}
                disabled={loading}
              />
            </div>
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
              Log Maintenance
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
