import React from 'react';

export default function OverdueTab({ overdueBookings, users, theme }) {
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
        ⚠️ Overdue Rentals Tracker
      </h3>

      {overdueBookings.length === 0 ? (
        <p
          style={{
            color: '#22c55e',
            fontSize: '0.9rem',
            background: 'rgba(34, 197, 94, 0.1)',
            padding: '15px',
            borderRadius: '6px',
            margin: 0,
          }}
        >
          🎉 Great news! There are currently no overdue vehicle returns.
          All rentals are on schedule.
        </p>
      ) : (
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
                <th style={{ padding: '12px' }}>Due Date</th>
                <th style={{ padding: '12px' }}>Status</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>
                  Action / Call
                </th>
              </tr>
            </thead>

            <tbody>
              {overdueBookings.map((item, index) => {
                const matchedUser = users.find(
                  (u) => u.email === item.userEmail
                );
                const phoneNo = matchedUser ? matchedUser.phone : null;

                return (
                  <tr
                    key={`overdue-${index}`}
                    style={{
                      borderBottom: `1px solid ${theme.border}`,
                      color: theme.textSecondary,
                    }}
                  >
                    <td style={{ padding: '12px' }}>{item.userEmail}</td>
                    <td style={{ padding: '12px', fontWeight: '600' }}>
                      {item.vehicleName}
                    </td>
                    <td
                      style={{
                        padding: '12px',
                        color: '#ef4444',
                        fontWeight: 'bold',
                      }}
                    >
                      {item.endDate} (Overdue)
                    </td>
                    <td style={{ padding: '12px' }}>
                      <span
                        style={{
                          background: 'rgba(239, 68, 68, 0.2)',
                          color: '#ef4444',
                          padding: '4px 10px',
                          borderRadius: '4px',
                          fontSize: '0.7rem',
                          fontWeight: 'bold',
                        }}
                      >
                        Late Return
                      </span>
                    </td>
                    <td style={{ padding: '12px', textAlign: 'center' }}>
                      {phoneNo ? (
                        <a
                          href={`tel:${phoneNo}`}
                          style={{
                            padding: '5px 12px',
                            background: '#2563eb',
                            color: theme.onAccent,
                            textDecoration: 'none',
                            borderRadius: '4px',
                            fontSize: '0.75rem',
                            fontWeight: 'bold',
                            display: 'inline-block',
                          }}
                        >
                          📞 Call {phoneNo}
                        </a>
                      ) : (
                        <span
                          style={{
                            color: theme.textSoft,
                            fontSize: '0.75rem',
                          }}
                        >
                          No Phone Found
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
