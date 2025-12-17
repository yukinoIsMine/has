'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Room, 
  MaintenanceLog, 
  MaintenanceIssueType, 
  MaintenancePriority, 
  MaintenanceLogStatus 
} from '@/types';
import { useMaintenance } from '@/hooks/useMaintenance';
import { toast } from 'sonner';
import { formatCurrency } from '@/lib/utils';
import { Loader2, Plus, AlertTriangle, Wrench, History } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuthStore } from '@/stores/authStore';
import { useHotelStore } from '@/stores/hotelStore';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';

interface MaintenanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  room: Room | null;
}

interface StaffMember {
  id: string;
  name: string;
  role: string;
}

const issueTypeLabels: Record<MaintenanceIssueType, string> = {
  plumbing: 'Plumbing',
  electrical: 'Electrical',
  hvac: 'HVAC',
  furniture: 'Furniture',
  appliance: 'Appliance',
  other: 'Other',
};

const priorityColors: Record<MaintenancePriority, string> = {
  low: 'bg-gray-100 text-gray-800 border-gray-200',
  medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  high: 'bg-orange-100 text-orange-800 border-orange-200',
  urgent: 'bg-red-100 text-red-800 border-red-200',
};

const statusColors: Record<MaintenanceLogStatus, string> = {
  reported: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  in_progress: 'bg-blue-100 text-blue-800 border-blue-200',
  completed: 'bg-green-100 text-green-800 border-green-200',
};

export function MaintenanceDialog({ open, onOpenChange, room }: MaintenanceDialogProps) {
  const { user } = useAuthStore();
  const { selectedHotel } = useHotelStore();
  const { 
    maintenanceLogs, 
    reportIssue, 
    updateMaintenanceStatus, 
    assignMaintenance
  } = useMaintenance();
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('history');
  const [staff, setStaff] = useState<StaffMember[]>([]);

  // Report issue state
  const [issueType, setIssueType] = useState<MaintenanceIssueType>('other');
  const [priority, setPriority] = useState<MaintenancePriority>('medium');
  const [description, setDescription] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('');

  // Update issue state
  const [selectedLog, setSelectedLog] = useState<MaintenanceLog | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [actualCost, setActualCost] = useState('');

  // Get maintenance logs for this room
  const roomLogs = room ? maintenanceLogs.filter(log => log.roomId === room.id) : [];
  const pendingLogs = roomLogs.filter(log => log.status !== 'completed');

  // Fetch staff members
  useEffect(() => {
    if (!selectedHotel) {
      setStaff([]);
      return;
    }

    const usersRef = collection(db, 'users');
    const q = query(usersRef, where('hotelId', '==', selectedHotel.id));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const staffData: StaffMember[] = snapshot.docs.map(doc => ({
          id: doc.id,
          name: doc.data().name,
          role: doc.data().role,
        }));
        setStaff(staffData);
      },
      (error) => {
        console.error('Error fetching staff:', error);
      }
    );

    return () => unsubscribe();
  }, [selectedHotel]);

  const handleReportIssue = async () => {
    if (!room || !user || !description.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }

    setLoading(true);
    try {
      // Build maintenance data, only including fields with actual values (no undefined)
      const maintenanceData: Omit<MaintenanceRequest, 'id' | 'createdAt' | 'updatedAt'> = {
        roomId: room.id,
        roomNumber: room.number,
        issueType,
        priority,
        description,
        status: 'reported',
        reportedBy: user.uid,
        reportedByName: user.name,
      };

      // Only add estimatedCost if it has a value
      if (estimatedCost && estimatedCost.trim()) {
        maintenanceData.estimatedCost = parseFloat(estimatedCost);
      }

      await reportIssue(maintenanceData);

      toast.success('Maintenance issue reported successfully');
      setDescription('');
      setEstimatedCost('');
      setIssueType('other');
      setPriority('medium');
      setActiveTab('history');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to report issue');
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async (logId: string, staffId: string) => {
    const staffMember = staff.find(s => s.id === staffId);
    if (!staffMember) return;

    setLoading(true);
    try {
      await assignMaintenance(logId, staffId, staffMember.name);
      toast.success('Maintenance assigned successfully');
    } catch {
      toast.error('Failed to assign maintenance');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (
    logId: string,
    status: MaintenanceLogStatus
  ) => {
    setLoading(true);
    try {
      await updateMaintenanceStatus(
        logId,
        status,
        status === 'completed' ? resolutionNotes : undefined,
        status === 'completed' && actualCost ? parseFloat(actualCost) : undefined
      );
      toast.success('Status updated successfully');
      setSelectedLog(null);
      setResolutionNotes('');
      setActualCost('');
    } catch {
      toast.error('Failed to update status');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Maintenance - Room {room?.number}</DialogTitle>
          <DialogDescription>
            Report and track maintenance issues for this room
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="history" className="flex items-center gap-2">
              <History className="h-4 w-4" />
              Maintenance History
            </TabsTrigger>
            <TabsTrigger value="report" className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Report Issue
            </TabsTrigger>
          </TabsList>

          {/* Maintenance History Tab */}
          <TabsContent value="history" className="flex-1 overflow-hidden">
            <ScrollArea className="h-[450px] pr-4">
              {pendingLogs.length > 0 && (
                <div className="mb-4 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                  <p className="text-sm text-orange-800 font-medium flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    {pendingLogs.length} pending maintenance issue(s)
                  </p>
                </div>
              )}

              {roomLogs.length === 0 ? (
                <div className="text-center py-12">
                  <Wrench className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No Maintenance Issues</h3>
                  <p className="text-gray-600 mb-4">This room has no maintenance history</p>
                  <Button onClick={() => setActiveTab('report')}>
                    <Plus className="h-4 w-4 mr-2" />
                    Report Issue
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {roomLogs.map((log) => (
                    <div key={log.id} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <h4 className="font-semibold">{issueTypeLabels[log.issueType]}</h4>
                            <Badge className={priorityColors[log.priority]} variant="outline">
                              {log.priority} priority
                            </Badge>
                            <Badge className={statusColors[log.status]} variant="outline">
                              {log.status.replace('_', ' ')}
                            </Badge>
                          </div>
                          
                          <p className="text-sm text-gray-700 mb-2">{log.description}</p>
                          
                          <div className="text-xs text-gray-600 space-y-1">
                            <p>Reported by: {log.reportedByName || 'Unknown'}</p>
                            <p>Date: {new Date(log.createdAt).toLocaleString()}</p>
                            {log.assignedToName && (
                              <p>Assigned to: {log.assignedToName}</p>
                            )}
                            {log.estimatedCost && (
                              <p>Estimated cost: {formatCurrency(log.estimatedCost)}</p>
                            )}
                            {log.actualCost && (
                              <p className="font-medium">Actual cost: {formatCurrency(log.actualCost)}</p>
                            )}
                            {log.completedAt && (
                              <p className="text-green-600">
                                Completed: {new Date(log.completedAt).toLocaleString()}
                              </p>
                            )}
                            {log.resolutionNotes && (
                              <div className="mt-2 p-2 bg-green-50 rounded">
                                <p className="font-medium">Resolution:</p>
                                <p>{log.resolutionNotes}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Maintenance Actions */}
                      {log.status !== 'completed' && (
                        <div className="flex flex-wrap gap-2 pt-2 border-t">
                          {log.status === 'reported' && (
                            <>
                              {!log.assignedTo && (
                                <Select
                                  value={log.assignedTo || ''}
                                  onValueChange={(value) => handleAssign(log.id, value)}
                                >
                                  <SelectTrigger className="w-48">
                                    <SelectValue placeholder="Assign to staff..." />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {staff.map((member) => (
                                      <SelectItem key={member.id} value={member.id}>
                                        {member.name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleUpdateStatus(log.id, 'in_progress')}
                              >
                                Start Work
                              </Button>
                            </>
                          )}
                          
                          {log.status === 'in_progress' && (
                            <Button
                              size="sm"
                              onClick={() => setSelectedLog(log)}
                            >
                              Mark Complete
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          {/* Report Issue Tab */}
          <TabsContent value="report" className="flex-1 overflow-hidden flex flex-col">
            <ScrollArea className="flex-1 pr-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Issue Type *</Label>
                  <Select value={issueType} onValueChange={(value) => setIssueType(value as MaintenanceIssueType)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="plumbing">Plumbing</SelectItem>
                      <SelectItem value="electrical">Electrical</SelectItem>
                      <SelectItem value="hvac">HVAC (Heating/Cooling)</SelectItem>
                      <SelectItem value="furniture">Furniture</SelectItem>
                      <SelectItem value="appliance">Appliance</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Priority *</Label>
                  <Select value={priority} onValueChange={(value) => setPriority(value as MaintenancePriority)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Description *</Label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the maintenance issue in detail..."
                    rows={4}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Estimated Cost (Optional)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={estimatedCost}
                    onChange={(e) => setEstimatedCost(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
              </div>
            </ScrollArea>

            <div className="mt-4 pt-4 border-t flex justify-end gap-2">
              <Button variant="outline" onClick={() => setActiveTab('history')}>
                Cancel
              </Button>
              <Button onClick={handleReportIssue} disabled={loading || !description.trim()}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Report Issue
              </Button>
            </div>
          </TabsContent>
        </Tabs>

        {/* Complete Maintenance Dialog */}
        {selectedLog && (
          <Dialog open={!!selectedLog} onOpenChange={() => setSelectedLog(null)}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Complete Maintenance</DialogTitle>
                <DialogDescription>
                  Add resolution notes and actual cost
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Resolution Notes</Label>
                  <Textarea
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    placeholder="Describe what was done to resolve the issue..."
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Actual Cost</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={actualCost}
                    onChange={(e) => setActualCost(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-4">
                <Button variant="outline" onClick={() => setSelectedLog(null)}>
                  Cancel
                </Button>
                <Button onClick={() => handleUpdateStatus(selectedLog.id, 'completed')} disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Complete
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </DialogContent>
    </Dialog>
  );
}


