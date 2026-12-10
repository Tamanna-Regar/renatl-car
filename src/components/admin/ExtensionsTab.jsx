import React from 'react';

export default function ExtensionsTab({ bookings = [], theme }) {
  const extendedBookings = (bookings || []).filter((b) => Boolean(b?.extended));

  return (
    <div style={{ background: theme.cardBg, padding: '20px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
      <h3 style={{ color: theme.textPrimary, fontSize: '1.1rem', margin: '0 0 4px' }}>Extended Rentals</h3>
      <p style={{ color: theme.textMuted, fontSize: '0.8rem', margin: '0 0 15px' }}>
        Live bookings extended by customers ({extendedBookings.length})
      </p>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
          <thead>
            <tr style={{ borderBottom: `1px solid ${theme.borderStrong}`, color: theme.textMuted }}>
              <th style={{ padding: '12px' }}>User Email</th>
              <th style={{ padding: '12px' }}>Vehicle</th>
              <th style={{ padding: '12px' }}>Dates</th>
              <th style={{ padding: '12px' }}>Days</th>
              <th style={{ padding: '12px' }}>Total Price</th>
              <th style={{ padding: '12px' }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {extendedBookings.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ padding: '24px', textAlign: 'center', color: theme.textSoft }}>
                  No extended bookings yet.
                </td>
              </tr>
            ) : (
              extendedBookings.map((b, idx) => (
                <tr key={b._id || b.bookingId || `ext-${idx}`} style={{ borderBottom: `1px solid ${theme.border}`, color: theme.textSecondary }}>
                  <td style={{ padding: '12px' }}>{b.userEmail || b.user_email || 'N/A'}</td>
                  <td style={{ padding: '12px', fontWeight: '600', color: theme.textPrimary }}>{b.vehicleName || b.vehicle_name || 'Vehicle'}</td>
                  <td style={{ padding: '12px' }}>{b.startDate || b.start_date} to {b.endDate || b.end_date}</td>
                  <td style={{ padding: '12px' }}>{b.totalDays ?? b.total_days ?? '-'} days</td>
                  <td style={{ padding: '12px', color: '#22c55e', fontWeight: '700' }}>₹{b.totalPrice ?? b.total_price ?? 0}</td>
                  <td style={{ padding: '12px' }}>
                    <span style={{ background: 'rgba(59, 130, 246, 0.2)', color: '#38bdf8', padding: '4px 10px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: 'bold' }}>
                      {b.status || 'Confirmed'}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
