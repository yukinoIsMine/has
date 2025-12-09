'use client';

import { useState, useEffect } from 'react';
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
import { Room, RoomAmenity, AmenityType, AmenityCondition } from '@/types';
import { useRooms } from '@/hooks/useRooms';
import { toast } from 'sonner';
import { Loader2, Plus, Minus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface AmenitiesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  room: Room | null;
}

const amenityTypeLabels: Record<AmenityType, string> = {
  towels: 'Towels',
  bed_linens: 'Bed Linens',
  toiletries: 'Toiletries',
  pillows: 'Pillows',
  blankets: 'Blankets',
};

const conditionColors: Record<AmenityCondition, string> = {
  good: 'bg-green-100 text-green-800 border-green-200',
  worn: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  needs_replacement: 'bg-red-100 text-red-800 border-red-200',
};

const defaultAmenities: RoomAmenity[] = [
  { amenityType: 'towels', quantity: 4, condition: 'good' },
  { amenityType: 'bed_linens', quantity: 1, condition: 'good' },
  { amenityType: 'toiletries', quantity: 1, condition: 'good' },
  { amenityType: 'pillows', quantity: 4, condition: 'good' },
  { amenityType: 'blankets', quantity: 2, condition: 'good' },
];

export function AmenitiesDialog({ open, onOpenChange, room }: AmenitiesDialogProps) {
  const { updateAmenities } = useRooms();
  const [loading, setLoading] = useState(false);
  const [amenities, setAmenities] = useState<RoomAmenity[]>([]);

  useEffect(() => {
    if (room) {
      // If room has amenities, use them; otherwise use defaults
      if (room.amenities && room.amenities.length > 0) {
        setAmenities(room.amenities);
      } else {
        setAmenities(defaultAmenities);
      }
    }
  }, [room]);

  const updateAmenity = (
    amenityType: AmenityType,
    field: 'quantity' | 'condition',
    value: number | AmenityCondition
  ) => {
    setAmenities(prev =>
      prev.map(amenity =>
        amenity.amenityType === amenityType
          ? { ...amenity, [field]: value }
          : amenity
      )
    );
  };

  const adjustQuantity = (amenityType: AmenityType, delta: number) => {
    setAmenities(prev =>
      prev.map(amenity =>
        amenity.amenityType === amenityType
          ? { ...amenity, quantity: Math.max(0, amenity.quantity + delta) }
          : amenity
      )
    );
  };

  const handleSave = async () => {
    if (!room) return;

    setLoading(true);
    try {
      await updateAmenities(room.id, amenities);
      toast.success('Amenities updated successfully');
      onOpenChange(false);
    } catch (error) {
      toast.error('Failed to update amenities');
    } finally {
      setLoading(false);
    }
  };

  const needsAttention = amenities.some(
    a => a.condition === 'needs_replacement' || a.quantity === 0
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0">
        <DialogHeader className="px-6 pt-6 pb-4 flex-shrink-0">
          <DialogTitle>Room Amenities - Room {room?.number}</DialogTitle>
          <DialogDescription>
            Manage and track room amenities inventory and condition
          </DialogDescription>
        </DialogHeader>

        {needsAttention && (
          <div className="px-6 pb-4 flex-shrink-0">
            <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
              <p className="text-sm text-yellow-800 font-medium">
                ⚠️ Some amenities need attention or replacement
              </p>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto min-h-0 px-6">
          <div className="space-y-4 pb-4">
            {amenities.map((amenity) => (
              <div
                key={amenity.amenityType}
                className="border rounded-lg p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-lg">
                    {amenityTypeLabels[amenity.amenityType]}
                  </h4>
                  <Badge
                    className={conditionColors[amenity.condition]}
                    variant="outline"
                  >
                    {amenity.condition.replace('_', ' ')}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Quantity Control */}
                  <div className="space-y-2">
                    <Label>Quantity</Label>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => adjustQuantity(amenity.amenityType, -1)}
                        disabled={amenity.quantity === 0}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <Input
                        type="number"
                        value={amenity.quantity}
                        onChange={(e) =>
                          updateAmenity(
                            amenity.amenityType,
                            'quantity',
                            parseInt(e.target.value) || 0
                          )
                        }
                        className="w-20 text-center"
                        min="0"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => adjustQuantity(amenity.amenityType, 1)}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Condition Select */}
                  <div className="space-y-2">
                    <Label>Condition</Label>
                    <Select
                      value={amenity.condition}
                      onValueChange={(value) =>
                        updateAmenity(
                          amenity.amenityType,
                          'condition',
                          value as AmenityCondition
                        )
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="good">Good</SelectItem>
                        <SelectItem value="worn">Worn</SelectItem>
                        <SelectItem value="needs_replacement">
                          Needs Replacement
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Warnings */}
                {amenity.quantity === 0 && (
                  <div className="text-sm text-red-600 bg-red-50 p-2 rounded">
                    ⚠️ Out of stock - restock immediately
                  </div>
                )}
                {amenity.condition === 'needs_replacement' && (
                  <div className="text-sm text-orange-600 bg-orange-50 p-2 rounded">
                    ⚠️ Replacement required
                  </div>
                )}
                {amenity.condition === 'worn' && (
                  <div className="text-sm text-yellow-600 bg-yellow-50 p-2 rounded">
                    ⚠️ Monitor condition - may need replacement soon
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <DialogFooter className="px-6 pb-6 pt-4 flex-shrink-0 border-t">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


