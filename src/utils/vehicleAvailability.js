import API_BASE_URL from '../config/api';

const INACTIVE_STATUSES = new Set(['cancelled', 'rejected', 'completed']);

const formatShortDate = (isoDate) => {
  if (!isoDate) return '';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

/**
 * Fetch active non-PII booking date windows from the backend for a vehicle type.
 */
export async function fetchBookedStatusMap(vehicleType) {
  const byId = new Map();
  const byName = new Map();

  try {
    const query = vehicleType ? `?vehicle_type=${encodeURIComponent(vehicleType)}` : '';
    const response = await fetch(`${API_BASE_URL}/api/vehicles/booked-status${query}`);
    if (!response.ok) return { byId, byName };
    const data = await response.json();
    const list = Array.isArray(data?.booked) ? data.booked : [];

    list.forEach((entry) => {
      const idKey = String(entry.vehicle_id || '').trim();
      const nameKey = String(entry.vehicle_name || '').trim().toLowerCase();
      if (idKey) {
        const existing = byId.get(idKey) || [];
        existing.push(entry);
        byId.set(idKey, existing);
      }
      if (nameKey) {
        const existing = byName.get(nameKey) || [];
        existing.push(entry);
        byName.set(nameKey, existing);
      }
    });
  } catch (_) {
    // Offline fallback uses localStorage state
  }

  return { byId, byName };
}

/**
 * Derive current-day and upcoming reservation status for a vehicle card or modal.
 */
export function getVehicleBookingState(vehicle, bookedStatusMap) {
  const todayIso = new Date().toISOString().split('T')[0];
  const idKey = String(vehicle?.id || '').trim();
  const nameKey = String(vehicle?.name || '').trim().toLowerCase();

  const rangesMap = new Map();
  const addRange = (start, end, status) => {
    if (!start || !end || end < todayIso) return;
    if (INACTIVE_STATUSES.has(String(status || '').trim().toLowerCase())) return;
    const key = `${start}_${end}`;
    if (!rangesMap.has(key)) {
      rangesMap.set(key, {
        start_date: start,
        end_date: end,
        status: status || 'Booked',
        is_booked_today: start <= todayIso && todayIso <= end,
      });
    }
  };

  if (bookedStatusMap) {
    const fromId = bookedStatusMap.byId?.get(idKey) || [];
    const fromName = bookedStatusMap.byName?.get(nameKey) || [];
    [...fromId, ...fromName].forEach((b) => addRange(b.start_date, b.end_date, b.status));
  }

  const localDetails = vehicle?.bookingDetails;
  if (localDetails?.startDate && localDetails?.endDate) {
    addRange(localDetails.startDate, localDetails.endDate, localDetails.status);
  }

  const bookedRanges = Array.from(rangesMap.values()).sort((a, b) =>
    a.start_date.localeCompare(b.start_date)
  );

  const hasValidLocalLock = Boolean(
    vehicle?.isBooked &&
      vehicle?.bookedUntil &&
      Number(vehicle.bookedUntil) > Date.now()
  );

  const isBookedToday =
    bookedRanges.some((r) => r.is_booked_today) || hasValidLocalLock;
  const hasUpcomingBooking = bookedRanges.length > 0;

  const primaryRange =
    bookedRanges.find((r) => r.is_booked_today) || bookedRanges[0] || null;
  const bookedSummary = primaryRange
    ? `${formatShortDate(primaryRange.start_date)} – ${formatShortDate(primaryRange.end_date)}`
    : '';

  return {
    bookedRanges,
    isBookedToday,
    hasUpcomingBooking,
    primaryRange,
    bookedSummary,
    statusLabel: isBookedToday
      ? 'Booked Today'
      : hasUpcomingBooking
      ? 'Reserved'
      : 'Available',
  };
}
