import React from 'react';

export default function UsersTab({ users, theme }) {
  return (
    <div style={{ background: theme.cardBg, padding: '20px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
      <h3 style={{ color: theme.textPrimary, fontSize: '1.1rem', marginBottom: '15px' }}>Registered Platform Users</h3>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
          <thead>
            <tr style={{ borderBottom: `1px solid ${theme.borderStrong}`, color: theme.textMuted }}>
              <th style={{ padding: '12px' }}>Name</th>
              <th style={{ padding: '12px' }}>Email</th>
              <th style={{ padding: '12px' }}>Phone Number</th>
              <th style={{ padding: '12px' }}>Role</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr><td colSpan="4" style={{ padding: '20px', textAlign: 'center', color: theme.textSoft }}>No registered users found.</td></tr>
            ) : (
              users.map((u, index) => (
                <tr key={`user-row-${index}`} style={{ borderBottom: `1px solid ${theme.border}`, color: theme.textSecondary }}>
                  <td style={{ padding: '12px', fontWeight: '600' }}>{u.name || u.fullName}</td>
                  <td style={{ padding: '12px' }}>{u.email}</td>
                  <td style={{ padding: '12px' }}>{u.phone || 'N/A'}</td>
                  <td style={{ padding: '12px' }}>
                    <span style={{ background: 'rgba(37, 99, 235, 0.2)', color: '#38bdf8', padding: '4px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 'bold' }}>
                      {u.role || 'Customer'}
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
