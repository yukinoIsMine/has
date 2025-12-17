'use client';

import { useState } from 'react';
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
import { Room, RoomInspection, InspectionStatus } from '@/types';
import { useInspections } from '@/hooks/useInspections';
import { toast } from 'sonner';
import { Loader2, Plus, CheckCircle, XCircle, ClipboardCheck, History } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuthStore } from '@/stores/authStore';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';

interface InspectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  room: Room | null;
}

const statusColors: Record<InspectionStatus, string> = {
  pass: 'bg-green-100 text-green-800 border-green-200',
  fail: 'bg-red-100 text-red-800 border-red-200',
};

export function InspectionDialog({ open, onOpenChange, room }: InspectionDialogProps) {
  const { user } = useAuthStore();
  const { createInspection, getInspectionHistory } = useInspections();
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('history');

  // Inspection form state
  const [cleanliness, setCleanliness] = useState(5);
  const [amenitiesComplete, setAmenitiesComplete] = useState(true);
  const [miniBarStocked, setMiniBarStocked] = useState(true);
  const [maintenanceNeeded, setMaintenanceNeeded] = useState(false);
  const [notes, setNotes] = useState('');
  const [issues, setIssues] = useState<string[]>([]);
  const [newIssue, setNewIssue] = useState('');
  const [autoCreateTask, setAutoCreateTask] = useState(true);

  // Get inspection history for this room
  const roomInspections = room ? getInspectionHistory(room.id) : [];

  const resetForm = () => {
    setCleanliness(5);
    setAmenitiesComplete(true);
    setMiniBarStocked(true);
    setMaintenanceNeeded(false);
    setNotes('');
    setIssues([]);
    setNewIssue('');
  };

  const addIssue = () => {
    if (newIssue.trim()) {
      setIssues([...issues, newIssue.trim()]);
      setNewIssue('');
    }
  };

  const removeIssue = (index: number) => {
    setIssues(issues.filter((_, i) => i !== index));
  };

  const calculateOverallStatus = (): InspectionStatus => {
    // Fail if cleanliness is below 3, or if amenities/minibar not complete, or if there are issues
    if (
      cleanliness < 3 ||
      !amenitiesComplete ||
      !miniBarStocked ||
      issues.length > 0
    ) {
      return 'fail';
    }
    return 'pass';
  };

  const handleSubmitInspection = async () => {
    if (!room || !user) return;

    const overallStatus = calculateOverallStatus();

    setLoading(true);
    try {
      // Build inspection data, only including fields with actual values (no undefined)
      const inspectionData: Omit<RoomInspection, 'id' | 'createdAt' | 'updatedAt'> = {
        roomId: room.id,
        roomNumber: room.number,
        inspectorId: user.uid,
        inspectorName: user.name,
        cleanliness,
        amenitiesComplete,
        miniBarStocked,
        maintenanceNeeded,
        overallStatus,
        inspectionDate: new Date(),
      };

      // Only add optional fields if they have values
      if (notes && notes.trim()) {
        inspectionData.notes = notes.trim();
      }
      if (issues.length > 0) {
        inspectionData.issues = issues;
      }

      await createInspection(inspectionData, autoCreateTask && overallStatus === 'fail');

      toast.success(
        overallStatus === 'pass'
          ? 'Inspection passed successfully'
          : 'Inspection failed. ' + (autoCreateTask ? 'Housekeeping task created.' : '')
      );
      
      resetForm();
      setActiveTab('history');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to submit inspection');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Room Inspection - Room {room?.number}</DialogTitle>
          <DialogDescription>
            Conduct quality control inspection for this room
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="history" className="flex items-center gap-2">
              <History className="h-4 w-4" />
              Inspection History
            </TabsTrigger>
            <TabsTrigger value="inspect" className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4" />
              New Inspection
            </TabsTrigger>
          </TabsList>

          {/* Inspection History Tab */}
          <TabsContent value="history" className="flex-1 overflow-hidden">
            <ScrollArea className="h-[450px] pr-4">
              {roomInspections.length === 0 ? (
                <div className="text-center py-12">
                  <ClipboardCheck className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">No Inspections Yet</h3>
                  <p className="text-gray-600 mb-4">Start by conducting your first inspection</p>
                  <Button onClick={() => setActiveTab('inspect')}>
                    <Plus className="h-4 w-4 mr-2" />
                    New Inspection
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {roomInspections.map((inspection) => (
                    <div key={inspection.id} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-3">
                            <Badge className={statusColors[inspection.overallStatus]} variant="outline">
                              {inspection.overallStatus === 'pass' ? (
                                <><CheckCircle className="h-3 w-3 mr-1" /> PASSED</>
                              ) : (
                                <><XCircle className="h-3 w-3 mr-1" /> FAILED</>
                              )}
                            </Badge>
                            <span className="text-sm text-gray-600">
                              {new Date(inspection.inspectionDate).toLocaleString()}
                            </span>
                          </div>
                          
                          <div className="grid grid-cols-2 gap-3 text-sm mb-3">
                            <div>
                              <span className="text-gray-600">Inspector:</span>
                              <span className="ml-2 font-medium">{inspection.inspectorName}</span>
                            </div>
                            <div>
                              <span className="text-gray-600">Cleanliness:</span>
                              <span className="ml-2 font-medium">{inspection.cleanliness}/5</span>
                            </div>
                            <div>
                              <span className="text-gray-600">Amenities:</span>
                              <span className="ml-2 font-medium">
                                {inspection.amenitiesComplete ? '✓ Complete' : '✗ Incomplete'}
                              </span>
                            </div>
                            <div>
                              <span className="text-gray-600">Mini-bar:</span>
                              <span className="ml-2 font-medium">
                                {inspection.miniBarStocked ? '✓ Stocked' : '✗ Not Stocked'}
                              </span>
                            </div>
                            <div>
                              <span className="text-gray-600">Maintenance:</span>
                              <span className="ml-2 font-medium">
                                {inspection.maintenanceNeeded ? '⚠ Needed' : '✓ Not Needed'}
                              </span>
                            </div>
                          </div>

                          {inspection.issues && inspection.issues.length > 0 && (
                            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded">
                              <p className="font-medium text-red-800 mb-2">Issues Found:</p>
                              <ul className="list-disc list-inside text-sm text-red-700 space-y-1">
                                {inspection.issues.map((issue, idx) => (
                                  <li key={idx}>{issue}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {inspection.notes && (
                            <div className="mt-3 p-3 bg-gray-50 rounded">
                              <p className="font-medium text-gray-800 mb-1">Notes:</p>
                              <p className="text-sm text-gray-700">{inspection.notes}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          {/* New Inspection Tab */}
          <TabsContent value="inspect" className="flex-1 overflow-hidden flex flex-col">
            <ScrollArea className="flex-1 pr-4">
              <div className="space-y-6">
                {/* Cleanliness Rating */}
                <div className="space-y-2">
                  <Label>Cleanliness Rating (1-5) *</Label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((rating) => (
                      <Button
                        key={rating}
                        type="button"
                        variant={cleanliness === rating ? 'default' : 'outline'}
                        className="w-12 h-12"
                        onClick={() => setCleanliness(rating)}
                      >
                        {rating}
                      </Button>
                    ))}
                  </div>
                  <p className="text-xs text-gray-600">
                    1 = Poor, 2 = Fair, 3 = Good, 4 = Very Good, 5 = Excellent
                  </p>
                </div>

                {/* Checklist Items */}
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="amenities"
                      checked={amenitiesComplete}
                      onCheckedChange={(checked) => setAmenitiesComplete(checked as boolean)}
                    />
                    <Label htmlFor="amenities" className="cursor-pointer">
                      All amenities are complete and in good condition
                    </Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="minibar"
                      checked={miniBarStocked}
                      onCheckedChange={(checked) => setMiniBarStocked(checked as boolean)}
                    />
                    <Label htmlFor="minibar" className="cursor-pointer">
                      Mini-bar is properly stocked
                    </Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="maintenance"
                      checked={maintenanceNeeded}
                      onCheckedChange={(checked) => setMaintenanceNeeded(checked as boolean)}
                    />
                    <Label htmlFor="maintenance" className="cursor-pointer">
                      Maintenance is needed
                    </Label>
                  </div>
                </div>

                {/* Issues */}
                <div className="space-y-2">
                  <Label>Issues Found (Optional)</Label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newIssue}
                      onChange={(e) => setNewIssue(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addIssue())}
                      placeholder="Describe an issue..."
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    />
                    <Button type="button" onClick={addIssue} variant="outline">
                      Add
                    </Button>
                  </div>
                  {issues.length > 0 && (
                    <div className="space-y-2 mt-2">
                      {issues.map((issue, idx) => (
                        <div key={idx} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                          <span className="text-sm">{issue}</span>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => removeIssue(idx)}
                          >
                            ✕
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Notes */}
                <div className="space-y-2">
                  <Label>Additional Notes (Optional)</Label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add any additional observations..."
                    rows={3}
                  />
                </div>

                {/* Auto-create housekeeping task if failed */}
                {calculateOverallStatus() === 'fail' && (
                  <div className="flex items-center space-x-2 p-3 bg-yellow-50 border border-yellow-200 rounded">
                    <Checkbox
                      id="autoTask"
                      checked={autoCreateTask}
                      onCheckedChange={(checked) => setAutoCreateTask(checked as boolean)}
                    />
                    <Label htmlFor="autoTask" className="cursor-pointer text-sm">
                      Automatically create housekeeping task for re-cleaning
                    </Label>
                  </div>
                )}

                {/* Overall Status Preview */}
                <div className="p-4 border rounded-lg bg-gray-50">
                  <p className="text-sm font-medium mb-2">Overall Status:</p>
                  <Badge className={statusColors[calculateOverallStatus()]} variant="outline">
                    {calculateOverallStatus() === 'pass' ? (
                      <><CheckCircle className="h-4 w-4 mr-2" /> WILL PASS</>
                    ) : (
                      <><XCircle className="h-4 w-4 mr-2" /> WILL FAIL</>
                    )}
                  </Badge>
                </div>
              </div>
            </ScrollArea>

            <div className="mt-4 pt-4 border-t flex justify-end gap-2">
              <Button variant="outline" onClick={() => {
                resetForm();
                setActiveTab('history');
              }}>
                Cancel
              </Button>
              <Button onClick={handleSubmitInspection} disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Submit Inspection
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}


