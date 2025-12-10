'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { StockAlert, StockAlertStatus, StockAlertType } from '@/types';
import { useStockAlerts } from '@/hooks/useStockAlerts';
import { toast } from 'sonner';
import { Loader2, AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface StockAlertDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  alert: StockAlert | null;
  onResolve?: () => void;
}

export function StockAlertDialog({ open, onOpenChange, alert, onResolve }: StockAlertDialogProps) {
  const { acknowledgeAlert, resolveAlert, deleteAlert, loading } = useStockAlerts();
  const [notes, setNotes] = useState('');

  if (!alert) return null;

  const handleAcknowledge = async () => {
    try {
      await acknowledgeAlert(alert.id);
      toast.success('Alert acknowledged');
      onOpenChange(false);
    } catch {
      toast.error('Failed to acknowledge alert');
    }
  };

  const handleResolve = async () => {
    try {
      await resolveAlert(alert.id);
      toast.success('Alert resolved');
      onResolve?.();
      onOpenChange(false);
    } catch {
      toast.error('Failed to resolve alert');
    }
  };

  const handleDelete = async () => {
    try {
      await deleteAlert(alert.id);
      toast.success('Alert deleted');
      onOpenChange(false);
    } catch {
      toast.error('Failed to delete alert');
    }
  };

  const getStatusBadge = (status: StockAlertStatus) => {
    switch (status) {
      case 'active':
        return <Badge variant="destructive">Active</Badge>;
      case 'acknowledged':
        return <Badge variant="default">Acknowledged</Badge>;
      case 'resolved':
        return <Badge variant="outline" className="bg-green-50 text-green-700">Resolved</Badge>;
      default:
        return null;
    }
  };

  const getTypeBadge = (type: StockAlertType) => {
    return type === 'automated' ? (
      <Badge variant="secondary">Automated</Badge>
    ) : (
      <Badge variant="outline">Manual</Badge>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-yellow-600" />
            Stock Alert
          </DialogTitle>
          <DialogDescription>
            View and manage stock alert details
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex gap-2">
              {getStatusBadge(alert.status)}
              {getTypeBadge(alert.alertType)}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Product</Label>
            <p className="text-sm font-medium">{alert.productName}</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Current Stock</Label>
              <p className="text-sm font-bold text-red-600">{alert.currentStock} units</p>
            </div>
            <div className="space-y-2">
              <Label>Threshold</Label>
              <p className="text-sm">{alert.threshold} units</p>
            </div>
          </div>

          {alert.notes && (
            <div className="space-y-2">
              <Label>Notes</Label>
              <p className="text-sm text-gray-600">{alert.notes}</p>
            </div>
          )}

          <div className="space-y-2">
            <Label>Created</Label>
            <p className="text-sm text-gray-600">
              {alert.createdAt.toLocaleDateString()} at {alert.createdAt.toLocaleTimeString()}
            </p>
          </div>

          {alert.acknowledgedAt && (
            <div className="space-y-2">
              <Label>Acknowledged</Label>
              <p className="text-sm text-gray-600">
                {alert.acknowledgedAt.toLocaleDateString()} at {alert.acknowledgedAt.toLocaleTimeString()}
              </p>
            </div>
          )}

          {alert.status === 'active' && (
            <div className="space-y-2">
              <Label htmlFor="notes">Add Notes (Optional)</Label>
              <Textarea
                id="notes"
                placeholder="Add any notes about this alert..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
              />
            </div>
          )}
        </div>

        <DialogFooter className="flex gap-2">
          {alert.status === 'active' && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={handleAcknowledge}
                disabled={loading}
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Acknowledge
              </Button>
              <Button
                type="button"
                onClick={handleResolve}
                disabled={loading}
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Resolve
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={loading}
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            <XCircle className="mr-2 h-4 w-4" />
            Delete
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

