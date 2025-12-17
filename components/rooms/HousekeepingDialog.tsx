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
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Room, HousekeepingTask, HousekeepingTaskType, HousekeepingTaskStatus } from '@/types';
import { useHousekeeping } from '@/hooks/useHousekeeping';
import { toast } from 'sonner';
import { Loader2, Plus, CheckCircle, Clock, Calendar } from 'lucide-react';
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
import { useRooms } from '@/hooks/useRooms';

interface HousekeepingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  room: Room | null;
}

interface StaffMember {
  id: string;
  name: string;
  role: string;
}

const taskTypeLabels: Record<HousekeepingTaskType, string> = {
  daily_cleaning: 'Daily Cleaning',
  checkout_cleaning: 'Checkout Cleaning',
  turndown_service: 'Turndown Service',
};

const statusColors: Record<HousekeepingTaskStatus, string> = {
  pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  in_progress: 'bg-blue-100 text-blue-800 border-blue-200',
  completed: 'bg-green-100 text-green-800 border-green-200',
};

export function HousekeepingDialog({ open, onOpenChange, room }: HousekeepingDialogProps) {
  const { user } = useAuthStore();
  const { selectedHotel } = useHotelStore();
  const { tasks, createTask, assignTask, updateTaskStatus, deleteTask } = useHousekeeping();
  const { updateRoomStatus } = useRooms();
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('tasks');
  const [staff, setStaff] = useState<StaffMember[]>([]);

  // Create task state
  const [taskType, setTaskType] = useState<HousekeepingTaskType>('daily_cleaning');
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedStaff, setSelectedStaff] = useState<string>('unassigned');
  const [notes, setNotes] = useState('');

  // Get tasks for this room
  const roomTasks = room ? tasks.filter(t => t.roomId === room.id) : [];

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

  const handleCreateTask = async () => {
    if (!room || !user) return;

    setLoading(true);
    try {
      const staffMember = selectedStaff && selectedStaff !== 'unassigned' 
        ? staff.find(s => s.id === selectedStaff) 
        : undefined;
      
      // Build task data, only including fields with actual values (no undefined)
      const taskData: Omit<HousekeepingTask, 'id' | 'createdAt' | 'updatedAt'> = {
        roomId: room.id,
        roomNumber: room.number,
        taskType,
        status: 'pending',
        scheduledDate: new Date(scheduledDate),
        createdBy: user.uid,
      };

      // Only add optional fields if they have values
      if (selectedStaff && selectedStaff !== 'unassigned') {
        taskData.assignedTo = selectedStaff;
      }
      if (staffMember?.name) {
        taskData.assignedToName = staffMember.name;
      }
      if (notes && notes.trim()) {
        taskData.notes = notes.trim();
      }
      
      await createTask(taskData);

      toast.success('Housekeeping task created successfully');
      setNotes('');
      setSelectedStaff('unassigned');
      setActiveTab('tasks');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create task');
    } finally {
      setLoading(false);
    }
  };

  const handleAssignTask = async (taskId: string, staffId: string) => {
    const staffMember = staff.find(s => s.id === staffId);
    if (!staffMember) return;

    setLoading(true);
    try {
      await assignTask(taskId, staffId, staffMember.name);
      toast.success('Task assigned successfully');
    } catch {
      toast.error('Failed to assign task');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (
    taskId: string, 
    status: HousekeepingTaskStatus
  ) => {
    setLoading(true);
    try {
      await updateTaskStatus(taskId, status, user?.uid);
      
      // If task is completed and it's a cleaning task, update room status to clean
      if (status === 'completed' && room) {
        await updateRoomStatus(room.id, 'clean');
      }
      
      toast.success('Task status updated');
    } catch {
      toast.error('Failed to update task status');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    setLoading(true);
    try {
      await deleteTask(taskId);
      toast.success('Task deleted successfully');
    } catch {
      toast.error('Failed to delete task');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Housekeeping - Room {room?.number}</DialogTitle>
          <DialogDescription>
            Manage cleaning tasks and schedules for this room
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="tasks" className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4" />
              Tasks
            </TabsTrigger>
            <TabsTrigger value="create" className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Create Task
            </TabsTrigger>
          </TabsList>

          {/* Tasks List Tab */}
          <TabsContent value="tasks" className="flex-1 overflow-hidden">
            <ScrollArea className="h-[450px] pr-4">
              {roomTasks.length === 0 ? (
                <div className="text-center py-12">
                  <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No Tasks Scheduled</h3>
                  <p className="text-gray-600 mb-4">Create a housekeeping task to get started</p>
                  <Button onClick={() => setActiveTab('create')}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Task
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {roomTasks.map((task) => (
                    <div key={task.id} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h4 className="font-semibold">{taskTypeLabels[task.taskType]}</h4>
                            <Badge className={statusColors[task.status]} variant="outline">
                              {task.status.replace('_', ' ')}
                            </Badge>
                          </div>
                          <div className="text-sm text-gray-600 space-y-1">
                            <p className="flex items-center gap-2">
                              <Calendar className="h-4 w-4" />
                              Scheduled: {new Date(task.scheduledDate).toLocaleDateString()}
                            </p>
                            {task.assignedToName && (
                              <p className="flex items-center gap-2">
                                <Clock className="h-4 w-4" />
                                Assigned to: {task.assignedToName}
                              </p>
                            )}
                            {task.notes && (
                              <p className="text-gray-700 mt-2 p-2 bg-gray-50 rounded">
                                {task.notes}
                              </p>
                            )}
                            {task.completedAt && (
                              <p className="text-green-600 text-xs">
                                Completed: {new Date(task.completedAt).toLocaleString()}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Task Actions */}
                      <div className="flex flex-wrap gap-2 pt-2 border-t">
                        {task.status === 'pending' && (
                          <>
                            {!task.assignedTo && (
                              <Select
                                value={task.assignedTo || ''}
                                onValueChange={(value) => handleAssignTask(task.id, value)}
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
                              onClick={() => handleUpdateStatus(task.id, 'in_progress', task)}
                            >
                              Start Task
                            </Button>
                          </>
                        )}
                        
                        {task.status === 'in_progress' && (
                          <Button
                            size="sm"
                            onClick={() => handleUpdateStatus(task.id, 'completed', task)}
                          >
                            <CheckCircle className="h-4 w-4 mr-2" />
                            Mark Complete
                          </Button>
                        )}

                        {task.status !== 'completed' && (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleDeleteTask(task.id)}
                          >
                            Delete
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          {/* Create Task Tab */}
          <TabsContent value="create" className="flex-1 overflow-hidden flex flex-col">
            <ScrollArea className="flex-1 pr-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Task Type *</Label>
                  <Select value={taskType} onValueChange={(value) => setTaskType(value as HousekeepingTaskType)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily_cleaning">Daily Cleaning</SelectItem>
                      <SelectItem value="checkout_cleaning">Checkout Cleaning</SelectItem>
                      <SelectItem value="turndown_service">Turndown Service</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Scheduled Date *</Label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Assign to Staff (Optional)</Label>
                  <Select value={selectedStaff} onValueChange={setSelectedStaff}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select staff member..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {staff.map((member) => (
                        <SelectItem key={member.id} value={member.id}>
                          {member.name} ({member.role})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Notes (Optional)</Label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add any special instructions or notes..."
                    rows={4}
                  />
                </div>
              </div>
            </ScrollArea>

            <div className="mt-4 pt-4 border-t flex justify-end gap-2">
              <Button variant="outline" onClick={() => setActiveTab('tasks')}>
                Cancel
              </Button>
              <Button onClick={handleCreateTask} disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Task
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}


