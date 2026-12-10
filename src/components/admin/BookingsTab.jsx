import React from 'react';

export default function BookingsTab({ bookings, handleStatusChange, theme }) {
  return (
    <div
      style={{
        background: theme.cardBg,
        padding: '20px',
        borderRadius: '10px',
        border: `1px solid ${theme.border}`,
      }}
    >
      <h3
        style={{
          color: theme.textPrimary,
          fontSize: '1.1rem',
          marginBottom: '15px',
        }}
      >
        Pending Requests
      </h3>

      <div style={{ overflowX: 'auto' }}>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            textAlign: 'left',
            fontSize: '0.85rem',
          }}
        >
          <thead>
            <tr
              style={{
                borderBottom: `1px solid ${theme.borderStrong}`,
                color: theme.textMuted,
              }}
            >
              <th style={{ padding: '12px' }}>User Email</th>
              <th style={{ padding: '12px' }}>Vehicle Name</th>
              <th style={{ padding: '12px' }}>From Date</th>
              <th style={{ padding: '12px' }}>To Date</th>
              <th style={{ padding: '12px' }}>Status</th>
              <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
            </tr>
          </thead>

          <tbody>
            {(() => {
              // Show pending and payment received bookings here until admin confirms or rejects
              const pendingBookings = Array.isArray(bookings)
                ? bookings.filter((item) => {
                    const itemStatus = String(
                      item?.status || item?.bookingStatus || ''
                    )
                      .trim()
                      .toLowerCase();

                    return (
                      itemStatus === 'pending' ||
                      itemStatus === 'pending payment' ||
                      itemStatus === 'payment received' ||
                      itemStatus === 'paid'
                    );
                  })
                : [];

              if (pendingBookings.length === 0) {
                return (
                  <tr>
                    <td
                      colSpan="6"
                      style={{
                        padding: '30px',
                        textAlign: 'center',
                        color: theme.textSoft,
                      }}
                    >
                      No pending requests found.
                    </td>
                  </tr>
                );
              }

              return pendingBookings.map((item, index) => {
                const originalIndex = bookings.findIndex(
                  (booking) => booking === item
                );

                return (
                  <tr
                    key={
                      item?._id ||
                      item?.bookingId ||
                      `pending-booking-${index}`
                    }
                    style={{
                      borderBottom: `1px solid ${theme.border}`,
                      color: theme.textSecondary,
                    }}
                  >
                    <td style={{ padding: '12px' }}>
                      {item?.userEmail || item?.email || 'N/A'}
                    </td>

                    <td
                      style={{
                        padding: '12px',
                        fontWeight: '600',
                      }}
                    >
                      {item?.vehicleName || item?.vehicle || 'N/A'}
                    </td>

                    <td style={{ padding: '12px' }}>
                      {item?.startDate || item?.pickupDate || item?.fromDate || 'N/A'}
                    </td>

                    <td style={{ padding: '12px' }}>
                      {item?.endDate || item?.returnDate || item?.toDate || 'N/A'}
                    </td>

                    <td style={{ padding: '12px' }}>
                      <span
                        style={{
                          background: 'rgba(234, 179, 8, 0.2)',
                          color: '#eab308',
                          padding: '4px 10px',
                          borderRadius: '4px',
                          fontSize: '0.7rem',
                          fontWeight: 'bold',
                          display: 'inline-block',
                        }}
                      >
                        {item?.status || item?.bookingStatus || 'Pending'}
                      </span>
                    </td>

                    <td
                      style={{
                        padding: '12px',
                        textAlign: 'center',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          gap: '8px',
                          justifyContent: 'center',
                        }}
                      >
                        <button
                          onClick={() => {
                            if (originalIndex !== -1) {
                              handleStatusChange(originalIndex, 'Confirmed');
                            }
                          }}
                          style={{
                            padding: '5px 10px',
                            background: '#22c55e',
                            color: theme.onAccent,
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontSize: '0.75rem',
                            fontWeight: 'bold',
                          }}
                        >
                          Confirm
                        </button>

                        <button
                          onClick={() => {
                            const reason = window.prompt(
                              'Enter reason for rejection:'
                            );

                            if (reason === null || reason.trim() === '') {
                              return;
                            }

                            if (originalIndex !== -1) {
                              handleStatusChange(
                                originalIndex,
                                'Rejected',
                                reason.trim()
                              );
                            }
                          }}
                          style={{
                            padding: '5px 10px',
                            background: '#ef4444',
                            color: theme.onAccent,
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontSize: '0.75rem',
                            fontWeight: 'bold',
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              });
            })()}
          </tbody>
        </table>
      </div>
    </div>
  );
}
