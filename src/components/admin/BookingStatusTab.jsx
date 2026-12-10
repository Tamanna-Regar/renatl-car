import React from 'react';

export default function BookingStatusTab({ bookings, theme }) {
  const parseLocalDay = (value) => {
    if (!value) return null;
    const match = String(value).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? null
      : new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  };

  // Helper function returning exact booking category based on dates and status
  const getBookingStatus = (booking) => {
    const rawStatus = String(booking.status || booking.bookingStatus || '').trim();
    const normalized = rawStatus.toLowerCase();

    if (normalized === 'rejected' || normalized === 'cancelled') {
      return rawStatus;
    }

    const now = new Date();
    const currentDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const pickupDateStr = booking.pickupDate || booking.startDate || booking.start_date || booking.fromDate;
    const returnDateStr = booking.returnDate || booking.endDate || booking.end_date || booking.toDate;

    const pickup = parseLocalDay(pickupDateStr);
    const returnDate = parseLocalDay(returnDateStr);

    if (!pickup || !returnDate) {
      return rawStatus || 'Upcoming';
    }

    if (currentDate > returnDate) {
      return 'Closed';
    }

    if (currentDate >= pickup && currentDate <= returnDate) {
      return 'Running';
    }

    if (normalized === 'confirmed' || booking.isConfirmed) {
      return 'Confirmed';
    }

    return 'Upcoming';
  };

  const trackedBookings = (bookings || []).filter((booking) => {
    const status = getBookingStatus(booking);
    return ['Upcoming', 'Confirmed', 'Running', 'Closed'].includes(status);
  });

  return (
    <div
      style={{
        background: theme.cardBg,
        padding: '20px',
        borderRadius: '10px',
        border: `1px solid ${theme.border}`,
      }}
    >
      {/* HEADER */}
      <div style={{ marginBottom: '20px' }}>
        <h2 style={{ margin: 0, color: theme.textPrimary, fontSize: '1.2rem' }}>
          Booking Status
        </h2>
        <p style={{ margin: '5px 0 0', color: theme.textMuted, fontSize: '0.75rem' }}>
          Manage upcoming, confirmed, running and closed bookings
        </p>
      </div>

      {/* SUMMARY CARDS */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '15px',
          marginBottom: '20px',
        }}
      >
        {['Upcoming', 'Confirmed', 'Running', 'Closed'].map((statusKey) => {
          const count = (bookings || []).filter(
            (booking) => getBookingStatus(booking) === statusKey
          ).length;

          let statusColor = '#eab308';
          if (statusKey === 'Confirmed') statusColor = '#22c55e';
          else if (statusKey === 'Running') statusColor = '#3b82f6';
          else if (statusKey === 'Closed') statusColor = '#64748b';

          return (
            <div
              key={statusKey}
              style={{
                background: theme.surfaceAlt,
                padding: '15px',
                borderRadius: '8px',
                border: `1px solid ${theme.border}`,
              }}
            >
              <div style={{ color: theme.textMuted, fontSize: '0.75rem', marginBottom: '8px' }}>
                {statusKey}
              </div>
              <div style={{ color: statusColor, fontSize: '1.5rem', fontWeight: 'bold' }}>
                {count}
              </div>
              <div style={{ color: theme.textSoft, fontSize: '0.65rem', marginTop: '3px' }}>
                Bookings
              </div>
            </div>
          );
        })}
      </div>

      {/* BOOKING TABLE */}
      <div style={{ width: '100%', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem' }}>
          <thead>
            <tr
              style={{
                background: theme.surfaceAlt,
                borderBottom: `1px solid ${theme.border}`,
              }}
            >
              <th style={{ padding: '12px', textAlign: 'left', color: theme.textMuted, fontWeight: '600' }}>#</th>
              <th style={{ padding: '12px', textAlign: 'left', color: theme.textMuted, fontWeight: '600' }}>Customer</th>
              <th style={{ padding: '12px', textAlign: 'left', color: theme.textMuted, fontWeight: '600' }}>Vehicle</th>
              <th style={{ padding: '12px', textAlign: 'left', color: theme.textMuted, fontWeight: '600' }}>Pickup Date</th>
              <th style={{ padding: '12px', textAlign: 'left', color: theme.textMuted, fontWeight: '600' }}>Return Date</th>
              <th style={{ padding: '12px', textAlign: 'left', color: theme.textMuted, fontWeight: '600' }}>Amount</th>
              <th style={{ padding: '12px', textAlign: 'center', color: theme.textMuted, fontWeight: '600' }}>Status</th>
            </tr>
          </thead>

          <tbody>
            {trackedBookings.map((booking, index) => {
              const currentStatus = getBookingStatus(booking);

              let statusColor = '#eab308';
              if (currentStatus === 'Confirmed') statusColor = '#22c55e';
              else if (currentStatus === 'Running') statusColor = '#3b82f6';
              else if (currentStatus === 'Closed') statusColor = '#64748b';

              return (
                <tr
                  key={booking._id || booking.id || index}
                  style={{ borderBottom: `1px solid ${theme.border}` }}
                >
                  <td style={{ padding: '12px', color: theme.textSoft }}>{index + 1}</td>
                  <td style={{ padding: '12px', color: theme.textPrimary }}>
                    <div style={{ fontWeight: '600' }}>
                      {booking.userName || booking.customerName || 'Customer'}
                    </div>
                    <div style={{ fontSize: '0.65rem', color: theme.textSoft, marginTop: '2px' }}>
                      {booking.userEmail || booking.email || '-'}
                    </div>
                  </td>
                  <td style={{ padding: '12px', color: theme.textPrimary }}>
                    {booking.vehicleName || booking.vehicle || 'Vehicle'}
                  </td>
                  <td style={{ padding: '12px', color: theme.textSecondary }}>
                    {booking.pickupDate || booking.startDate || booking.fromDate || '-'}
                  </td>
                  <td style={{ padding: '12px', color: theme.textSecondary }}>
                    {booking.returnDate || booking.endDate || booking.toDate || '-'}
                  </td>
                  <td style={{ padding: '12px', color: theme.textPrimary, fontWeight: '600' }}>
                    ₹{booking.totalAmount || booking.amount || booking.totalPrice || booking.price || '0'}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '5px 12px',
                        borderRadius: '20px',
                        background: `${statusColor}22`,
                        color: statusColor,
                        fontSize: '0.65rem',
                        fontWeight: '700',
                      }}
                    >
                      {currentStatus}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {trackedBookings.length === 0 && (
          <div
            style={{
              textAlign: 'center',
              padding: '40px',
              color: theme.textMuted,
              fontSize: '0.8rem',
            }}
          >
            No bookings found.
          </div>
        )}
      </div>
    </div>
  );
}
