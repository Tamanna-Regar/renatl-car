import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import API_BASE_URL from '../config/api';
import AdminSidebar from '../components/admin/AdminSidebar';
import DashboardTab from '../components/admin/DashboardTab';
import MaintenanceTab from '../components/admin/MaintenanceTab';
import VehiclesTab from '../components/admin/VehiclesTab';
import BookingsTab from '../components/admin/BookingsTab';
import BookingOrderTab from '../components/admin/BookingOrderTab';
import BookingHistoryTab from '../components/admin/BookingHistoryTab';
import BookingStatusTab from '../components/admin/BookingStatusTab';
import ExtensionsTab from '../components/admin/ExtensionsTab';
import RevenueTab from '../components/admin/RevenueTab';
import OverdueTab from '../components/admin/OverdueTab';
import UsersTab from '../components/admin/UsersTab';
import VerificationTab from '../components/admin/VerificationTab';
import CalendarTab from '../components/admin/CalendarTab';
import DamageTab from '../components/admin/DamageTab';
import SettingsTab from '../components/admin/SettingsTab';

const TAB_TITLES = {
  dashboard: 'Dashboard',
  bookings: 'Bookings List',
  vehicles: 'Vehicles Fleet',
  maintenance: 'Maintenance Work Orders',
  'booking order': 'Booking Order',
  'booking history': 'Booking History',
  'booking status': 'Booking Status',
  extensions: 'Rental Extensions',
  revenue: 'Revenue Analytics',
  overdue: 'Overdue Tracker',
  damage: 'Damage Reports',
  users: 'Registered Users',
  verification: 'Driver Verification',
  calendar: 'Calendar',
  settings: 'Settings',
};

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const navigate = useNavigate();
  const [orderSubTab, setOrderSubTab] = useState('all');

  const [stats, setStats] = useState({
    totalCars: 0,
    availableCars: 0,
    rentedCars: 0,
    totalBikes: 0,
    availableBikes: 0,
    rentedBikes: 0,
    utilizationRate: '0%',
  });

  const [bookings, setBookings] = useState([]);
  const [backendMaintenanceAlerts, setBackendMaintenanceAlerts] = useState([]);
  const [analyticsSummary, setAnalyticsSummary] = useState(null);
  const [branchAnalytics, setBranchAnalytics] = useState({ branches: [], total_revenue: 0 });
  const [overdueBookings, setOverdueBookings] = useState(() =>
    JSON.parse(localStorage.getItem('overdueBookings') || '[]')
  );
  const [historySearchTerm, setHistorySearchTerm] = useState('');
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);

  useEffect(() => {
    const checkOverdueBookings = () => {
      const localBookings = JSON.parse(localStorage.getItem('allBookings') || '[]');
      const sourceBookings = bookings.length > 0 ? bookings : localBookings;
      const activeRentStatuses = new Set(['confirmed', 'active', 'payment received', 'overdue']);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const overdueList = sourceBookings.filter((booking) => {
        const endRaw = booking.endDate || booking.end_date;
        if (!endRaw) return false;
        const status = String(booking.status || booking.bookingStatus || '').trim().toLowerCase();
        if (!activeRentStatuses.has(status)) return false;

        const endDate = new Date(endRaw);
        if (isNaN(endDate.getTime())) return false;
        endDate.setHours(0, 0, 0, 0);

        return endDate < today;
      }).map((booking) => ({
        ...booking,
        userEmail: booking.userEmail || booking.user_email || '',
        vehicleName: booking.vehicleName || booking.vehicle_name || 'Vehicle',
        endDate: booking.endDate || booking.end_date,
      }));

      setOverdueBookings(overdueList);
      localStorage.setItem('overdueBookings', JSON.stringify(overdueList));
    };

    checkOverdueBookings();

    const handleOverdueUpdate = () => {
      checkOverdueBookings();
    };

    window.addEventListener('overdueBookingsUpdated', handleOverdueUpdate);
    return () => {
      window.removeEventListener('overdueBookingsUpdated', handleOverdueUpdate);
    };
  }, [bookings]);

  const [vehicles, setVehicles] = useState(() =>
    JSON.parse(localStorage.getItem('fleetVehicles') || '[]')
  );
  const [maintenanceOrders, setMaintenanceOrders] = useState([]);
  const [maintenanceForm, setMaintenanceForm] = useState({
    vehicleId: '',
    vehicleName: '',
    vehicleType: 'car',
    issue: '',
    mechanic: '',
    scheduledDate: '',
    partsCost: '',
    labourCost: '',
    notes: '',
  });

  const [newVehicle, setNewVehicle] = useState({
    name: '',
    brand: '',
    model: '',
    year: '',
    category: 'SUV',
    type: 'car',
    pricePerDay: '',
    transmission: 'Automatic',
    fuelType: 'Petrol',
    seatingCapacity: '',
    engineCc: '',
    mileageKmpl: '',
    helmetIncluded: false,
    helmetCount: '0',
    batteryRangeKm: '',
    location: 'Delhi',
    description: '',
    image: '',
    odometer: '',
    lastServiceKm: '',
    serviceIntervalKm: '5000',
    nextServiceDate: '',
    status: 'Available',
  });

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [viewingVehicle, setViewingVehicle] = useState(null);

  const [settings, setSettings] = useState(() => {
    const savedSettings = JSON.parse(localStorage.getItem('appSettings') || '{}');
    return {
      adminName: 'Admin',
      companyName: 'Ride Easy',
      notificationsEnabled: true,
      darkTheme: true,
      maxExtensions: '2',
      currency: 'INR',
      notifNewBooking: true,
      notifReturnDue: true,
      notifOverdue: true,
      notifExtensionReq: true,
      notifVerification: true,
      notifCompleted: true,
      ...savedSettings,
    };
  });

  const [calendarDate, setCalendarDate] = useState(new Date());
  const [calendarView, setCalendarView] = useState('month');
  const [calendarFilters, setCalendarFilters] = useState({
    Confirmed: true,
    Pending: true,
    Rejected: true,
    Overdue: true,
  });

  const theme = settings.darkTheme
    ? {
        pageBg: '#090d16',
        sidebarBg: '#0e1424',
        cardBg: '#111827',
        surface: '#1f2937',
        surfaceAlt: '#161e2e',
        inputBg: '#0f172a',
        border: '#1f2937',
        borderStrong: '#374151',
        divider: '#334155',
        textPrimary: '#ffffff',
        textSecondary: '#e2e8f0',
        textMuted: '#94a3b8',
        textSoft: '#64748b',
        inputText: '#ffffff',
        onAccent: '#ffffff',
      }
    : {
        pageBg: '#f8fafc',
        sidebarBg: '#ffffff',
        cardBg: '#ffffff',
        surface: '#f1f5f9',
        surfaceAlt: '#f8fafc',
        inputBg: '#ffffff',
        border: '#e2e8f0',
        borderStrong: '#cbd5e1',
        divider: '#cbd5e1',
        textPrimary: '#0f172a',
        textSecondary: '#334155',
        textMuted: '#475569',
        textSoft: '#64748b',
        inputText: '#0f172a',
        onAccent: '#ffffff',
      };

  const [users, setUsers] = useState([]);

  const [verifications, setVerifications] = useState(() => {
    const savedUsers = JSON.parse(localStorage.getItem('registeredUsers') || '[]');
    return savedUsers.map((user) => ({
      id: user.id,
      driverName: user.name,
      licenseNo: user.licenseNo || 'Not Provided',
      docStatus: user.docStatus || user.verificationStatus || 'Unverified',
      email: user.email,
      phone: user.phone,
      documentUrl: user.documentUrl || '',
    }));
  });

  useEffect(() => {
    const loadDashboardData = async () => {
      const localBookings = JSON.parse(localStorage.getItem('allBookings') || '[]');
      const savedBikes = JSON.parse(localStorage.getItem('rentEasyBikesList') || '[]');
      const savedCars = JSON.parse(localStorage.getItem('rentEasyCarsList') || '[]');
      const fleetVehicles = JSON.parse(localStorage.getItem('fleetVehicles') || '[]');

      let backendBookings = [];
      let backendVehicles = [];
      try {
        const [bRes, vRes, alertsRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/bookings`, {
            headers: { Authorization: `Bearer ${localStorage.getItem('accessToken') || ''}` },
          }),
          fetch(`${API_BASE_URL}/api/vehicles`),
          fetch(`${API_BASE_URL}/api/fleet-health/alerts`),
        ]);
        if (bRes.ok) {
          const bData = await bRes.json();
          backendBookings = Array.isArray(bData) ? bData : bData.bookings || [];
          backendBookings = backendBookings.map((b) => ({
            ...b,
            bookingId: b.bookingId || b._id || b.id,
            userName: b.userName || b.user_name,
            phone: b.phone || b.user_phone || b.userNumber,
            vehicleName: b.vehicleName || b.vehicle_name,
            vehicleType: b.vehicleType || b.vehicle_type,
            startDate: b.startDate || b.start_date,
            endDate: b.endDate || b.end_date,
            totalDays: b.totalDays ?? b.total_days,
            totalPrice: b.totalPrice ?? b.total_price,
            userEmail: b.userEmail || b.user_email,
            pickupLocation: b.pickupLocation || b.pickup_location,
            zipCode: b.zipCode || b.zip_code,
            createdAt: b.createdAt || b.created_at,
          }));
        }
        if (vRes.ok) {
          const vData = await vRes.json();
          backendVehicles = Array.isArray(vData) ? vData : vData.vehicles || [];
        }
        if (alertsRes.ok) {
          const alertsData = await alertsRes.json();
          setBackendMaintenanceAlerts(Array.isArray(alertsData.alerts) ? alertsData.alerts : []);
        }
      } catch (e) {
        // Backend unavailable, use localStorage only
      }

      const taggedCars = savedCars.map((c) => ({ ...c, type: c.type || 'car' }));
      const taggedBikes = savedBikes.map((b) => ({ ...b, type: b.type || 'bike' }));
      const taggedFleet = fleetVehicles.map((v) => ({ ...v, type: v.type || 'car' }));
      const taggedBackend = backendVehicles.map((v) => ({ ...v, type: v.type || 'car' }));

      const fleetMap = new Map();
      [...taggedBackend, ...taggedFleet, ...taggedCars, ...taggedBikes].forEach((item, idx) => {
        const key = item.name
          ? `${String(item.name).trim().toLowerCase()}::${String(item.type || 'car').trim().toLowerCase()}`
          : String(item._id || item.id || `veh-${idx}`);
        const prev = fleetMap.get(key);
        fleetMap.set(key, prev ? { ...item, ...prev } : item);
      });
      const uniqueFleet = Array.from(fleetMap.values()).map((item, idx) => ({
        ...item,
        uniqueId: item.id || item._id || `veh-${idx}`,
      }));

      setVehicles(uniqueFleet);
      try {
        const maintenanceResponse = await fetch(`${API_BASE_URL}/api/admin/maintenance`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('accessToken') || ''}` },
        });
        if (maintenanceResponse.ok) {
          const maintenanceData = await maintenanceResponse.json();
          setMaintenanceOrders(maintenanceData.work_orders || []);
        }
      } catch (error) {
        console.error('Maintenance work orders sync failed:', error);
      }

      const seen = new Set();
      const combinedBookings = [...backendBookings, ...localBookings].filter((b) => {
        const idKey = String(b?._id || b?.bookingId || b?.id || '');
        const fallbackKey = `${b?.vehicleName}-${b?.startDate}-${b?.userEmail || b?.user_email}`;
        const key = idKey || fallbackKey;
        if (seen.has(key) || seen.has(fallbackKey)) return false;
        seen.add(key);
        seen.add(fallbackKey);
        return true;
      });

      setBookings(combinedBookings);

      const totalCarsCount = uniqueFleet.filter((v) => v.type && v.type.toLowerCase() === 'car').length;
      const totalBikesCount = uniqueFleet.filter((v) => v.type && v.type.toLowerCase() === 'bike').length;
      const activeStatuses = ['confirmed', 'running', 'upcoming', 'active', 'payment received'];

      const rentedCarNames = new Set();
      const rentedBikeNames = new Set();
      combinedBookings.forEach((b) => {
        const status = (b.status || b.bookingStatus || '').toLowerCase();
        if (!activeStatuses.includes(status)) return;
        const type = (b.vehicleType || b.vehicle_type || '').toLowerCase();
        const nameKey = String(b.vehicleName || b.vehicle_name || b.vehicleId || '').trim().toLowerCase();
        if (!nameKey) return;
        if (type === 'bike' || (!type && uniqueFleet.some((v) => v.name?.toLowerCase() === nameKey && v.type?.toLowerCase() === 'bike'))) {
          rentedBikeNames.add(nameKey);
        } else {
          rentedCarNames.add(nameKey);
        }
      });

      const rentedCarsCount = rentedCarNames.size;
      const rentedBikesCount = rentedBikeNames.size;

      const availableCarsCount = Math.max(0, totalCarsCount - rentedCarsCount);
      const availableBikesCount = Math.max(0, totalBikesCount - rentedBikesCount);
      const totalCount = totalCarsCount + totalBikesCount;
      const totalRented = rentedCarsCount + rentedBikesCount;
      const utilRate = totalCount > 0 ? ((totalRented / totalCount) * 100).toFixed(2) + '%' : '0%';

      setStats({
        totalCars: totalCarsCount,
        availableCars: availableCarsCount,
        rentedCars: rentedCarsCount,
        totalBikes: totalBikesCount,
        availableBikes: availableBikesCount,
        rentedBikes: rentedBikesCount,
        utilizationRate: utilRate,
      });

      try {
        const analyticsResponse = await fetch(`${API_BASE_URL}/api/dashboard-stats`);
        if (analyticsResponse.ok) {
          const analytics = await analyticsResponse.json();
          setAnalyticsSummary(analytics);
          if (totalCount === 0 && analytics.utilizationRate) {
            setStats((prev) => ({
              ...prev,
              utilizationRate: analytics.utilizationRate,
            }));
          }
        }
      } catch (error) {
        console.error('Analytics sync failed:', error);
      }

      const localUsers = JSON.parse(localStorage.getItem('registeredUsers') || '[]');
      let backendUsers = [];
      try {
        const usersRes = await fetch(`${API_BASE_URL}/api/admin/users`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('accessToken') || ''}` },
        });
        if (usersRes.ok) {
          const usersData = await usersRes.json();
          backendUsers = Array.isArray(usersData.users) ? usersData.users : [];
        }
      } catch (e) {
        // Fallback to localStorage users
      }

      const mergedUserMap = new Map();
      [...localUsers, ...backendUsers].forEach((u, idx) => {
        const key = String(u.email || u.id || `user-${idx}`).trim().toLowerCase();
        const prev = mergedUserMap.get(key) || {};
        const docStatus = u.docStatus || u.verificationStatus || prev.docStatus || 'Unverified';
        mergedUserMap.set(key, {
          ...prev,
          ...u,
          id: u.id || prev.id || `usr-${idx}`,
          name: u.name || prev.name || 'User',
          driverName: u.driverName || u.name || prev.driverName || 'User',
          licenseNo: u.licenseNo || prev.licenseNo || 'Not Provided',
          docStatus,
          verificationStatus: docStatus,
          documentUrl: u.documentUrl || prev.documentUrl || '',
        });
      });
      const mergedUsers = Array.from(mergedUserMap.values());
      setUsers(mergedUsers);
      setVerifications(mergedUsers);
    };

    loadDashboardData();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'revenue') return;
    fetch(`${API_BASE_URL}/api/admin/branch-analytics`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('accessToken') || ''}` },
    })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('Branch analytics unavailable'))))
      .then((data) => setBranchAnalytics(data))
      .catch(() => setBranchAnalytics({ branches: [], total_revenue: 0 }));
  }, [activeTab]);

  const getVehicleHealth = (vehicle) => {
    const odometer = Number(vehicle.odometer ?? vehicle.mileage ?? vehicle.kilometers ?? 0);
    const serviceIntervalKm = Number(vehicle.serviceIntervalKm ?? vehicle.serviceInterval ?? 5000);
    const lastServiceKm = Number(vehicle.lastServiceKm ?? Math.max(0, odometer - 2000));
    const nextServiceDate = vehicle.nextServiceDate ? new Date(vehicle.nextServiceDate) : null;
    const usageRatio = serviceIntervalKm > 0 ? Math.max(0, Math.min(1.2, (odometer - lastServiceKm) / serviceIntervalKm)) : 0;
    const daysRemaining = nextServiceDate ? Math.ceil((nextServiceDate - new Date()) / 86400000) : 999;

    let status = 'Healthy';
    let score = '#22c55e';
    let label = 'Good';
    let healthScore = 100;
    const issues = [];

    const isMaintenance = String(vehicle.status || '').toLowerCase() === 'maintenance';
    if (isMaintenance || usageRatio >= 0.85 || daysRemaining <= 7) {
      status = 'Critical';
      score = '#ef4444';
      label = 'Service due';
      issues.push('Immediate service attention required');
    } else if (usageRatio >= 0.6 || daysRemaining <= 20) {
      status = 'Warning';
      score = '#f59e0b';
      label = 'Monitor';
      issues.push('Preventive maintenance should be scheduled');
    }

    if (usageRatio >= 0.85) healthScore -= 35;
    else if (usageRatio >= 0.6) healthScore -= 18;
    if (daysRemaining <= 7) healthScore -= 35;
    else if (daysRemaining <= 20) healthScore -= 18;
    if (isMaintenance) {
      healthScore -= 25;
      issues.push('Vehicle is marked for maintenance');
    }

    const recommendedAction =
      status === 'Critical'
        ? 'Remove from rental inventory until serviced'
        : status === 'Warning'
        ? 'Schedule preventive maintenance'
        : 'Keep in active rental rotation';

    return {
      name: vehicle.name || vehicle.title || 'Vehicle',
      status,
      score,
      label,
      odometer,
      usageRatio,
      daysRemaining,
      healthScore: Math.max(0, healthScore),
      issues,
      recommendedAction,
    };
  };

  const fleetHealthSummary = useMemo(() => {
    const healthItems = vehicles.map(getVehicleHealth);
    const localAlerts = healthItems
      .filter((item) => item.status !== 'Healthy')
      .sort((a, b) => a.healthScore - b.healthScore);
    return {
      items: healthItems,
      alerts: backendMaintenanceAlerts.length
        ? backendMaintenanceAlerts.map((alert) => ({
            name: alert.vehicle,
            status: alert.severity,
            healthScore: alert.health_score,
            issues: alert.issues,
            recommendedAction: alert.recommended_action,
          }))
        : localAlerts,
      healthy: healthItems.filter((item) => item.status === 'Healthy').length,
      warning: healthItems.filter((item) => item.status === 'Warning').length,
      critical: healthItems.filter((item) => item.status === 'Critical').length,
      total: healthItems.length,
      averageScore: healthItems.length
        ? Math.round(healthItems.reduce((total, item) => total + item.healthScore, 0) / healthItems.length)
        : 0,
    };
  }, [vehicles, backendMaintenanceAlerts]);

  const handleStatusChange = async (index, newStatus, reason = '') => {
    const updatedBookings = [...bookings];
    const targetBooking = updatedBookings[index];
    if (!targetBooking) return;

    const vehicleName = targetBooking.vehicleName;
    const formattedStatus = newStatus.toLowerCase();

    updatedBookings[index].status = newStatus;
    updatedBookings[index].bookingStatus = newStatus;

    if (formattedStatus === 'confirmed') {
      updatedBookings[index].confirmedAt = new Date().toISOString();
    }

    if (formattedStatus === 'rejected' && reason) {
      updatedBookings[index].rejectionReason = reason;
      updatedBookings[index].rejectedAt = new Date().toISOString();
      if (updatedBookings[index].bookingDetails) {
        updatedBookings[index].bookingDetails.rejectionReason = reason;
      }
    }

    setBookings(updatedBookings);
    localStorage.setItem('allBookings', JSON.stringify(updatedBookings));

    const backendId = targetBooking._id || targetBooking.bookingId || targetBooking.id;
    if (backendId && /^[a-f0-9]{24}$/i.test(String(backendId))) {
      try {
        await fetch(`${API_BASE_URL}/api/bookings/${backendId}/status`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('accessToken') || ''}`,
          },
          body: JSON.stringify({
            status: newStatus,
            booking_status: newStatus,
            rejection_reason: formattedStatus === 'rejected' ? reason || null : null,
          }),
        });
      } catch (err) {
        console.error('Backend status sync failed:', err);
      }
    }

    const targetId = String(targetBooking._id || targetBooking.bookingId || targetBooking.id || '');
    const targetEmail = String(targetBooking.userEmail || targetBooking.user_email || '').trim().toLowerCase();
    const matchesTargetBooking = (b) => {
      const bId = String(b?._id || b?.bookingId || b?.booking_id || b?.id || '');
      if (targetId && bId && bId === targetId) return true;
      const bEmail = String(b?.userEmail || b?.user_email || '').trim().toLowerCase();
      const bStart = b?.startDate || b?.start_date || '';
      const tStart = targetBooking.startDate || targetBooking.start_date || '';
      return b?.vehicleName === vehicleName && bEmail === targetEmail && (!tStart || bStart === tStart);
    };

    const syncUserBookingsKey = (storageKey) => {
      const list = JSON.parse(localStorage.getItem(storageKey) || '[]');
      let changed = false;
      const updated = list.map((b) => {
        if (matchesTargetBooking(b)) {
          changed = true;
          return {
            ...b,
            status: newStatus,
            rejectionReason: formattedStatus === 'rejected' ? reason || b.rejectionReason : b.rejectionReason,
            bookingDetails: b.bookingDetails
              ? {
                  ...b.bookingDetails,
                  status: formattedStatus,
                  rejectionReason:
                    formattedStatus === 'rejected' ? reason || b.bookingDetails.rejectionReason : b.bookingDetails.rejectionReason,
                }
              : b.bookingDetails,
          };
        }
        return b;
      });
      if (changed) {
        localStorage.setItem(storageKey, JSON.stringify(updated));
      }
      return changed;
    };

    const updatedLegacy = syncUserBookingsKey('userBookings');
    const updatedScoped = targetEmail ? syncUserBookingsKey(`userBookings_${targetEmail}`) : false;
    if (updatedLegacy || updatedScoped) {
      window.dispatchEvent(new Event('userBookingsUpdated'));
    }
    window.dispatchEvent(new Event('bookingsUpdated'));

    const isNowBooked = formattedStatus !== 'rejected';

    const overdueList = updatedBookings.filter((booking) => {
      if (!booking.endDate) return false;
      const st = String(booking.status || booking.bookingStatus || '').toLowerCase();
      if (!['confirmed', 'active', 'payment received', 'overdue'].includes(st)) return false;

      const today = new Date();
      const endDate = new Date(booking.endDate);
      today.setHours(0, 0, 0, 0);
      endDate.setHours(0, 0, 0, 0);

      return endDate < today;
    });

    setOverdueBookings(overdueList);
    localStorage.setItem('overdueBookings', JSON.stringify(overdueList));
    window.dispatchEvent(new Event('overdueBookingsUpdated'));

    const updateVehicleListStorage = (storageKey, eventName) => {
      const savedList = localStorage.getItem(storageKey);
      if (!savedList) return;
      let items = JSON.parse(savedList);
      let updated = false;
      items = items.map((item) => {
        if (item.name === vehicleName) {
          updated = true;
          return {
            ...item,
            isBooked: isNowBooked ? Boolean(item.isBooked) : false,
            bookedUntil: isNowBooked ? item.bookedUntil : null,
            status: isNowBooked ? item.status : 'Available',
            bookingDetails: isNowBooked && item.bookingDetails
              ? {
                  ...item.bookingDetails,
                  status: newStatus,
                }
              : null,
          };
        }
        return item;
      });
      if (updated) {
        localStorage.setItem(storageKey, JSON.stringify(items));
        window.dispatchEvent(new Event(eventName));
      }
    };

    updateVehicleListStorage('rentEasyCarsList', 'rentEasyCarsUpdated');
    updateVehicleListStorage('rentEasyBikesList', 'rentEasyBikesUpdated');
  };

  const createMaintenanceOrder = async (event) => {
    event.preventDefault();
    const response = await fetch(`${API_BASE_URL}/api/admin/maintenance`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem('accessToken') || ''}`,
      },
      body: JSON.stringify({
        vehicle_id: maintenanceForm.vehicleId,
        vehicle_name: maintenanceForm.vehicleName,
        vehicle_type: maintenanceForm.vehicleType,
        issue: maintenanceForm.issue,
        mechanic: maintenanceForm.mechanic,
        scheduled_date: maintenanceForm.scheduledDate,
        parts_cost: Number(maintenanceForm.partsCost || 0),
        labour_cost: Number(maintenanceForm.labourCost || 0),
        notes: maintenanceForm.notes,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      alert(data.detail || 'Maintenance order could not be created.');
      return;
    }
    setMaintenanceOrders((current) => [data.work_order, ...current]);
    setVehicles((current) =>
      current.map((vehicle) =>
        vehicle.name === maintenanceForm.vehicleName ? { ...vehicle, status: 'Maintenance' } : vehicle
      )
    );
    setMaintenanceForm({
      vehicleId: '',
      vehicleName: '',
      vehicleType: 'car',
      issue: '',
      mechanic: '',
      scheduledDate: '',
      partsCost: '',
      labourCost: '',
      notes: '',
    });
  };

  const updateMaintenanceOrder = async (order, status) => {
    const response = await fetch(
      `${API_BASE_URL}/api/admin/maintenance/${order.work_order_id}?status=${status}`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${localStorage.getItem('accessToken') || ''}` },
      }
    );
    if (!response.ok) return;
    setMaintenanceOrders((current) =>
      current.map((item) => (item.work_order_id === order.work_order_id ? { ...item, status } : item))
    );
    if (status === 'completed') {
      setVehicles((current) =>
        current.map((vehicle) =>
          vehicle.name === order.vehicle_name ? { ...vehicle, status: 'Available' } : vehicle
        )
      );
    }
  };

  const handleAddVehicle = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('accessToken') || '';
    const vehicleToAdd = {
      ...newVehicle,
      id: String(Date.now()),
      uniqueId: `veh-${Date.now()}`,
      price_per_day: Number(newVehicle.pricePerDay || 0),
      pricePerDay: Number(newVehicle.pricePerDay || 0),
      odometer: Number(newVehicle.odometer || 0),
      lastServiceKm: Number(newVehicle.lastServiceKm || 0),
      serviceIntervalKm: Number(newVehicle.serviceIntervalKm || 5000),
      nextServiceDate: newVehicle.nextServiceDate || '',
      engineCc: Number(newVehicle.engineCc || 0),
      mileageKmpl: Number(newVehicle.mileageKmpl || 0),
      helmetIncluded: Boolean(newVehicle.helmetIncluded),
      helmetCount: Number(newVehicle.helmetCount || 0),
      batteryRangeKm: Number(newVehicle.batteryRangeKm || 0),
      status: newVehicle.status || 'Available',
    };

    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/vehicles`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(vehicleToAdd),
      });
      if (response.ok) {
        const data = await response.json();
        if (data.vehicle) {
          vehicleToAdd._id = data.vehicle._id || data.id;
          vehicleToAdd.id = data.id || data.vehicle.id;
          vehicleToAdd.uniqueId = data.id || vehicleToAdd.uniqueId;
        }
      }
    } catch (err) {
      console.error('Add vehicle API error:', err);
    }

    const existingFleet = JSON.parse(localStorage.getItem('fleetVehicles') || '[]');
    const updatedFleet = [...existingFleet, vehicleToAdd];
    localStorage.setItem('fleetVehicles', JSON.stringify(updatedFleet));
    setVehicles((prev) => [...prev, vehicleToAdd]);
    setNewVehicle({
      name: '',
      brand: '',
      model: '',
      year: '',
      category: 'SUV',
      type: 'car',
      pricePerDay: '',
      transmission: 'Automatic',
      fuelType: 'Petrol',
      seatingCapacity: '',
      status: 'Available',
      description: '',
      image: '',
      odometer: '',
      lastServiceKm: '',
      serviceIntervalKm: '5000',
      nextServiceDate: '',
      engineCc: '',
      mileageKmpl: '',
      helmetIncluded: false,
      helmetCount: '0',
      batteryRangeKm: '',
      location: 'Delhi',
    });
    setShowAddModal(false);
  };

  const handleUpdateVehicle = async (e) => {
    e.preventDefault();
    if (!editingVehicle) return;
    const token = localStorage.getItem('accessToken') || '';
    const targetId = editingVehicle._id || editingVehicle.id;
    if (targetId) {
      try {
        await fetch(`${API_BASE_URL}/api/admin/vehicles/${encodeURIComponent(targetId)}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            ...editingVehicle,
            price_per_day: Number(editingVehicle.pricePerDay || editingVehicle.price_per_day || 0),
          }),
        });
      } catch (err) {
        console.error('Update vehicle API error:', err);
      }
    }
    const updatedFleet = vehicles.map((v) => (v.uniqueId === editingVehicle.uniqueId ? editingVehicle : v));
    setVehicles(updatedFleet);
    localStorage.setItem('fleetVehicles', JSON.stringify(updatedFleet.filter((v) => !v._id)));
    setEditingVehicle(null);
  };

  const handleDeleteVehicle = async (vehicle, index) => {
    const token = localStorage.getItem('accessToken') || '';
    const targetId = vehicle?._id || vehicle?.id;
    if (targetId) {
      try {
        await fetch(`${API_BASE_URL}/api/admin/vehicles/${encodeURIComponent(targetId)}`, {
          method: 'DELETE',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
      } catch (err) {
        console.error('Delete vehicle API error:', err);
      }
    }
    const updatedFleet = vehicles.filter((_, i) => i !== index);
    setVehicles(updatedFleet);
    localStorage.setItem('fleetVehicles', JSON.stringify(updatedFleet.filter((v) => !v._id)));
  };

  const handleVerificationAction = async (id, status) => {
    const targetRecord =
      verifications.find((v) => v.id === id || v.email === id) ||
      users.find((u) => u.id === id || u.email === id);

    const matchesUser = (u) =>
      u.id === id || (targetRecord?.email && u.email === targetRecord.email);

    setVerifications((prev) =>
      prev.map((v) => (matchesUser(v) ? { ...v, docStatus: status, verificationStatus: status } : v))
    );
    setUsers((prev) =>
      prev.map((u) => (matchesUser(u) ? { ...u, docStatus: status, verificationStatus: status } : u))
    );

    const savedUsers = JSON.parse(localStorage.getItem('registeredUsers') || '[]');
    const savedIndex = savedUsers.findIndex(matchesUser);
    if (savedIndex >= 0) {
      savedUsers[savedIndex].docStatus = status;
      savedUsers[savedIndex].verificationStatus = status;
      localStorage.setItem('registeredUsers', JSON.stringify(savedUsers));
    }

    const userEmail = targetRecord?.email || '';
    const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
    if (currentUser.id === id || (userEmail && currentUser.email === userEmail)) {
      currentUser.docStatus = status;
      currentUser.verificationStatus = status;
      localStorage.setItem('user', JSON.stringify(currentUser));
      window.dispatchEvent(new Event('profileUpdated'));
    }

    const identifier = userEmail || id;
    if (identifier) {
      try {
        await fetch(`${API_BASE_URL}/api/admin/users/${encodeURIComponent(identifier)}/verify`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('accessToken') || ''}`,
          },
          body: JSON.stringify({ status }),
        });
      } catch (e) {
        console.error('Verification API Error:', e);
      }
    }
  };

  const handleSettingsChange = (e) => {
    const { name, value, type, checked } = e.target;
    setSettings((prev) => {
      const updated = { ...prev, [name]: type === 'checkbox' ? checked : value };
      localStorage.setItem('appSettings', JSON.stringify(updated));
      return updated;
    });
  };

  const handleLogout = () => {
    ['accessToken', 'isLoggedIn', 'role', 'user', 'userRole'].forEach((k) =>
      localStorage.removeItem(k)
    );
    navigate('/login');
  };

  const revenueData = useMemo(() => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const dataMap = {};
    months.forEach((m) => (dataMap[m] = { name: m, cars: 0, bikes: 0 }));

    if (bookings.length > 0) {
      bookings.forEach((b) => {
        const status = String(b.status || b.bookingStatus || '').trim().toLowerCase();
        if (status === 'rejected' || status === 'cancelled') return;

        const dateStr = b.startDate || b.start_date || b.bookingDetails?.startDate || b.createdAt || b.created_at;
        if (!dateStr) return;
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return;

        const monthName = months[date.getMonth()];
        const type = (b.vehicleType || b.vehicle_type || b.bookingDetails?.vehicleType || '').toLowerCase();
        const price = Number(b.totalAmount ?? b.totalPrice ?? b.total_price ?? b.bookingDetails?.totalPrice ?? b.price ?? 0);

        if (type === 'bike') {
          dataMap[monthName].bikes += price;
        } else {
          dataMap[monthName].cars += price;
        }
      });
      return Object.values(dataMap);
    }

    if (analyticsSummary?.monthlyRevenue && analyticsSummary.monthlyRevenue.length > 0) {
      return analyticsSummary.monthlyRevenue.map((item) => ({
        name: item.name,
        cars: Number(item.revenue || 0),
        bikes: 0,
      }));
    }

    return Object.values(dataMap);
  }, [bookings, analyticsSummary]);

  return (
    <div
      style={{
        display: 'flex',
        width: '100vw',
        minWidth: '100vw',
        height: '100vh',
        background: theme.pageBg,
        color: theme.textMuted,
        fontFamily: 'Segoe UI, sans-serif',
        textAlign: 'left',
        overflow: 'hidden',
        transition: 'background 0.3s, color 0.3s',
        colorScheme: settings.darkTheme ? 'dark' : 'light',
        margin: 0,
        padding: 0,
        boxSizing: 'border-box',
        position: 'fixed',
        top: 0,
        left: 0,
      }}
    >
      <AdminSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        handleLogout={handleLogout}
        theme={theme}
      />

      {/* MAIN CONTENT AREA */}
      <div style={{ flex: 1, padding: '25px', overflowY: 'auto', height: '100vh', boxSizing: 'border-box' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '25px',
            borderBottom: `1px solid ${theme.border}`,
            paddingBottom: '20px',
          }}
        >
          <div>
            <h1 style={{ color: theme.textPrimary, fontSize: '1.5rem', margin: '0 0 5px 0' }}>
              {TAB_TITLES[activeTab] || 'Dashboard'}
            </h1>
            <p style={{ fontSize: '0.85rem', color: theme.textMuted, margin: 0 }}>
              Manage active rentals, fleet health, and pending requests
            </p>
          </div>

          {analyticsSummary && (
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <div style={{ background: theme.surface, border: `1px solid ${theme.borderStrong}`, borderRadius: '10px', padding: '10px 14px', minWidth: '130px' }}>
                <div style={{ fontSize: '0.72rem', color: theme.textMuted, fontWeight: '600', marginBottom: '2px' }}>Revenue</div>
                <div style={{ fontSize: '1.05rem', color: theme.textPrimary, fontWeight: '700' }}>
                  ₹{Number(analyticsSummary.revenueTotal || 0).toLocaleString('en-IN')}
                </div>
              </div>
              <div style={{ background: theme.surface, border: `1px solid ${theme.borderStrong}`, borderRadius: '10px', padding: '10px 14px', minWidth: '130px' }}>
                <div style={{ fontSize: '0.72rem', color: theme.textMuted, fontWeight: '600', marginBottom: '2px' }}>Cancelled</div>
                <div style={{ fontSize: '1.05rem', color: theme.textPrimary, fontWeight: '700' }}>
                  {analyticsSummary.cancelledBookings || 0}
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  background: '#2563eb',
                  color: theme.onAccent,
                  borderRadius: '50%',
                  width: '35px',
                  height: '35px',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  fontWeight: 'bold',
                  fontSize: '0.85rem',
                }}
              >
                {(settings.adminName || 'A').charAt(0).toUpperCase()}
              </div>
              <div>
                <div style={{ color: theme.textPrimary, fontSize: '0.85rem', fontWeight: '600' }}>
                  {settings.adminName || 'Admin'}
                </div>
                <div style={{ fontSize: '0.65rem', color: theme.textSoft }}>Administrator</div>
              </div>
            </div>
          </div>
        </div>

        {activeTab === 'dashboard' && (
          <DashboardTab
            stats={stats}
            bookings={bookings}
            fleetHealthSummary={fleetHealthSummary}
            revenueData={revenueData}
            theme={theme}
          />
        )}

        {activeTab === 'maintenance' && (
          <MaintenanceTab
            maintenanceOrders={maintenanceOrders}
            maintenanceForm={maintenanceForm}
            setMaintenanceForm={setMaintenanceForm}
            createMaintenanceOrder={createMaintenanceOrder}
            updateMaintenanceOrder={updateMaintenanceOrder}
            vehicles={vehicles}
            theme={theme}
          />
        )}

        {activeTab === 'vehicles' && (
          <VehiclesTab
            vehicles={vehicles}
            newVehicle={newVehicle}
            setNewVehicle={setNewVehicle}
            handleAddVehicle={handleAddVehicle}
            handleUpdateVehicle={handleUpdateVehicle}
            handleDeleteVehicle={handleDeleteVehicle}
            editingVehicle={editingVehicle}
            setEditingVehicle={setEditingVehicle}
            viewingVehicle={viewingVehicle}
            setViewingVehicle={setViewingVehicle}
            showAddModal={showAddModal}
            setShowAddModal={setShowAddModal}
            fleetHealthSummary={fleetHealthSummary}
            theme={theme}
          />
        )}

        {activeTab === 'bookings' && (
          <BookingsTab bookings={bookings} handleStatusChange={handleStatusChange} theme={theme} />
        )}

        {activeTab === 'booking order' && (
          <BookingOrderTab
            bookings={bookings}
            handleStatusChange={handleStatusChange}
            orderSubTab={orderSubTab}
            setOrderSubTab={setOrderSubTab}
            theme={theme}
          />
        )}

        {activeTab === 'booking history' && (
          <BookingHistoryTab
            bookings={bookings}
            historySearchTerm={historySearchTerm}
            setHistorySearchTerm={setHistorySearchTerm}
            selectedBooking={selectedBooking}
            setSelectedBooking={setSelectedBooking}
            isViewModalOpen={isViewModalOpen}
            setIsViewModalOpen={setIsViewModalOpen}
            handleStatusChange={handleStatusChange}
            theme={theme}
          />
        )}

        {activeTab === 'booking status' && <BookingStatusTab bookings={bookings} theme={theme} />}

        {activeTab === 'extensions' && (
          <ExtensionsTab bookings={bookings} theme={theme} />
        )}

        {activeTab === 'revenue' && (
          <RevenueTab
            revenueData={revenueData}
            branchAnalytics={branchAnalytics}
            bookings={bookings}
            analyticsSummary={analyticsSummary}
            theme={theme}
          />
        )}

        {activeTab === 'overdue' && (
          <OverdueTab overdueBookings={overdueBookings} users={users} theme={theme} />
        )}

        {activeTab === 'users' && <UsersTab users={users} theme={theme} />}

        {activeTab === 'verification' && (
          <VerificationTab
            verifications={verifications}
            handleVerificationAction={handleVerificationAction}
            theme={theme}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarTab
            bookings={bookings}
            calendarDate={calendarDate}
            setCalendarDate={setCalendarDate}
            calendarView={calendarView}
            setCalendarView={setCalendarView}
            calendarFilters={calendarFilters}
            setCalendarFilters={setCalendarFilters}
            settings={settings}
            theme={theme}
          />
        )}

        {activeTab === 'damage' && <DamageTab theme={theme} />}

        {activeTab === 'settings' && (
          <SettingsTab settings={settings} handleSettingsChange={handleSettingsChange} theme={theme} />
        )}
      </div>
    </div>
  );
}
