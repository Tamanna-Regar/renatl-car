import React from 'react';
import API_BASE_URL from '../../config/api';

export default function VerificationTab({ verifications, handleVerificationAction, theme }) {
  const resolveDocUrl = (url) => {
    if (!url) return '';
    return url.startsWith('/') ? `${API_BASE_URL}${url}` : url;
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
      <h3
        style={{
          color: theme.textPrimary,
          fontSize: '1.1rem',
          marginBottom: '15px',
        }}
      >
        Driver License & ID Verification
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
              <th style={{ padding: '12px' }}>Driver Name</th>
              <th style={{ padding: '12px' }}>License No</th>
              <th style={{ padding: '12px' }}>Document</th>
              <th style={{ padding: '12px' }}>Status</th>
              <th style={{ padding: '12px', textAlign: 'center' }}>
                Actions
              </th>
            </tr>
          </thead>

          <tbody>
            {verifications && verifications.length > 0 ? (
              verifications.map((v, idx) => (
                <tr
                  key={v.id || `verif-${idx}`}
                  style={{
                    borderBottom: `1px solid ${theme.border}`,
                    color: theme.textSecondary,
                  }}
                >
                  <td style={{ padding: '12px', fontWeight: '600' }}>
                    <div>{v.driverName || v.name || 'N/A'}</div>
                    {v.email && <div style={{ fontSize: '0.72rem', color: theme.textMuted, fontWeight: '400' }}>{v.email}</div>}
                  </td>

                  <td style={{ padding: '12px' }}>
                    {v.licenseNo || v.licenseNumber || 'N/A'}
                  </td>

                  <td style={{ padding: '12px' }}>
                    {v.documentUrl ? (
                      <a
                        href={resolveDocUrl(v.documentUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 'bold' }}
                      >
                        View ID
                      </a>
                    ) : 'Not Provided'}
                  </td>

                  <td style={{ padding: '12px' }}>
                    <span
                      style={{
                        background:
                          v.docStatus === 'Verified'
                            ? 'rgba(34, 197, 94, 0.2)'
                            : v.docStatus === 'Rejected'
                            ? 'rgba(239, 68, 68, 0.2)'
                            : 'rgba(234, 179, 8, 0.2)',
                        color:
                          v.docStatus === 'Verified'
                            ? '#22c55e'
                            : v.docStatus === 'Rejected'
                            ? '#ef4444'
                            : '#eab308',
                        padding: '4px 10px',
                        borderRadius: '4px',
                        fontSize: '0.7rem',
                        fontWeight: 'bold',
                      }}
                    >
                      {v.docStatus || 'Pending'}
                    </span>
                  </td>

                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <div
                      style={{
                        display: 'flex',
                        gap: '8px',
                        justifyContent: 'center',
                      }}
                    >
                      <button
                        onClick={() => handleVerificationAction(v.email || v.id, 'Verified')}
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
                        Verify
                      </button>

                      <button
                        onClick={() => handleVerificationAction(v.email || v.id, 'Rejected')}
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
              ))
            ) : (
              <tr>
                <td
                  colSpan="5"
                  style={{
                    padding: '25px',
                    textAlign: 'center',
                    color: theme.textMuted,
                  }}
                >
                  No driver verification data available.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
