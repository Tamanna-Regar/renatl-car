import React from 'react';

export default function BookingOrderTab({ bookings, handleStatusChange, orderSubTab, setOrderSubTab, theme }) {
  const isPendingStatus = (status) => {
    const normalized = String(status || '').trim().toLowerCase();
    return (
      !normalized ||
      normalized === 'pending' ||
      normalized === 'pending payment' ||
      normalized === 'payment received' ||
      normalized === 'paid'
    );
  };

  return (
    <div
      style={{
        background: theme.cardBg,
        padding: '20px',
        borderRadius: '10px',
        border: `1px solid ${theme.border}`,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
          flexWrap: 'wrap',
          gap: '15px',
        }}
      >
        <div>
          <h3
            style={{
              color: theme.textPrimary,
              fontSize: '1.1rem',
              margin: 0,
            }}
          >
            Booking Orders
          </h3>

          <p
            style={{
              color: theme.textSoft,
              fontSize: '0.8rem',
              margin: '4px 0 0',
            }}
          >
            Total: {bookings?.length || 0} orders found
          </p>
        </div>

        {/* Filter Buttons */}
        <div
          style={{
            display: 'flex',
            gap: '5px',
            background: theme.surface,
            padding: '4px',
            borderRadius: '6px',
            border: `1px solid ${theme.border}`,
            flexWrap: 'wrap',
          }}
        >
          {[
            'all',
            'Pending',
            'Confirmed',
            'Running',
            'Rejected',
            'Cancelled',
            'payment',
          ].map((tab) => (
            <button
              key={tab}
              onClick={() => setOrderSubTab(tab)}
              style={{
                padding: '6px 12px',
                background:
                  orderSubTab === tab
                    ? theme.borderStrong || 'rgba(255,255,255,0.15)'
                    : 'transparent',
                color:
                  orderSubTab === tab
                    ? theme.textPrimary
                    : theme.textMuted,
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '0.75rem',
                fontWeight: '600',
              }}
            >
              {tab === 'all'
                ? 'All'
                : tab === 'payment'
                ? 'Payment'
                : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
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
              <th style={{ padding: '12px' }}>Rental Dates</th>
              <th style={{ padding: '12px' }}>Amount</th>
              <th style={{ padding: '12px' }}>Payment</th>
              <th style={{ padding: '12px' }}>Status</th>
              <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
            </tr>
          </thead>

          <tbody>
            {!bookings || bookings.length === 0 ? (
              <tr>
                <td
                  colSpan="7"
                  style={{
                    padding: '30px',
                    textAlign: 'center',
                    color: theme.textSoft,
                  }}
                >
                  No booking orders available.
                </td>
              </tr>
            ) : (
              bookings
                .map((order, originalIndex) => ({
                  order,
                  originalIndex,
                }))
                .filter(({ order }) => {
                  const status =
                    order?.status ||
                    order?.bookingStatus ||
                    'Pending';

                  const paymentStatus = String(
                    order?.paymentStatus ||
                    order?.payment_status ||
                    'Pending'
                  ).trim();

                  if (orderSubTab === 'all') {
                    return true;
                  }

                  if (orderSubTab === 'payment') {
                    const normalizedPayment = paymentStatus.toLowerCase();
                    return (
                      normalizedPayment === 'paid' ||
                      normalizedPayment === 'succeeded'
                    );
                  }

                  if (orderSubTab === 'Pending') {
                    return isPendingStatus(status);
                  }

                  return String(status).trim().toLowerCase() === orderSubTab.trim().toLowerCase();
                })
                .map(({ order, originalIndex }, idx) => {
                  const currentStatus =
                    order?.status ||
                    order?.bookingStatus ||
                    'Pending';

                  const currentPaymentStatus =
                    order?.paymentStatus ||
                    order?.payment_status ||
                    'Pending';

                  return (
                    <tr
                      key={
                        order?._id ||
                        order?.id ||
                        order?.bookingId ||
                        `order-${idx}`
                      }
                      style={{
                        borderBottom: `1px solid ${theme.border}`,
                        color: theme.textSecondary,
                      }}
                    >
                      <td style={{ padding: '12px' }}>
                        {order?.userEmail ||
                          order?.userName ||
                          order?.userId?.email ||
                          'N/A'}
                      </td>

                      <td
                        style={{
                          padding: '12px',
                          fontWeight: '600',
                          color: theme.textPrimary,
                        }}
                      >
                        {order?.vehicleName ||
                          order?.vehicle_name ||
                          order?.vehicleId?.name ||
                          'Vehicle'}
                      </td>

                      <td style={{ padding: '12px' }}>
                        {order?.startDate ||
                          order?.start_date ||
                          'N/A'}{' '}
                        to{' '}
                        {order?.endDate ||
                          order?.end_date ||
                          'N/A'}
                      </td>

                      <td
                        style={{
                          padding: '12px',
                          color: '#22c55e',
                          fontWeight: 'bold',
                        }}
                      >
                        ₹
                        {order?.totalAmount ??
                          order?.totalPrice ??
                          order?.total_price ??
                          order?.price ??
                          'N/A'}
                      </td>

                      <td style={{ padding: '12px' }}>
                        <span
                          style={{
                            background:
                              currentPaymentStatus === 'Paid' ||
                              currentPaymentStatus === 'paid' ||
                              currentPaymentStatus === 'Succeeded' ||
                              currentPaymentStatus === 'succeeded'
                                ? 'rgba(34,197,94,0.2)'
                                : 'rgba(234,179,8,0.2)',
                            color:
                              currentPaymentStatus === 'Paid' ||
                              currentPaymentStatus === 'paid' ||
                              currentPaymentStatus === 'Succeeded' ||
                              currentPaymentStatus === 'succeeded'
                                ? '#22c55e'
                                : '#eab308',
                            padding: '4px 10px',
                            borderRadius: '4px',
                            fontSize: '0.7rem',
                            fontWeight: 'bold',
                            display: 'inline-block',
                          }}
                        >
                          {currentPaymentStatus}
                        </span>
                      </td>

                      <td style={{ padding: '12px' }}>
                        {(() => {
                          const st = String(currentStatus).toLowerCase();
                          const isGreen = ['confirmed', 'active', 'completed'].includes(st);
                          const isBlue = ['running', 'payment received', 'paid'].includes(st);
                          const isRed = ['rejected', 'cancelled'].includes(st);
                          return (
                        <span
                          style={{
                            background: isGreen
                              ? 'rgba(34,197,94,0.2)'
                              : isBlue
                              ? 'rgba(59,130,246,0.2)'
                              : isRed
                              ? 'rgba(239,68,68,0.2)'
                              : 'rgba(234,179,8,0.2)',
                            color: isGreen
                              ? '#22c55e'
                              : isBlue
                              ? '#3b82f6'
                              : isRed
                              ? '#ef4444'
                              : '#eab308',
                            padding: '4px 10px',
                            borderRadius: '4px',
                            fontSize: '0.7rem',
                            fontWeight: 'bold',
                            display: 'inline-block',
                          }}
                        >
                          {currentStatus}
                        </span>
                          );
                        })()}

                        {currentStatus === 'Rejected' &&
                          order?.rejectionReason && (
                            <div
                              style={{
                                fontSize: '0.65rem',
                                color: '#ef4444',
                                marginTop: '4px',
                                fontWeight: '500',
                              }}
                            >
                              Reason: {order.rejectionReason}
                            </div>
                          )}
                      </td>

                      <td
                        style={{
                          padding: '12px',
                          textAlign: 'center',
                        }}
                      >
                        {isPendingStatus(currentStatus) ? (
                          <div
                            style={{
                              display: 'flex',
                              gap: '8px',
                              justifyContent: 'center',
                            }}
                          >
                            <button
                              onClick={() =>
                                handleStatusChange(
                                  originalIndex,
                                  'Confirmed'
                                )
                              }
                              style={{
                                padding: '5px 10px',
                                background: '#22c55e',
                                color: '#fff',
                                border: 'none',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                fontSize: '0.75rem',
                                fontWeight: 'bold',
                              }}
                            >
                              Approve
                            </button>

                            <button
                              onClick={() => {
                                const reason = prompt(
                                  'Enter rejection reason:'
                                );

                                if (
                                  reason !== null &&
                                  reason.trim() !== ''
                                ) {
                                  handleStatusChange(
                                    originalIndex,
                                    'Rejected',
                                    reason
                                  );
                                }
                              }}
                              style={{
                                padding: '5px 10px',
                                background: '#ef4444',
                                color: '#fff',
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
                        ) : (
                          <span
                            style={{
                              color: theme.textSoft,
                              fontSize: '0.75rem',
                              fontStyle: 'italic',
                            }}
                          >
                            Processed ({currentStatus})
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
