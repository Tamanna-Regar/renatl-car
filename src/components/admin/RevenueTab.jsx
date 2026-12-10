import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer } from 'recharts';

export default function RevenueTab({ revenueData, branchAnalytics, bookings = [], analyticsSummary = null, theme }) {
  const parsePrice = (booking) => {
    const raw =
      booking?.totalAmount ??
      booking?.totalPrice ??
      booking?.total_price ??
      booking?.price ??
      0;
    const numeric = Number(String(raw).replace(/[^0-9.-]/g, ''));
    return Number.isFinite(numeric) ? numeric : 0;
  };

  const activeBookings = (bookings || []).filter((b) => {
    const status = String(b?.status || b?.bookingStatus || '').trim().toLowerCase();
    return status !== 'rejected' && status !== 'cancelled';
  });

  const computedTotalEarnings = activeBookings.reduce((sum, b) => sum + parsePrice(b), 0);
  const totalEarnings =
    analyticsSummary?.revenueTotal !== undefined && analyticsSummary?.revenueTotal !== null
      ? Number(analyticsSummary.revenueTotal)
      : computedTotalEarnings;

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const thisMonthRevenue = activeBookings.reduce((sum, b) => {
    const dateStr = b?.startDate || b?.start_date || b?.createdAt || b?.created_at;
    if (!dateStr) return sum;
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return sum;
    if (date.getMonth() === currentMonth && date.getFullYear() === currentYear) {
      return sum + parsePrice(b);
    }
    return sum;
  }, 0);

  const pendingPayments = activeBookings.reduce((sum, b) => {
    const paymentStatus = String(b?.paymentStatus || b?.payment_status || 'Pending').trim().toLowerCase();
    if (paymentStatus === 'paid' || paymentStatus === 'succeeded' || paymentStatus === 'refunded') {
      return sum;
    }
    return sum + parsePrice(b);
  }, 0);

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '15px', marginBottom: '25px' }}>
        <div style={{ background: theme.cardBg, padding: '20px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
          <div style={{ fontSize: '0.8rem', color: theme.textMuted, marginBottom: '8px' }}>Total Earnings (All Time)</div>
          <div style={{ fontSize: '1.8rem', color: '#22c55e', fontWeight: 'bold' }}>₹{totalEarnings.toLocaleString('en-IN')}</div>
        </div>
        <div style={{ background: theme.cardBg, padding: '20px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
          <div style={{ fontSize: '0.8rem', color: theme.textMuted, marginBottom: '8px' }}>This Month Revenue</div>
          <div style={{ fontSize: '1.8rem', color: '#38bdf8', fontWeight: 'bold' }}>₹{thisMonthRevenue.toLocaleString('en-IN')}</div>
        </div>
        <div style={{ background: theme.cardBg, padding: '20px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
          <div style={{ fontSize: '0.8rem', color: theme.textMuted, marginBottom: '8px' }}>Pending Payments</div>
          <div style={{ fontSize: '1.8rem', color: '#eab308', fontWeight: 'bold' }}>₹{pendingPayments.toLocaleString('en-IN')}</div>
        </div>
      </div>
      <div style={{ background: theme.cardBg, padding: '20px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
        <h3 style={{ color: theme.textPrimary, fontSize: '1.1rem', marginBottom: '20px' }}>Revenue Trends (Cars vs Bikes)</h3>
        <div style={{ height: 300, width: '100%' }}>
          <ResponsiveContainer>
            <BarChart data={revenueData}>
              <CartesianGrid strokeDasharray="3 3" stroke={theme.borderStrong} />
              <XAxis dataKey="name" stroke={theme.textMuted} />
              <YAxis stroke={theme.textMuted} />
              <RechartsTooltip contentStyle={{ background: theme.surface, border: `1px solid ${theme.border}`, color: theme.textPrimary }} />
              <Legend />
              <Bar dataKey="cars" name="Cars Revenue (₹)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="bikes" name="Bikes Revenue (₹)" fill="#22c55e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div style={{ background: theme.cardBg, padding: '20px', borderRadius: '10px', border: `1px solid ${theme.border}`, marginTop: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ color: theme.textPrimary, fontSize: '1.1rem', margin: 0 }}>Branch Performance</h3>
            <p style={{ color: theme.textMuted, fontSize: '0.8rem', margin: '6px 0 0' }}>Pickup, return and one-way rental demand</p>
          </div>
          <strong style={{ color: '#22c55e' }}>₹{Number(branchAnalytics.total_revenue || 0).toLocaleString('en-IN')} tracked</strong>
        </div>
        {branchAnalytics.branches.length === 0 ? (
          <p style={{ color: theme.textMuted, marginBottom: 0 }}>No branch-tagged bookings found yet.</p>
        ) : (
          <div style={{ overflowX: 'auto', marginTop: '14px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
              <thead><tr>
                {['Branch', 'Pickup', 'Returns', 'One-way', 'Revenue'].map((heading) => <th key={heading} style={{ textAlign: 'left', padding: '9px', color: theme.textSoft, borderBottom: `1px solid ${theme.border}` }}>{heading}</th>)}
              </tr></thead>
              <tbody>{branchAnalytics.branches.map((branch) => (
                <tr key={branch.branch}>
                  <td style={{ padding: '10px 9px', color: theme.textPrimary, fontWeight: 700 }}>{branch.branch}</td>
                  <td style={{ padding: '10px 9px', color: theme.textMuted }}>{branch.pickup_bookings}</td>
                  <td style={{ padding: '10px 9px', color: theme.textMuted }}>{branch.dropoff_bookings}</td>
                  <td style={{ padding: '10px 9px', color: theme.textMuted }}>{branch.one_way_bookings}</td>
                  <td style={{ padding: '10px 9px', color: '#22c55e', fontWeight: 700 }}>₹{Number(branch.revenue || 0).toLocaleString('en-IN')}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
