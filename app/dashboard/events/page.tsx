'use client';

import { useState, useMemo, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Calendar, Search, MoreVertical, Edit, Trash2, Eye, X, ArrowUpDown, ArrowUp, ArrowDown, Download, Loader2 } from 'lucide-react';
import { useVenues } from '@/hooks/useVenues';
import { useEventBookings } from '@/hooks/useEventBookings';
import { Venue, EventBooking, EventStatus, VenueType } from '@/types';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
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
import { formatCurrency } from '@/lib/utils';
import { VenueFormDialog } from '@/components/events/VenueFormDialog';
import { EventBookingFormDialog } from '@/components/events/EventBookingFormDialog';
import { BookingDetailsDialog } from '@/components/events/BookingDetailsDialog';

// Status badge colors
const venueStatusColors = {
  active: 'bg-green-100 text-green-800 border-green-200',
  inactive: 'bg-gray-100 text-gray-800 border-gray-200',
};

const bookingStatusColors: Record<EventStatus, string> = {
  inquiry: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  confirmed: 'bg-blue-100 text-blue-800 border-blue-200',
  in_progress: 'bg-purple-100 text-purple-800 border-purple-200',
  completed: 'bg-green-100 text-green-800 border-green-200',
  cancelled: 'bg-red-100 text-red-800 border-red-200',
};

type VenueSortField = 'name' | 'type' | 'capacity' | 'status';
type BookingSortField = 'eventDate' | 'eventName' | 'totalCost' | 'status';
type SortDirection = 'asc' | 'desc';

export default function EventsPage() {
  const { venues, loading: venuesLoading, deleteVenue } = useVenues();
  const { bookings, loading: bookingsLoading, updateBookingStatus, deleteBooking } = useEventBookings();
  
  // Tab state
  const [activeTab, setActiveTab] = useState('venues');
  
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  
  // Filter state
  const [venueTypeFilter, setVenueTypeFilter] = useState<VenueType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<EventStatus | 'all'>('all');
  const [dateRangeFilter, setDateRangeFilter] = useState<{ start: string; end: string }>({ start: '', end: '' });
  
  // Sort state
  const [venueSortField, setVenueSortField] = useState<VenueSortField | null>(null);
  const [venueSortDirection, setVenueSortDirection] = useState<SortDirection>('asc');
  const [bookingSortField, setBookingSortField] = useState<BookingSortField | null>(null);
  const [bookingSortDirection, setBookingSortDirection] = useState<SortDirection>('asc');
  
  // Dialog state
  const [isVenueDialogOpen, setIsVenueDialogOpen] = useState(false);
  const [editingVenue, setEditingVenue] = useState<Venue | null>(null);
  const [isBookingDialogOpen, setIsBookingDialogOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<EventBooking | null>(null);
  const [isBookingDetailsOpen, setIsBookingDetailsOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<EventBooking | null>(null);
  
  // Delete confirmation state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{ type: 'venue' | 'booking'; id: string; name: string } | null>(null);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Calculate revenue stats matching main dashboard logic
  const revenueStats = useMemo(() => {
    // Total Event Revenue: Sum of totalCost from bookings with status 'confirmed' or 'completed'
    const totalRevenue = bookings
      .filter(b => b.status === 'confirmed' || b.status === 'completed')
      .reduce((sum, b) => sum + (Number(b.totalCost) || 0), 0);

    // Pending Revenue: Sum of totalCost from bookings with status 'inquiry'
    const pendingRevenue = bookings
      .filter(b => b.status === 'inquiry')
      .reduce((sum, b) => sum + (Number(b.totalCost) || 0), 0);

    // Average Booking Value
    const averageBookingValue = bookings.length > 0
      ? bookings.reduce((sum, b) => sum + (Number(b.totalCost) || 0), 0) / bookings.length
      : 0;

    // Revenue This Month
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const revenueThisMonth = bookings
      .filter(b => {
        const eventDate = new Date(b.eventDate);
        return (b.status === 'confirmed' || b.status === 'completed') &&
               eventDate >= startOfMonth;
      })
      .reduce((sum, b) => sum + (Number(b.totalCost) || 0), 0);

    return {
      totalRevenue,
      pendingRevenue,
      averageBookingValue,
      revenueThisMonth,
    };
  }, [bookings]);

  // Filter and sort venues
  const filteredAndSortedVenues = useMemo(() => {
    let filtered = venues.filter(venue => {
      // Search filter
      const matchesSearch = !debouncedSearchQuery ||
        venue.name.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        venue.type.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        venue.location.toLowerCase().includes(debouncedSearchQuery.toLowerCase());
      
      // Type filter
      const matchesType = venueTypeFilter === 'all' || venue.type === venueTypeFilter;
      
      return matchesSearch && matchesType;
    });

    // Sort
    if (venueSortField) {
      filtered.sort((a, b) => {
        let comparison = 0;
        switch (venueSortField) {
          case 'name':
            comparison = a.name.localeCompare(b.name);
            break;
          case 'type':
            comparison = a.type.localeCompare(b.type);
            break;
          case 'capacity':
            comparison = a.capacity - b.capacity;
            break;
          case 'status':
            comparison = (a.isActive ? 1 : 0) - (b.isActive ? 1 : 0);
            break;
        }
        return venueSortDirection === 'asc' ? comparison : -comparison;
      });
    }

    return filtered;
  }, [venues, debouncedSearchQuery, venueTypeFilter, venueSortField, venueSortDirection]);

  // Filter and sort bookings
  const filteredAndSortedBookings = useMemo(() => {
    let filtered = bookings.filter(booking => {
      // Search filter
      const matchesSearch = !debouncedSearchQuery ||
        booking.eventName.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        booking.organizerName.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        booking.venueName.toLowerCase().includes(debouncedSearchQuery.toLowerCase());
      
      // Status filter
      const matchesStatus = statusFilter === 'all' || booking.status === statusFilter;
      
      // Date range filter
      let matchesDateRange = true;
      if (dateRangeFilter.start) {
        const startDate = new Date(dateRangeFilter.start);
        startDate.setHours(0, 0, 0, 0);
        const eventDate = new Date(booking.eventDate);
        eventDate.setHours(0, 0, 0, 0);
        if (eventDate < startDate) matchesDateRange = false;
      }
      if (dateRangeFilter.end) {
        const endDate = new Date(dateRangeFilter.end);
        endDate.setHours(23, 59, 59, 999);
        const eventDate = new Date(booking.eventDate);
        eventDate.setHours(0, 0, 0, 0);
        if (eventDate > endDate) matchesDateRange = false;
      }
      
      return matchesSearch && matchesStatus && matchesDateRange;
    });

    // Sort
    if (bookingSortField) {
      filtered.sort((a, b) => {
        let comparison = 0;
        switch (bookingSortField) {
          case 'eventDate':
            comparison = a.eventDate.getTime() - b.eventDate.getTime();
            break;
          case 'eventName':
            comparison = a.eventName.localeCompare(b.eventName);
            break;
          case 'totalCost':
            comparison = a.totalCost - b.totalCost;
            break;
          case 'status':
            comparison = a.status.localeCompare(b.status);
            break;
        }
        return bookingSortDirection === 'asc' ? comparison : -comparison;
      });
    }

    return filtered;
  }, [bookings, debouncedSearchQuery, statusFilter, dateRangeFilter, bookingSortField, bookingSortDirection]);

  // Handle sorting
  const handleVenueSort = (field: VenueSortField) => {
    if (venueSortField === field) {
      setVenueSortDirection(venueSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setVenueSortField(field);
      setVenueSortDirection('asc');
    }
  };

  const handleBookingSort = (field: BookingSortField) => {
    if (bookingSortField === field) {
      setBookingSortDirection(bookingSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setBookingSortField(field);
      setBookingSortDirection('asc');
    }
  };

  const getSortIcon = (field: VenueSortField | BookingSortField, currentField: VenueSortField | BookingSortField | null, direction: SortDirection) => {
    if (currentField !== field) return <ArrowUpDown className="h-4 w-4 ml-1 opacity-50" />;
    return direction === 'asc' ? <ArrowUp className="h-4 w-4 ml-1" /> : <ArrowDown className="h-4 w-4 ml-1" />;
  };

  // Handle delete
  const handleDelete = async () => {
    if (!itemToDelete) return;
    try {
      if (itemToDelete.type === 'venue') {
        await deleteVenue(itemToDelete.id);
        toast.success('Venue deleted successfully');
      } else {
        await deleteBooking(itemToDelete.id);
        toast.success('Booking deleted successfully');
      }
      setDeleteDialogOpen(false);
      setItemToDelete(null);
    } catch (error) {
      toast.error('Failed to delete');
    }
  };

  // Handle status update
  const handleStatusUpdate = async (bookingId: string, newStatus: EventStatus) => {
    try {
      await updateBookingStatus(bookingId, newStatus);
      toast.success(`Booking status updated to ${newStatus.replace('_', ' ')}`);
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  // Export bookings to CSV
  const exportBookingsToCSV = () => {
    const headers = ['Event Name', 'Organizer', 'Venue', 'Date', 'Start Time', 'End Time', 'Attendees', 'Total Cost', 'Deposit', 'Balance', 'Status'];
    const rows = filteredAndSortedBookings.map(booking => [
      booking.eventName,
      booking.organizerName,
      booking.venueName,
      booking.eventDate.toLocaleDateString('en-US'),
      booking.startTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      booking.endTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      booking.numberOfAttendees.toString(),
      booking.totalCost.toString(),
      (booking.depositPaid || 0).toString(),
      (booking.totalCost - (booking.depositPaid || 0)).toString(),
      booking.status,
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `event-bookings-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Bookings exported to CSV');
  };

  // Format date/time
  const formatDateTime = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Stats
  const stats = {
    totalVenues: venues.length,
    activeVenues: venues.filter(v => v.isActive).length,
    totalBookings: bookings.length,
    upcomingBookings: bookings.filter(b => new Date(b.eventDate) >= new Date()).length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Events & Meetings</h1>
          <p className="text-gray-600 mt-1">Manage venues and event bookings</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Venues</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalVenues}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Active Venues</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.activeVenues}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Bookings</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalBookings}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Upcoming</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.upcomingBookings}</div>
            </CardContent>
          </Card>
        </div>

        {/* Revenue Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total Event Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{formatCurrency(revenueStats.totalRevenue)}</div>
              <p className="text-xs text-gray-500 mt-1">Confirmed & Completed</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Pending Revenue</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{formatCurrency(revenueStats.pendingRevenue)}</div>
              <p className="text-xs text-gray-500 mt-1">Inquiries</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Average Booking</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(revenueStats.averageBookingValue)}</div>
              <p className="text-xs text-gray-500 mt-1">Per booking</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">This Month</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{formatCurrency(revenueStats.revenueThisMonth)}</div>
              <p className="text-xs text-gray-500 mt-1">Revenue this month</p>
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="venues">Venues</TabsTrigger>
            <TabsTrigger value="bookings">Event Bookings</TabsTrigger>
          </TabsList>

          {/* Venues Tab */}
          <TabsContent value="venues" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <CardTitle>Venues</CardTitle>
                  <Button onClick={() => {
                    setEditingVenue(null);
                    setIsVenueDialogOpen(true);
                  }}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Venue
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Filters */}
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search venues by name, type, or location..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2"
                      >
                        <X className="h-4 w-4 text-gray-400 hover:text-gray-600" />
                      </button>
                    )}
                  </div>
                  <Select value={venueTypeFilter} onValueChange={(value) => setVenueTypeFilter(value as VenueType | 'all')}>
                    <SelectTrigger className="w-full md:w-48">
                      <SelectValue placeholder="Filter by type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      <SelectItem value="meeting_room">Meeting Room</SelectItem>
                      <SelectItem value="conference_hall">Conference Hall</SelectItem>
                      <SelectItem value="ballroom">Ballroom</SelectItem>
                      <SelectItem value="outdoor">Outdoor</SelectItem>
                      <SelectItem value="rooftop">Rooftop</SelectItem>
                      <SelectItem value="restaurant_private">Restaurant Private</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {/* Table */}
                {venuesLoading ? (
                  <div className="text-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-gray-400" />
                    <p className="text-gray-600">Loading venues...</p>
                  </div>
                ) : filteredAndSortedVenues.length === 0 ? (
                  <div className="text-center py-12">
                    <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600 mb-2">No venues found</p>
                    <p className="text-sm text-gray-500">Try adjusting your search or filters</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>
                          <button
                            onClick={() => handleVenueSort('name')}
                            className="flex items-center hover:text-gray-900"
                          >
                            Name
                            {getSortIcon('name', venueSortField, venueSortDirection)}
                          </button>
                        </TableHead>
                        <TableHead>
                          <button
                            onClick={() => handleVenueSort('type')}
                            className="flex items-center hover:text-gray-900"
                          >
                            Type
                            {getSortIcon('type', venueSortField, venueSortDirection)}
                          </button>
                        </TableHead>
                        <TableHead>
                          <button
                            onClick={() => handleVenueSort('capacity')}
                            className="flex items-center hover:text-gray-900"
                          >
                            Capacity
                            {getSortIcon('capacity', venueSortField, venueSortDirection)}
                          </button>
                        </TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead>Amenities</TableHead>
                        <TableHead>Rates</TableHead>
                        <TableHead>
                          <button
                            onClick={() => handleVenueSort('status')}
                            className="flex items-center hover:text-gray-900"
                          >
                            Status
                            {getSortIcon('status', venueSortField, venueSortDirection)}
                          </button>
                        </TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAndSortedVenues.map((venue) => (
                        <TableRow key={venue.id}>
                          <TableCell className="font-medium">{venue.name}</TableCell>
                          <TableCell className="capitalize">{venue.type.replace('_', ' ')}</TableCell>
                          <TableCell>{venue.capacity}</TableCell>
                          <TableCell>{venue.location}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {venue.amenities && venue.amenities.length > 0 ? (
                                venue.amenities.slice(0, 2).map((amenity, idx) => (
                                  <Badge key={idx} variant="secondary" className="text-xs">
                                    {amenity}
                                  </Badge>
                                ))
                              ) : (
                                <span className="text-gray-400 text-sm">None</span>
                              )}
                              {venue.amenities && venue.amenities.length > 2 && (
                                <Badge variant="secondary" className="text-xs">
                                  +{venue.amenities.length - 2}
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              {venue.hourlyRate && (
                                <div className="text-gray-600">{formatCurrency(venue.hourlyRate)}/hr</div>
                              )}
                              {venue.dailyRate && (
                                <div className="text-gray-600">{formatCurrency(venue.dailyRate)}/day</div>
                              )}
                              {!venue.hourlyRate && !venue.dailyRate && (
                                <span className="text-gray-400">Not set</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge className={venue.isActive ? venueStatusColors.active : venueStatusColors.inactive}>
                              {venue.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm">
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => {
                                    setEditingVenue(venue);
                                    setIsVenueDialogOpen(true);
                                  }}
                                >
                                  <Edit className="h-4 w-4 mr-2" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => {
                                    setItemToDelete({ type: 'venue', id: venue.id, name: venue.name });
                                    setDeleteDialogOpen(true);
                                  }}
                                  className="text-red-600"
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Bookings Tab */}
          <TabsContent value="bookings" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <CardTitle>Event Bookings</CardTitle>
                  <Button onClick={() => {
                    setEditingBooking(null);
                    setIsBookingDialogOpen(true);
                  }}>
                    <Plus className="h-4 w-4 mr-2" />
                    New Booking
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Filters */}
                <div className="space-y-4">
                  {/* Search */}
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search bookings by event name, organizer, or venue..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2"
                      >
                        <X className="h-4 w-4 text-gray-400 hover:text-gray-600" />
                      </button>
                    )}
                  </div>
                  
                  {/* Filter Row */}
                  <div className="flex flex-col md:flex-row gap-4">
                    <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as EventStatus | 'all')}>
                      <SelectTrigger className="w-full md:w-48">
                        <SelectValue placeholder="Filter by status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Status</SelectItem>
                        <SelectItem value="inquiry">Inquiry</SelectItem>
                        <SelectItem value="confirmed">Confirmed</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                    
                    {/* Date Range */}
                    <div className="flex gap-2 flex-1">
                      <Input
                        type="date"
                        placeholder="Start date"
                        value={dateRangeFilter.start}
                        onChange={(e) => setDateRangeFilter({ ...dateRangeFilter, start: e.target.value })}
                        className="flex-1"
                      />
                      <Input
                        type="date"
                        placeholder="End date"
                        value={dateRangeFilter.end}
                        onChange={(e) => setDateRangeFilter({ ...dateRangeFilter, end: e.target.value })}
                        className="flex-1"
                      />
                      {(dateRangeFilter.start || dateRangeFilter.end) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDateRangeFilter({ start: '', end: '' })}
                          className="px-3"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    
                    <Button variant="outline" onClick={exportBookingsToCSV} className="w-full md:w-auto">
                      <Download className="h-4 w-4 mr-2" />
                      Export CSV
                    </Button>
                  </div>
                </div>
                
                {/* Table */}
                {bookingsLoading ? (
                  <div className="text-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-gray-400" />
                    <p className="text-gray-600">Loading bookings...</p>
                  </div>
                ) : filteredAndSortedBookings.length === 0 ? (
                  <div className="text-center py-12">
                    <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600 mb-2">No bookings found</p>
                    <p className="text-sm text-gray-500">Try adjusting your search or filters</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>
                          <button
                            onClick={() => handleBookingSort('eventName')}
                            className="flex items-center hover:text-gray-900"
                          >
                            Event Name
                            {getSortIcon('eventName', bookingSortField, bookingSortDirection)}
                          </button>
                        </TableHead>
                        <TableHead>Organizer</TableHead>
                        <TableHead>Venue</TableHead>
                        <TableHead>
                          <button
                            onClick={() => handleBookingSort('eventDate')}
                            className="flex items-center hover:text-gray-900"
                          >
                            Date & Time
                            {getSortIcon('eventDate', bookingSortField, bookingSortDirection)}
                          </button>
                        </TableHead>
                        <TableHead>Attendees</TableHead>
                        <TableHead>
                          <button
                            onClick={() => handleBookingSort('totalCost')}
                            className="flex items-center hover:text-gray-900"
                          >
                            Total Cost
                            {getSortIcon('totalCost', bookingSortField, bookingSortDirection)}
                          </button>
                        </TableHead>
                        <TableHead>
                          <button
                            onClick={() => handleBookingSort('status')}
                            className="flex items-center hover:text-gray-900"
                          >
                            Status
                            {getSortIcon('status', bookingSortField, bookingSortDirection)}
                          </button>
                        </TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAndSortedBookings.map((booking) => {
                        const balance = booking.totalCost - (booking.depositPaid || 0);
                        return (
                          <TableRow key={booking.id}>
                            <TableCell className="font-medium">{booking.eventName}</TableCell>
                            <TableCell>{booking.organizerName}</TableCell>
                            <TableCell>{booking.venueName}</TableCell>
                            <TableCell>
                              <div className="text-sm">
                                <div>{formatDateTime(booking.eventDate)}</div>
                                <div className="text-gray-500">
                                  {formatTime(booking.startTime)} - {formatTime(booking.endTime)}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>{booking.numberOfAttendees}</TableCell>
                            <TableCell>
                              <div className="text-sm">
                                <div className="font-medium">{formatCurrency(booking.totalCost)}</div>
                                {balance > 0 && (
                                  <div className="text-xs text-orange-600">
                                    Balance: {formatCurrency(balance)}
                                  </div>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col gap-1">
                                <Badge className={bookingStatusColors[booking.status]}>
                                  {booking.status.replace('_', ' ').toUpperCase()}
                                </Badge>
                                <Select
                                  value={booking.status}
                                  onValueChange={(value) => handleStatusUpdate(booking.id, value as EventStatus)}
                                  disabled={bookingsLoading}
                                >
                                  <SelectTrigger className="h-7 text-xs w-32">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="inquiry">Inquiry</SelectItem>
                                    <SelectItem value="confirmed">Confirmed</SelectItem>
                                    <SelectItem value="in_progress">In Progress</SelectItem>
                                    <SelectItem value="completed">Completed</SelectItem>
                                    <SelectItem value="cancelled">Cancelled</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm">
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setSelectedBooking(booking);
                                      setIsBookingDetailsOpen(true);
                                    }}
                                  >
                                    <Eye className="h-4 w-4 mr-2" />
                                    View Details
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setEditingBooking(booking);
                                      setIsBookingDialogOpen(true);
                                    }}
                                  >
                                    <Edit className="h-4 w-4 mr-2" />
                                    Edit
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setItemToDelete({ type: 'booking', id: booking.id, name: booking.eventName });
                                      setDeleteDialogOpen(true);
                                    }}
                                    className="text-red-600"
                                  >
                                    <Trash2 className="h-4 w-4 mr-2" />
                                    Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Dialogs */}
      <VenueFormDialog
        open={isVenueDialogOpen}
        onOpenChange={(open) => {
          setIsVenueDialogOpen(open);
          if (!open) setEditingVenue(null);
        }}
        venue={editingVenue}
      />

      <EventBookingFormDialog
        open={isBookingDialogOpen}
        onOpenChange={(open) => {
          setIsBookingDialogOpen(open);
          if (!open) setEditingBooking(null);
        }}
        booking={editingBooking}
      />

      <BookingDetailsDialog
        open={isBookingDetailsOpen}
        onOpenChange={setIsBookingDetailsOpen}
        booking={selectedBooking}
        onEdit={(booking) => {
          setEditingBooking(booking);
          setIsBookingDialogOpen(true);
        }}
        onDelete={(id) => {
          setItemToDelete({ type: 'booking', id, name: selectedBooking?.eventName || '' });
          setDeleteDialogOpen(true);
        }}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete {itemToDelete?.type === 'venue' ? 'the venue' : 'the booking'} &quot;{itemToDelete?.name}&quot;.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
