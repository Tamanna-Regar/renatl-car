import React from 'react';

export default function BookingHistoryTab({
  bookings,
  historySearchTerm,
  setHistorySearchTerm,
  selectedBooking,
  setSelectedBooking,
  isViewModalOpen,
  setIsViewModalOpen,
  handleStatusChange,
  theme,
}) {
  const bookingList = Array.isArray(bookings) ? bookings : [];

  const historyBookings = bookingList.filter((item) => item && typeof item === 'object');

  const term = String(historySearchTerm || '').trim().toLowerCase();

  const visibleBookings = term
    ? historyBookings.filter((item) => {
        const searchText = [
          item.userName,
          item.userNumber,
          item.phone,
          item.email,
          item.userEmail,
          item.vehicleName,
          item.vehicle,
          item.status,
          item.bookingStatus,
          item.startDate,
          item.endDate,
          item.pickupDate,
          item.returnDate,
          item.pickupLocation,
          item.city,
          item.state,
          item.zipCode,
          item.bookingId,
          item._id,
          item.id,
        ]
          .filter((value) => value !== null && value !== undefined)
          .join(' ')
          .toLowerCase();
        return searchText.includes(term);
      })
    : historyBookings;

  const selectedStatus = selectedBooking
    ? String(selectedBooking.status || selectedBooking.bookingStatus || '').toLowerCase().trim()
    : '';

  return (
    <div
      style={{
        background: theme.cardBg,
        padding: '20px',
        borderRadius: '10px',
        border: `1px solid ${theme.border}`,
        width: '100%',
        boxSizing: 'border-box',
      }}
    >
      {/* HEADER */}
      <div style={{ marginBottom: '20px' }}>
        <h3 style={{ color: theme.textPrimary, fontSize: '1.1rem', margin: 0 }}>
          Booking History
        </h3>
        <p style={{ color: theme.textSoft, fontSize: '0.8rem', margin: '4px 0 0' }}>
          Complete log of every booking ever made
        </p>
      </div>

      {/* SEARCH BAR */}
      <div style={{ marginBottom: '16px' }}>
        <input
          type="text"
          placeholder="Search by name, phone, email, vehicle, status..."
          value={historySearchTerm || ''}
          onChange={(e) => setHistorySearchTerm(e.target.value)}
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '11px 14px',
            fontSize: '0.85rem',
            background: theme.inputBg || theme.bg,
            border: `1px solid ${theme.borderStrong || theme.border}`,
            color: theme.textPrimary,
            borderRadius: '7px',
            outline: 'none',
          }}
        />
      </div>

      {/* TABLE */}
      <div style={{ overflowX: 'auto', width: '100%' }}>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            textAlign: 'left',
            fontSize: '0.85rem',
            minWidth: '900px',
          }}
        >
          <thead>
            <tr
              style={{
                borderBottom: `1px solid ${theme.borderStrong || theme.border}`,
                color: theme.textMuted,
              }}
            >
              <th style={{ padding: '12px' }}>#</th>
              <th style={{ padding: '12px' }}>User Name</th>
              <th style={{ padding: '12px' }}>Phone</th>
              <th style={{ padding: '12px' }}>Email</th>
              <th style={{ padding: '12px' }}>Vehicle</th>
              <th style={{ padding: '12px' }}>From</th>
              <th style={{ padding: '12px' }}>To</th>
              <th style={{ padding: '12px' }}>Amount</th>
              <th style={{ padding: '12px' }}>Status</th>
              <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
            </tr>
          </thead>

          <tbody>
            {visibleBookings.length === 0 ? (
              <tr>
                <td
                  colSpan="10"
                  style={{
                    padding: '40px 20px',
                    textAlign: 'center',
                    color: theme.textSoft,
                  }}
                >
                  {term ? 'No matching bookings found.' : 'No booking history yet.'}
                </td>
              </tr>
            ) : (
              visibleBookings.map((item, idx) => {
                const status = item.status || item.bookingStatus || 'Pending';
                const normalizedStatus = String(status).trim().toLowerCase();
                const amount = item.totalAmount ?? item.totalPrice ?? item.price ?? 0;

                return (
                  <tr
                    key={item._id || item.id || item.bookingId || `history-${idx}`}
                    style={{
                      borderBottom: `1px solid ${theme.border}`,
                      color: theme.textSecondary,
                    }}
                  >
                    <td style={{ padding: '12px', color: theme.textSoft }}>{idx + 1}</td>
                    <td style={{ padding: '12px' }}>{item.userName || item.user_name || item.name || 'N/A'}</td>
                    <td style={{ padding: '12px' }}>{item.userNumber || item.phone || item.user_phone || 'N/A'}</td>
                    <td style={{ padding: '12px' }}>{item.userEmail || item.user_email || item.email || 'N/A'}</td>
                    <td style={{ padding: '12px', fontWeight: '600', color: theme.textPrimary }}>
                      {item.vehicleName || item.vehicle_name || item.vehicle || 'Vehicle'}
                    </td>
                    <td style={{ padding: '12px' }}>
                      {item.startDate || item.start_date || item.pickupDate || item.fromDate || 'N/A'}
                    </td>
                    <td style={{ padding: '12px' }}>
                      {item.endDate || item.end_date || item.returnDate || item.toDate || 'N/A'}
                    </td>
                    <td style={{ padding: '12px', color: '#22c55e', fontWeight: 'bold' }}>
                      ₹{amount}
                    </td>
                    <td style={{ padding: '12px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '5px 10px',
                          borderRadius: '5px',
                          fontSize: '0.7rem',
                          fontWeight: 'bold',
                          background:
                            ['confirmed', 'active', 'completed', 'running'].includes(normalizedStatus)
                              ? 'rgba(34,197,94,0.15)'
                              : ['rejected', 'cancelled'].includes(normalizedStatus)
                              ? 'rgba(239,68,68,0.15)'
                              : ['payment received', 'paid'].includes(normalizedStatus)
                              ? 'rgba(59,130,246,0.15)'
                              : 'rgba(234,179,8,0.15)',
                          color:
                            ['confirmed', 'active', 'completed', 'running'].includes(normalizedStatus)
                              ? '#22c55e'
                              : ['rejected', 'cancelled'].includes(normalizedStatus)
                              ? '#ef4444'
                              : ['payment received', 'paid'].includes(normalizedStatus)
                              ? '#3b82f6'
                              : '#eab308',
                        }}
                      >
                        {status}
                      </span>
                    </td>
                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      <button
                        onClick={() => {
                          setSelectedBooking(item);
                          setIsViewModalOpen(true);
                        }}
                        style={{
                          padding: '6px 12px',
                          background: 'rgba(59,130,246,0.2)',
                          color: '#3b82f6',
                          border: '1px solid rgba(59,130,246,0.4)',
                          borderRadius: '5px',
                          cursor: 'pointer',
                          fontSize: '0.75rem',
                          fontWeight: '600',
                        }}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* VIEW BOOKING MODAL */}
      {isViewModalOpen && selectedBooking && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            background: 'rgba(0,0,0,0.75)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999,
            padding: '20px',
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '700px',
              maxHeight: '90vh',
              overflowY: 'auto',
              background: theme.cardBg || '#1e293b',
              border: `1px solid ${theme.border || '#334155'}`,
              borderRadius: '14px',
              color: theme.textPrimary || '#fff',
              boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
            }}
          >
            {/* MODAL HEADER */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '18px 22px',
                borderBottom: `1px solid ${theme.border}`,
                position: 'sticky',
                top: 0,
                background: theme.cardBg || '#1e293b',
                zIndex: 10,
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: '1.2rem' }}>📋 Booking Details</h2>
                <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: theme.textSoft }}>
                  Complete booking information
                </p>
              </div>
              <button
                onClick={() => {
                  setIsViewModalOpen(false);
                  setSelectedBooking(null);
                }}
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  border: 'none',
                  background: 'rgba(239,68,68,0.15)',
                  color: '#ef4444',
                  cursor: 'pointer',
                  fontSize: '18px',
                  fontWeight: 'bold',
                }}
              >
                ✕
              </button>
            </div>

            {/* MODAL BODY */}
            <div style={{ padding: '22px' }}>
              <div style={{ display: 'flex', gap: '18px', alignItems: 'center', marginBottom: '22px', flexWrap: 'wrap' }}>
                <img
                  src={
                    selectedBooking.image ||
                    selectedBooking.vehicleImage ||
                    selectedBooking.imageUrl ||
                    'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=800&q=80'
                  }
                  alt={selectedBooking.vehicleName || 'Vehicle'}
                  onError={(e) => {
                    e.currentTarget.src =
                      'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=800&q=80';
                  }}
                  style={{
                    width: '180px',
                    height: '120px',
                    objectFit: 'cover',
                    borderRadius: '10px',
                    background: '#000',
                    border: '1px solid #334155',
                  }}
                />
                <div>
                  <h2 style={{ margin: '0 0 8px', color: '#ff8500', fontSize: '1.4rem' }}>
                    {selectedBooking.vehicleName || selectedBooking.vehicle || 'Vehicle'}
                  </h2>
                  <div style={{ color: theme.textSoft, fontSize: '0.85rem' }}>
                    Vehicle Type:{' '}
                    <strong style={{ color: theme.textPrimary }}>
                      {selectedBooking.vehicleType || selectedBooking.type || 'Car'}
                    </strong>
                  </div>
                  <div style={{ marginTop: '6px', color: theme.textSoft, fontSize: '0.85rem' }}>
                    Amount:{' '}
                    <strong style={{ color: '#22c55e' }}>
                      ₹{selectedBooking.totalAmount ?? selectedBooking.totalPrice ?? selectedBooking.price ?? 0}
                    </strong>
                  </div>
                </div>
              </div>

              <div
                style={{
                  marginBottom: '22px',
                  padding: '12px',
                  borderRadius: '8px',
                  background: theme.surfaceAlt,
                  border: `1px solid ${theme.border}`,
                }}
              >
                <strong>Current Status:</strong>{' '}
                <span
                  style={{
                    color:
                      ['rejected', 'cancelled'].includes(selectedStatus)
                        ? '#ef4444'
                        : ['confirmed', 'active', 'completed'].includes(selectedStatus)
                        ? '#22c55e'
                        : ['payment received', 'paid'].includes(selectedStatus)
                        ? '#3b82f6'
                        : '#eab308',
                    fontWeight: 'bold',
                  }}
                >
                  {selectedBooking.status || selectedBooking.bookingStatus || 'Pending'}
                </span>
              </div>

              <h3 style={{ color: '#ff8500', fontSize: '1rem', marginBottom: '12px' }}>
                📅 Booking Information
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: '10px', marginBottom: '22px' }}>
                {[
                  ['Booking ID', selectedBooking.bookingId || selectedBooking._id || selectedBooking.id || 'N/A'],
                  ['Pickup Date', selectedBooking.startDate || selectedBooking.start_date || selectedBooking.pickupDate || 'N/A'],
                  ['Return Date', selectedBooking.endDate || selectedBooking.end_date || selectedBooking.returnDate || 'N/A'],
                  ['Total Days', (selectedBooking.totalDays ?? selectedBooking.total_days) ? `${selectedBooking.totalDays ?? selectedBooking.total_days} days` : 'N/A'],
                  ['Pickup Location', selectedBooking.pickupLocation || selectedBooking.pickup_location || 'N/A'],
                  ['City', selectedBooking.city || 'N/A'],
                  ['State', selectedBooking.state || 'N/A'],
                  ['ZIP Code', selectedBooking.zipCode || selectedBooking.zip_code || 'N/A'],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    style={{
                      padding: '12px',
                      background: theme.surfaceAlt,
                      borderRadius: '7px',
                      border: `1px solid ${theme.border}`,
                    }}
                  >
                    <div style={{ fontSize: '0.7rem', color: theme.textSoft, marginBottom: '4px' }}>{label}</div>
                    <div style={{ fontSize: '0.82rem', color: theme.textPrimary, wordBreak: 'break-word' }}>{value || 'N/A'}</div>
                  </div>
                ))}
              </div>

              <h3 style={{ color: '#ff8500', fontSize: '1rem', marginBottom: '12px' }}>
                👤 User Information
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: '10px', marginBottom: '22px' }}>
                {[
                  ['Full Name', selectedBooking.userName || selectedBooking.user_name || selectedBooking.name || 'N/A'],
                  ['Email', selectedBooking.userEmail || selectedBooking.user_email || selectedBooking.email || 'N/A'],
                  ['Phone', selectedBooking.userNumber || selectedBooking.phone || selectedBooking.user_phone || 'N/A'],
                ].map(([label, value]) => (
                  <div key={label} style={{ padding: '12px', background: theme.surfaceAlt, borderRadius: '7px', border: `1px solid ${theme.border}` }}>
                    <div style={{ fontSize: '0.7rem', color: theme.textSoft, marginBottom: '4px' }}>{label}</div>
                    <div style={{ fontSize: '0.82rem', color: theme.textPrimary, wordBreak: 'break-word' }}>{value || 'N/A'}</div>
                  </div>
                ))}
              </div>

              <h3 style={{ color: '#ff8500', fontSize: '1rem', marginBottom: '12px' }}>
                💳 Payment Information
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: '10px', marginBottom: '22px' }}>
                {[
                  ['Payment Status', selectedBooking.paymentStatus || selectedBooking.payment_status || 'Pending'],
                  ['Transaction ID', selectedBooking.paymentId || selectedBooking.payment_id || 'N/A'],
                  ['Amount', `₹${selectedBooking.totalAmount ?? selectedBooking.totalPrice ?? selectedBooking.price ?? 0}`],
                ].map(([label, value]) => (
                  <div key={label} style={{ padding: '12px', background: theme.surfaceAlt, borderRadius: '7px', border: `1px solid ${theme.border}` }}>
                    <div style={{ fontSize: '0.7rem', color: theme.textSoft, marginBottom: '4px' }}>{label}</div>
                    <div
                      style={{
                        fontSize: '0.82rem',
                        color: label === 'Payment Status' ? '#22c55e' : theme.textPrimary,
                        wordBreak: 'break-word',
                      }}
                    >
                      {value || 'N/A'}
                    </div>
                  </div>
                ))}
              </div>

              <h3 style={{ color: '#ff8500', fontSize: '1rem', marginBottom: '12px' }}>
                🕒 Booking Timeline
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '22px' }}>
                <div style={{ padding: '12px', borderLeft: '3px solid #3b82f6', background: 'rgba(59,130,246,0.08)', borderRadius: '5px' }}>
                  <strong style={{ color: '#3b82f6' }}>📅 Booking Created</strong>
                  <div style={{ fontSize: '0.75rem', color: theme.textSoft, marginTop: '4px' }}>
                    {selectedBooking.createdAt || selectedBooking.bookingCreatedAt || selectedBooking.created_at
                      ? new Date(selectedBooking.createdAt || selectedBooking.bookingCreatedAt || selectedBooking.created_at).toLocaleString()
                      : 'Time not available'}
                  </div>
                </div>

                {(selectedBooking.paidAt || selectedBooking.paymentDate || selectedBooking.paid_at) && (
                  <div style={{ padding: '12px', borderLeft: '3px solid #22c55e', background: 'rgba(34,197,94,0.08)', borderRadius: '5px' }}>
                    <strong style={{ color: '#22c55e' }}>💳 Payment Completed</strong>
                    <div style={{ fontSize: '0.75rem', color: theme.textSoft, marginTop: '4px' }}>
                      {new Date(selectedBooking.paidAt || selectedBooking.paymentDate || selectedBooking.paid_at).toLocaleString()}
                    </div>
                  </div>
                )}

                {(selectedBooking.confirmedAt || selectedBooking.confirmed_at) && (
                  <div style={{ padding: '12px', borderLeft: '3px solid #22c55e', background: 'rgba(34,197,94,0.08)', borderRadius: '5px' }}>
                    <strong style={{ color: '#22c55e' }}>✅ Booking Confirmed</strong>
                    <div style={{ fontSize: '0.75rem', color: theme.textSoft, marginTop: '4px' }}>
                      {new Date(selectedBooking.confirmedAt || selectedBooking.confirmed_at).toLocaleString()}
                    </div>
                  </div>
                )}

                {(selectedBooking.rejectedAt || selectedBooking.rejected_at || selectedBooking.rejectionReason) && (
                  <div style={{ padding: '12px', borderLeft: '3px solid #ef4444', background: 'rgba(239,68,68,0.08)', borderRadius: '5px' }}>
                    <strong style={{ color: '#ef4444' }}>❌ Booking Rejected</strong>
                    <div style={{ fontSize: '0.75rem', color: theme.textSoft, marginTop: '4px' }}>
                      {selectedBooking.rejectedAt || selectedBooking.rejected_at
                        ? new Date(selectedBooking.rejectedAt || selectedBooking.rejected_at).toLocaleString()
                        : 'Rejection time not available'}
                    </div>
                    <div style={{ marginTop: '8px', padding: '9px', background: 'rgba(239,68,68,0.1)', borderRadius: '5px' }}>
                      <strong style={{ color: '#ef4444', fontSize: '0.75rem' }}>Rejection Reason:</strong>
                      <div style={{ color: theme.textSecondary, fontSize: '0.8rem', marginTop: '3px' }}>
                        {selectedBooking.rejectionReason || 'No reason provided'}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {selectedStatus === 'rejected' && (
                <div
                  style={{
                    padding: '14px',
                    background: 'rgba(239,68,68,0.1)',
                    border: '1px solid rgba(239,68,68,0.3)',
                    borderRadius: '8px',
                    marginBottom: '10px',
                  }}
                >
                  <div style={{ color: '#ef4444', fontWeight: 'bold', marginBottom: '6px' }}>Rejection Details</div>
                  <div style={{ fontSize: '0.8rem', color: theme.textSecondary }}>
                    Reason: {selectedBooking.rejectionReason || 'No reason provided'}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: theme.textSecondary, marginTop: '4px' }}>
                    Rejected At:{' '}
                    {selectedBooking.rejectedAt || selectedBooking.rejected_at
                      ? new Date(selectedBooking.rejectedAt || selectedBooking.rejected_at).toLocaleString()
                      : 'N/A'}
                  </div>
                </div>
              )}
            </div>

            {/* MODAL FOOTER */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
                padding: '16px 22px',
                borderTop: `1px solid ${theme.border}`,
                position: 'sticky',
                bottom: 0,
                background: theme.cardBg || '#1e293b',
              }}
            >
              {!['confirmed', 'rejected', 'cancelled', 'completed'].includes(selectedStatus) && (
                <button
                  onClick={() => {
                    const updated = {
                      ...selectedBooking,
                      status: 'Confirmed',
                      bookingStatus: 'Confirmed',
                      confirmedAt: new Date().toISOString(),
                    };
                    setSelectedBooking(updated);
                    if (typeof handleStatusChange === 'function') {
                      const index = Array.isArray(bookings)
                        ? bookings.findIndex(
                            (b) =>
                              String(b?._id || b?.id || b?.bookingId) ===
                              String(selectedBooking._id || selectedBooking.id || selectedBooking.bookingId)
                          )
                        : -1;
                      if (index !== -1) handleStatusChange(index, 'Confirmed');
                    }
                  }}
                  style={{
                    padding: '9px 18px',
                    background: 'rgba(34,197,94,0.15)',
                    color: '#22c55e',
                    border: '1px solid rgba(34,197,94,0.4)',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: '600',
                  }}
                >
                  Approve
                </button>
              )}

              {!['confirmed', 'rejected', 'cancelled', 'completed'].includes(selectedStatus) && (
                <button
                  onClick={() => {
                    const reason = window.prompt('Enter rejection reason:');
                    if (reason === null) return;
                    const finalReason = reason.trim() || 'No reason provided';
                    const updated = {
                      ...selectedBooking,
                      status: 'Rejected',
                      bookingStatus: 'Rejected',
                      rejectionReason: finalReason,
                      rejectedAt: new Date().toISOString(),
                    };
                    setSelectedBooking(updated);
                    if (typeof handleStatusChange === 'function') {
                      const index = Array.isArray(bookings)
                        ? bookings.findIndex(
                            (b) =>
                              String(b?._id || b?.id || b?.bookingId) ===
                              String(selectedBooking._id || selectedBooking.id || selectedBooking.bookingId)
                          )
                        : -1;
                      if (index !== -1) handleStatusChange(index, 'Rejected', finalReason);
                    }
                  }}
                  style={{
                    padding: '9px 18px',
                    background: 'rgba(239,68,68,0.15)',
                    color: '#ef4444',
                    border: '1px solid rgba(239,68,68,0.4)',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: '600',
                  }}
                >
                  Reject
                </button>
              )}

              <button
                onClick={() => {
                  setIsViewModalOpen(false);
                  setSelectedBooking(null);
                }}
                style={{
                  padding: '9px 18px',
                  background: theme.borderStrong || '#334155',
                  color: theme.textPrimary || '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: '600',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
