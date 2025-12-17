'use client';

import { useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { RolePermissions } from '@/types';

interface PermissionTreeProps {
  permissions: RolePermissions;
  onChange: (permissions: RolePermissions) => void;
}

export function PermissionTree({ permissions, onChange }: PermissionTreeProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set(['dashboard', 'rooms', 'booking']));

  const toggleExpand = (key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const updatePermission = (path: string[], value: boolean) => {
    const newPermissions = { ...permissions };
    let current: Record<string, unknown> = newPermissions as Record<string, unknown>;

    // Navigate to the nested property
    for (let i = 0; i < path.length - 1; i++) {
      if (!current[path[i]]) {
        current[path[i]] = {};
      }
      current = current[path[i]];
    }

    // Set the final value
    current[path[path.length - 1]] = value;

    // If setting a parent to false, set all children to false
    if (!value && path.length === 1) {
      const moduleKey = path[0] as keyof RolePermissions;
      if (typeof permissions[moduleKey] === 'object') {
        const moduleObj = permissions[moduleKey] as Record<string, unknown>;
        if (moduleObj.access !== undefined) {
          Object.keys(moduleObj).forEach((key) => {
            if (key !== 'access') {
              current[key] = false;
            }
          });
        }
      }
    }

    // If setting access to true, don't auto-enable children (let user choose)
    // If setting access to false, disable all children
    if (path.length === 2 && path[1] === 'access' && !value) {
      const moduleKey = path[0] as keyof RolePermissions;
      const moduleObj = permissions[moduleKey] as Record<string, unknown>;
      if (moduleObj) {
        Object.keys(moduleObj).forEach((key) => {
          if (key !== 'access') {
            if (typeof moduleObj[key] === 'object') {
              // Handle nested objects like procurement
              Object.keys(moduleObj[key]).forEach((subKey) => {
                current[key][subKey] = false;
              });
            } else {
              current[key] = false;
            }
          }
        });
      }
    }

    onChange(newPermissions);
  };

  const isChecked = (path: string[]): boolean => {
    let current: Record<string, unknown> = permissions as Record<string, unknown>;
    for (const key of path) {
      if (current && typeof current === 'object') {
        current = current[key];
      } else {
        return false;
      }
    }
    return current === true;
  };

  const isIndeterminate = (path: string[]): boolean => {
    // For parent nodes, check if some but not all children are checked
    if (path.length === 1) {
      const moduleKey = path[0] as keyof RolePermissions;
      const moduleValue = permissions[moduleKey];
      if (typeof moduleValue === 'object') {
        const moduleObj = moduleValue as Record<string, unknown>;
        const keys = Object.keys(moduleObj);
        const checkedCount = keys.filter((key) => {
          const childPath = [...path, key];
          return isChecked(childPath);
        }).length;
        return checkedCount > 0 && checkedCount < keys.length;
      }
    }
    return false;
  };

  return (
    <div className="space-y-2">
      {/* Dashboard */}
      <div className="flex items-center space-x-2">
        <Checkbox
          id="dashboard"
          checked={isChecked(['dashboard'])}
          onCheckedChange={(checked) => updatePermission(['dashboard'], checked as boolean)}
        />
        <Label htmlFor="dashboard" className="font-medium cursor-pointer">
          Dashboard
        </Label>
      </div>

      {/* Rooms */}
      <Card>
        <div className="flex items-center space-x-2 p-3">
          <button
            type="button"
            onClick={() => toggleExpand('rooms')}
            className="p-0.5 hover:bg-gray-100 rounded"
          >
            {expanded.has('rooms') ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
          <Checkbox
            id="rooms"
            checked={isChecked(['rooms', 'access'])}
            ref={(el) => {
              if (el) {
                (el as HTMLInputElement).indeterminate = isIndeterminate(['rooms']);
              }
            }}
            onCheckedChange={(checked) => updatePermission(['rooms', 'access'], checked as boolean)}
          />
          <Label htmlFor="rooms" className="font-medium cursor-pointer">
            Rooms
          </Label>
        </div>
        {expanded.has('rooms') && (
          <CardContent className="pl-8 space-y-2">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="rooms-roomService"
                checked={isChecked(['rooms', 'roomService'])}
                onCheckedChange={(checked) =>
                  updatePermission(['rooms', 'roomService'], checked as boolean)
                }
              />
              <Label htmlFor="rooms-roomService" className="cursor-pointer">
                Room Service
              </Label>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Booking */}
      <Card>
        <div className="flex items-center space-x-2 p-3">
          <button
            type="button"
            onClick={() => toggleExpand('booking')}
            className="p-0.5 hover:bg-gray-100 rounded"
          >
            {expanded.has('booking') ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
          <Checkbox
            id="booking"
            checked={isChecked(['booking', 'access'])}
            ref={(el) => {
              if (el) {
                (el as HTMLInputElement).indeterminate = isIndeterminate(['booking']);
              }
            }}
            onCheckedChange={(checked) => updatePermission(['booking', 'access'], checked as boolean)}
          />
          <Label htmlFor="booking" className="font-medium cursor-pointer">
            Booking
          </Label>
        </div>
        {expanded.has('booking') && (
          <CardContent className="pl-8 space-y-2">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="booking-bookings"
                checked={isChecked(['booking', 'bookings'])}
                onCheckedChange={(checked) =>
                  updatePermission(['booking', 'bookings'], checked as boolean)
                }
              />
              <Label htmlFor="booking-bookings" className="cursor-pointer">
                Bookings
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="booking-events"
                checked={isChecked(['booking', 'events'])}
                onCheckedChange={(checked) =>
                  updatePermission(['booking', 'events'], checked as boolean)
                }
              />
              <Label htmlFor="booking-events" className="cursor-pointer">
                Events & Meetings
              </Label>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Guests */}
      <Card>
        <div className="flex items-center space-x-2 p-3">
          <button
            type="button"
            onClick={() => toggleExpand('guests')}
            className="p-0.5 hover:bg-gray-100 rounded"
          >
            {expanded.has('guests') ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
          <Checkbox
            id="guests"
            checked={isChecked(['guests', 'access'])}
            ref={(el) => {
              if (el) {
                (el as HTMLInputElement).indeterminate = isIndeterminate(['guests']);
              }
            }}
            onCheckedChange={(checked) => updatePermission(['guests', 'access'], checked as boolean)}
          />
          <Label htmlFor="guests" className="font-medium cursor-pointer">
            Guests
          </Label>
        </div>
        {expanded.has('guests') && (
          <CardContent className="pl-8 space-y-2">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="guests-guests"
                checked={isChecked(['guests', 'guests'])}
                onCheckedChange={(checked) =>
                  updatePermission(['guests', 'guests'], checked as boolean)
                }
              />
              <Label htmlFor="guests-guests" className="cursor-pointer">
                Guests
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="guests-concierge"
                checked={isChecked(['guests', 'concierge'])}
                onCheckedChange={(checked) =>
                  updatePermission(['guests', 'concierge'], checked as boolean)
                }
              />
              <Label htmlFor="guests-concierge" className="cursor-pointer">
                Concierge
              </Label>
            </div>
          </CardContent>
        )}
      </Card>

      {/* POS */}
      <Card>
        <div className="flex items-center space-x-2 p-3">
          <button
            type="button"
            onClick={() => toggleExpand('pos')}
            className="p-0.5 hover:bg-gray-100 rounded"
          >
            {expanded.has('pos') ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
          <Checkbox
            id="pos"
            checked={isChecked(['pos', 'access'])}
            ref={(el) => {
              if (el) {
                (el as HTMLInputElement).indeterminate = isIndeterminate(['pos']);
              }
            }}
            onCheckedChange={(checked) => updatePermission(['pos', 'access'], checked as boolean)}
          />
          <Label htmlFor="pos" className="font-medium cursor-pointer">
            POS
          </Label>
        </div>
        {expanded.has('pos') && (
          <CardContent className="pl-8 space-y-2">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="pos-pointOfSale"
                checked={isChecked(['pos', 'pointOfSale'])}
                onCheckedChange={(checked) =>
                  updatePermission(['pos', 'pointOfSale'], checked as boolean)
                }
              />
              <Label htmlFor="pos-pointOfSale" className="cursor-pointer">
                Point of Sale
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="pos-orders"
                checked={isChecked(['pos', 'orders'])}
                onCheckedChange={(checked) =>
                  updatePermission(['pos', 'orders'], checked as boolean)
                }
              />
              <Label htmlFor="pos-orders" className="cursor-pointer">
                Orders
              </Label>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Inventory */}
      <Card>
        <div className="flex items-center space-x-2 p-3">
          <button
            type="button"
            onClick={() => toggleExpand('inventory')}
            className="p-0.5 hover:bg-gray-100 rounded"
          >
            {expanded.has('inventory') ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
          <Checkbox
            id="inventory"
            checked={isChecked(['inventory', 'access'])}
            ref={(el) => {
              if (el) {
                (el as HTMLInputElement).indeterminate = isIndeterminate(['inventory']);
              }
            }}
            onCheckedChange={(checked) =>
              updatePermission(['inventory', 'access'], checked as boolean)
            }
          />
          <Label htmlFor="inventory" className="font-medium cursor-pointer">
            Inventory
          </Label>
        </div>
        {expanded.has('inventory') && (
          <CardContent className="pl-8 space-y-2">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="inventory-inventory"
                checked={isChecked(['inventory', 'inventory'])}
                onCheckedChange={(checked) =>
                  updatePermission(['inventory', 'inventory'], checked as boolean)
                }
              />
              <Label htmlFor="inventory-inventory" className="cursor-pointer">
                Inventory
              </Label>
            </div>
            {/* Procurement */}
            <Card className="mt-2">
              <div className="flex items-center space-x-2 p-2">
                <button
                  type="button"
                  onClick={() => toggleExpand('procurement')}
                  className="p-0.5 hover:bg-gray-100 rounded"
                >
                  {expanded.has('procurement') ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                </button>
                <Checkbox
                  id="inventory-procurement"
                  checked={isChecked(['inventory', 'procurement', 'access'])}
                  ref={(el) => {
                    if (el) {
                      (el as HTMLInputElement).indeterminate = isIndeterminate(['inventory', 'procurement']);
                    }
                  }}
                  onCheckedChange={(checked) =>
                    updatePermission(['inventory', 'procurement', 'access'], checked as boolean)
                  }
                />
                <Label htmlFor="inventory-procurement" className="cursor-pointer font-medium">
                  Procurement
                </Label>
              </div>
              {expanded.has('procurement') && (
                <CardContent className="pl-8 space-y-1">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="procurement-stockAlerts"
                      checked={isChecked(['inventory', 'procurement', 'stockAlerts'])}
                      onCheckedChange={(checked) =>
                        updatePermission(['inventory', 'procurement', 'stockAlerts'], checked as boolean)
                      }
                    />
                    <Label htmlFor="procurement-stockAlerts" className="cursor-pointer text-sm">
                      Stock Alerts
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="procurement-purchaseRequisitions"
                      checked={isChecked(['inventory', 'procurement', 'purchaseRequisitions'])}
                      onCheckedChange={(checked) =>
                        updatePermission(
                          ['inventory', 'procurement', 'purchaseRequisitions'],
                          checked as boolean
                        )
                      }
                    />
                    <Label htmlFor="procurement-purchaseRequisitions" className="cursor-pointer text-sm">
                      Purchase Requisitions
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="procurement-quotations"
                      checked={isChecked(['inventory', 'procurement', 'quotations'])}
                      onCheckedChange={(checked) =>
                        updatePermission(['inventory', 'procurement', 'quotations'], checked as boolean)
                      }
                    />
                    <Label htmlFor="procurement-quotations" className="cursor-pointer text-sm">
                      Quotations
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="procurement-purchaseOrders"
                      checked={isChecked(['inventory', 'procurement', 'purchaseOrders'])}
                      onCheckedChange={(checked) =>
                        updatePermission(['inventory', 'procurement', 'purchaseOrders'], checked as boolean)
                      }
                    />
                    <Label htmlFor="procurement-purchaseOrders" className="cursor-pointer text-sm">
                      Purchase Orders
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="procurement-goodsReceipts"
                      checked={isChecked(['inventory', 'procurement', 'goodsReceipts'])}
                      onCheckedChange={(checked) =>
                        updatePermission(['inventory', 'procurement', 'goodsReceipts'], checked as boolean)
                      }
                    />
                    <Label htmlFor="procurement-goodsReceipts" className="cursor-pointer text-sm">
                      Goods Receipts
                    </Label>
                  </div>
                </CardContent>
              )}
            </Card>
          </CardContent>
        )}
      </Card>

      {/* Facilities */}
      <Card>
        <div className="flex items-center space-x-2 p-3">
          <button
            type="button"
            onClick={() => toggleExpand('facilities')}
            className="p-0.5 hover:bg-gray-100 rounded"
          >
            {expanded.has('facilities') ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
          <Checkbox
            id="facilities"
            checked={isChecked(['facilities', 'access'])}
            ref={(el) => {
              if (el) {
                (el as HTMLInputElement).indeterminate = isIndeterminate(['facilities']);
              }
            }}
            onCheckedChange={(checked) =>
              updatePermission(['facilities', 'access'], checked as boolean)
            }
          />
          <Label htmlFor="facilities" className="font-medium cursor-pointer">
            Facilities
          </Label>
        </div>
        {expanded.has('facilities') && (
          <CardContent className="pl-8 space-y-2">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="facilities-fitness"
                checked={isChecked(['facilities', 'fitness'])}
                onCheckedChange={(checked) =>
                  updatePermission(['facilities', 'fitness'], checked as boolean)
                }
              />
              <Label htmlFor="facilities-fitness" className="cursor-pointer">
                Fitness Center
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="facilities-pool"
                checked={isChecked(['facilities', 'pool'])}
                onCheckedChange={(checked) =>
                  updatePermission(['facilities', 'pool'], checked as boolean)
                }
              />
              <Label htmlFor="facilities-pool" className="cursor-pointer">
                Swimming Pool
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="facilities-restaurant"
                checked={isChecked(['facilities', 'restaurant'])}
                onCheckedChange={(checked) =>
                  updatePermission(['facilities', 'restaurant'], checked as boolean)
                }
              />
              <Label htmlFor="facilities-restaurant" className="cursor-pointer">
                Restaurant
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="facilities-spa"
                checked={isChecked(['facilities', 'spa'])}
                onCheckedChange={(checked) =>
                  updatePermission(['facilities', 'spa'], checked as boolean)
                }
              />
              <Label htmlFor="facilities-spa" className="cursor-pointer">
                Spa & Wellness
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="facilities-laundry"
                checked={isChecked(['facilities', 'laundry'])}
                onCheckedChange={(checked) =>
                  updatePermission(['facilities', 'laundry'], checked as boolean)
                }
              />
              <Label htmlFor="facilities-laundry" className="cursor-pointer">
                Laundry Service
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="facilities-parking"
                checked={isChecked(['facilities', 'parking'])}
                onCheckedChange={(checked) =>
                  updatePermission(['facilities', 'parking'], checked as boolean)
                }
              />
              <Label htmlFor="facilities-parking" className="cursor-pointer">
                Parking
              </Label>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Finance */}
      <Card>
        <div className="flex items-center space-x-2 p-3">
          <button
            type="button"
            onClick={() => toggleExpand('finance')}
            className="p-0.5 hover:bg-gray-100 rounded"
          >
            {expanded.has('finance') ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
          <Checkbox
            id="finance"
            checked={isChecked(['finance', 'access'])}
            ref={(el) => {
              if (el) {
                (el as HTMLInputElement).indeterminate = isIndeterminate(['finance']);
              }
            }}
            onCheckedChange={(checked) =>
              updatePermission(['finance', 'access'], checked as boolean)
            }
          />
          <Label htmlFor="finance" className="font-medium cursor-pointer">
            Finance & Reports
          </Label>
        </div>
        {expanded.has('finance') && (
          <CardContent className="pl-8 space-y-2">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="finance-expenses"
                checked={isChecked(['finance', 'expenses'])}
                onCheckedChange={(checked) =>
                  updatePermission(['finance', 'expenses'], checked as boolean)
                }
              />
              <Label htmlFor="finance-expenses" className="cursor-pointer">
                Expenses
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="finance-unexpectedIncome"
                checked={isChecked(['finance', 'unexpectedIncome'])}
                onCheckedChange={(checked) =>
                  updatePermission(['finance', 'unexpectedIncome'], checked as boolean)
                }
              />
              <Label htmlFor="finance-unexpectedIncome" className="cursor-pointer">
                Unexpected Income
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="finance-reports"
                checked={isChecked(['finance', 'reports'])}
                onCheckedChange={(checked) =>
                  updatePermission(['finance', 'reports'], checked as boolean)
                }
              />
              <Label htmlFor="finance-reports" className="cursor-pointer">
                Reports
              </Label>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Staff */}
      <div className="flex items-center space-x-2">
        <Checkbox
          id="staff"
          checked={isChecked(['staff'])}
          onCheckedChange={(checked) => updatePermission(['staff'], checked as boolean)}
        />
        <Label htmlFor="staff" className="font-medium cursor-pointer">
          Staff Management
        </Label>
      </div>

      {/* Settings */}
      <div className="flex items-center space-x-2">
        <Checkbox
          id="settings"
          checked={isChecked(['settings'])}
          onCheckedChange={(checked) => updatePermission(['settings'], checked as boolean)}
        />
        <Label htmlFor="settings" className="font-medium cursor-pointer">
          Settings
        </Label>
      </div>
    </div>
  );
}
