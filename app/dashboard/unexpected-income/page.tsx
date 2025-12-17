'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  Plus, 
  Edit, 
  Trash2, 
  DollarSign,
  TrendingUp,
  Calendar
} from 'lucide-react';
import { useUnexpectedIncome } from '@/hooks/useUnexpectedIncome';
import { UnexpectedIncome } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';
import { UnexpectedIncomeFormDialog } from '@/components/unexpected-income/UnexpectedIncomeFormDialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

export default function UnexpectedIncomePage() {
  const { unexpectedIncome, loading, deleteUnexpectedIncome } = useUnexpectedIncome();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<UnexpectedIncome | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [incomeToDelete, setIncomeToDelete] = useState<string | null>(null);

  const handleEdit = (income: UnexpectedIncome) => {
    setEditingIncome(income);
    setIsFormOpen(true);
  };

  const handleDelete = async () => {
    if (!incomeToDelete) return;
    try {
      await deleteUnexpectedIncome(incomeToDelete);
      toast.success('Unexpected income deleted successfully');
      setDeleteDialogOpen(false);
      setIncomeToDelete(null);
    } catch {
      toast.error('Failed to delete unexpected income');
    }
  };

  // Calculate statistics
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  
  const thisMonthIncome = unexpectedIncome.filter(i => {
    const incomeDate = new Date(i.date);
    return incomeDate.getMonth() === currentMonth && incomeDate.getFullYear() === currentYear;
  });

  const stats = {
    total: unexpectedIncome.reduce((sum, i) => sum + i.amount, 0),
    thisMonth: thisMonthIncome.reduce((sum, i) => sum + i.amount, 0),
    count: unexpectedIncome.length,
    thisMonthCount: thisMonthIncome.length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Unexpected Income</h1>
            <p className="text-gray-600 mt-1">Track and manage manual revenue entries</p>
          </div>
          <Button onClick={() => {
            setEditingIncome(null);
            setIsFormOpen(true);
          }}>
            <Plus className="h-4 w-4 mr-2" />
            Add Income
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Income</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{formatCurrency(stats.total)}</div>
              <p className="text-xs text-gray-500 mt-1">{stats.count} entries</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">This Month</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{formatCurrency(stats.thisMonth)}</div>
              <p className="text-xs text-gray-500 mt-1">{stats.thisMonthCount} entries</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Avg per Day</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(stats.thisMonth / new Date().getDate())}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Entries</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.count}</div>
              <p className="text-xs text-gray-500 mt-1">All time</p>
            </CardContent>
          </Card>
        </div>

        {/* Income List */}
        {loading ? (
          <Card>
            <CardContent className="py-12 text-center">
              Loading unexpected income...
            </CardContent>
          </Card>
        ) : unexpectedIncome.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <TrendingUp className="h-12 w-12 text-gray-400 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Unexpected Income Yet</h3>
              <p className="text-gray-600 mb-4">Start tracking manual revenue entries</p>
              <Button onClick={() => setIsFormOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Your First Entry
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Recent Entries</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {unexpectedIncome.map((income) => (
                  <div
                    key={income.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Date */}
                      <div>
                        <p className="text-xs text-gray-500 mb-1 flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          Date
                        </p>
                        <p className="font-semibold">
                          {income.date.toLocaleDateString('en-US', { 
                            month: 'short', 
                            day: 'numeric',
                            year: 'numeric'
                          })}
                        </p>
                      </div>

                      {/* Description */}
                      <div>
                        <p className="text-xs text-gray-500 mb-1">Description</p>
                        <p className="font-semibold">{income.description}</p>
                      </div>

                      {/* Amount */}
                      <div>
                        <p className="text-xs text-gray-500 mb-1 flex items-center gap-1">
                          <DollarSign className="h-3 w-3" />
                          Amount
                        </p>
                        <p className="text-xl font-bold text-green-600">{formatCurrency(income.amount)}</p>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 ml-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(income)}
                      >
                        <Edit className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-600 hover:bg-red-50"
                        onClick={() => {
                          setIncomeToDelete(income.id);
                          setDeleteDialogOpen(true);
                        }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Income Form Dialog */}
      <UnexpectedIncomeFormDialog
        open={isFormOpen}
        onOpenChange={(open) => {
          setIsFormOpen(open);
          if (!open) setEditingIncome(null);
        }}
        income={editingIncome}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this unexpected income entry. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setIncomeToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}

