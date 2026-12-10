import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, AreaChart, Area } from 'recharts';
import LiveFleetControlTower from '../LiveFleetControlTower';

export default function DashboardTab({ stats, bookings, fleetHealthSummary, theme, revenueData }) {
  const totalBookingsCount = bookings.length;
  const confirmedCount = bookings.filter((b) => ['confirmed', 'active', 'running', 'payment received', 'completed'].includes(String(b.status || '').toLowerCase())).length;
  const pendingCount = bookings.filter((b) => !b.status || ['pending', 'pending payment', 'paid'].includes(String(b.status).toLowerCase())).length;
  const rejectedCount = bookings.filter((b) => ['rejected', 'cancelled'].includes(String(b.status || '').toLowerCase())).length;

  return (
    <div>
      <div style={{ background: theme.surface, padding: '18px 20px', borderRadius: '10px', marginBottom: '20px', border: `1px solid ${theme.divider}` }}>
        <div style={{ color: theme.textPrimary, fontWeight: 'bold', fontSize: '0.95rem', marginBottom: '10px' }}>📦 Live Fleet Availability (Cars &amp; Bikes Status)</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '15px' }}>
          <div style={{ background: theme.cardBg, padding: '12px', borderRadius: '8px', border: `1px solid ${theme.borderStrong}` }}>
            <div style={{ color: '#38bdf8', fontWeight: 'bold', fontSize: '0.9rem', marginBottom: '5px' }}>🚗 Cars Fleet</div>
            <div style={{ fontSize: '0.8rem', color: theme.textMuted }}>Total Cars: <b>{stats.totalCars}</b></div>
            <div style={{ fontSize: '0.8rem', color: '#ef4444' }}>Rented Out: <b>{stats.rentedCars}</b></div>
            <div style={{ fontSize: '0.85rem', color: '#22c55e', fontWeight: 'bold', marginTop: '3px' }}>Available: {stats.availableCars}</div>
          </div>
          <div style={{ background: theme.cardBg, padding: '12px', borderRadius: '8px', border: `1px solid ${theme.borderStrong}` }}>
            <div style={{ color: '#38bdf8', fontWeight: 'bold', fontSize: '0.9rem', marginBottom: '5px' }}>🏍️ Bikes Fleet</div>
            <div style={{ fontSize: '0.8rem', color: theme.textMuted }}>Total Bikes: <b>{stats.totalBikes}</b></div>
            <div style={{ fontSize: '0.8rem', color: '#ef4444' }}>Rented Out: <b>{stats.rentedBikes}</b></div>
            <div style={{ fontSize: '0.85rem', color: '#22c55e', fontWeight: 'bold', marginTop: '3px' }}>Available: {stats.availableBikes}</div>
          </div>
        </div>
      </div>

      <LiveFleetControlTower theme={theme} />

      <div style={{ background: theme.surface, padding: '18px 20px', borderRadius: '10px', marginBottom: '20px', border: `1px solid ${theme.divider}` }}>
        <div style={{ color: theme.textPrimary, fontWeight: 'bold', fontSize: '0.95rem', marginBottom: '10px' }}>🩺 Fleet Health Monitoring</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '12px' }}>
          <div style={{ background: theme.cardBg, padding: '12px', borderRadius: '8px', border: `1px solid ${theme.borderStrong}` }}>
            <div style={{ fontSize: '0.72rem', color: theme.textSoft }}>Healthy</div>
            <div style={{ fontSize: '1.3rem', color: '#22c55e', fontWeight: '700' }}>{fleetHealthSummary.healthy}</div>
          </div>
          <div style={{ background: theme.cardBg, padding: '12px', borderRadius: '8px', border: `1px solid ${theme.borderStrong}` }}>
            <div style={{ fontSize: '0.72rem', color: theme.textSoft }}>Warning</div>
            <div style={{ fontSize: '1.3rem', color: '#f59e0b', fontWeight: '700' }}>{fleetHealthSummary.warning}</div>
          </div>
          <div style={{ background: theme.cardBg, padding: '12px', borderRadius: '8px', border: `1px solid ${theme.borderStrong}` }}>
            <div style={{ fontSize: '0.72rem', color: theme.textSoft }}>Critical</div>
            <div style={{ fontSize: '1.3rem', color: '#ef4444', fontWeight: '700' }}>{fleetHealthSummary.critical}</div>
          </div>
          <div style={{ background: theme.cardBg, padding: '12px', borderRadius: '8px', border: `1px solid ${theme.borderStrong}` }}>
            <div style={{ fontSize: '0.72rem', color: theme.textSoft }}>Vehicles</div>
            <div style={{ fontSize: '1.3rem', color: theme.textPrimary, fontWeight: '700' }}>{fleetHealthSummary.total}</div>
          </div>
          <div style={{ background: theme.cardBg, padding: '12px', borderRadius: '8px', border: `1px solid ${theme.borderStrong}`, gridColumn: 'span 2' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '0.72rem', color: theme.textSoft }}>Average Health Score</div>
                <div style={{ fontSize: '1.3rem', color: fleetHealthSummary.averageScore >= 80 ? '#22c55e' : fleetHealthSummary.averageScore >= 60 ? '#f59e0b' : '#ef4444', fontWeight: '700' }}>{fleetHealthSummary.averageScore}/100</div>
              </div>
              <div style={{ flex: 1, maxWidth: '260px', height: '8px', borderRadius: '99px', background: theme.divider, overflow: 'hidden' }}>
                <div style={{ width: `${fleetHealthSummary.averageScore}%`, height: '100%', borderRadius: '99px', background: fleetHealthSummary.averageScore >= 80 ? '#22c55e' : fleetHealthSummary.averageScore >= 60 ? '#f59e0b' : '#ef4444' }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ background: theme.surface, padding: '18px 20px', borderRadius: '10px', marginBottom: '20px', border: `1px solid ${theme.divider}` }}>
        <div style={{ color: theme.textPrimary, fontWeight: 'bold', fontSize: '0.95rem', marginBottom: '10px' }}>Vehicle Health Priorities</div>
        {fleetHealthSummary.items.length === 0 ? (
          <div style={{ color: theme.textMuted, fontSize: '0.85rem' }}>No vehicle health data available.</div>
        ) : (
          <div style={{ display: 'grid', gap: '10px' }}>
            {[...fleetHealthSummary.items].sort((a, b) => a.healthScore - b.healthScore).map((item, index) => {
              const healthColor = item.healthScore >= 80 ? '#22c55e' : item.healthScore >= 60 ? '#f59e0b' : '#ef4444';
              return (
                <div key={`${item.name}-${index}`} className="fleet-health-item" style={{ borderBottom: `1px solid ${theme.divider}` }}>
                  <div>
                    <div style={{ color: theme.textPrimary, fontWeight: '600', fontSize: '0.85rem' }}>{item.name}</div>
                    <div style={{ color: theme.textMuted, fontSize: '0.72rem' }}>{item.label} · {item.odometer} km</div>
                  </div>
                  <div style={{ color: healthColor, fontWeight: '700' }}>{item.healthScore}/100</div>
                  <div style={{ color: theme.textMuted, fontSize: '0.78rem' }}>
                    <div>{item.issues.join(' · ')}</div>
                    <div style={{ color: healthColor, marginTop: '4px', fontWeight: '600' }}>{item.recommendedAction}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div style={{ background: theme.surface, padding: '18px 20px', borderRadius: '10px', marginBottom: '20px', border: `1px solid ${theme.divider}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
          <div style={{ color: theme.textPrimary, fontWeight: 'bold', fontSize: '0.95rem' }}>Smart Maintenance Alerts</div>
          <span style={{ color: fleetHealthSummary.alerts.length ? '#f59e0b' : '#22c55e', fontSize: '0.78rem', fontWeight: '700' }}>
            {fleetHealthSummary.alerts.length ? `${fleetHealthSummary.alerts.length} action${fleetHealthSummary.alerts.length === 1 ? '' : 's'} needed` : 'All vehicles clear'}
          </span>
        </div>
        {fleetHealthSummary.alerts.length === 0 ? (
          <div style={{ color: theme.textMuted, fontSize: '0.85rem' }}>No urgent maintenance alerts right now.</div>
        ) : (
          <div style={{ display: 'grid', gap: '8px' }}>
            {fleetHealthSummary.alerts.slice(0, 5).map((alert, index) => (
              <div key={`${alert.name}-${index}`} className={`maintenance-alert maintenance-alert-${alert.status.toLowerCase()}`}>
                <div>
                  <strong>{alert.name}</strong>
                  <div>{alert.issues.join(' · ')}</div>
                </div>
                <div className="maintenance-alert-action">{alert.recommendedAction}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '15px', marginBottom: '25px' }}>
        <div style={{ background: theme.cardBg, padding: '15px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
          <div style={{ fontSize: '0.75rem', color: theme.textMuted, marginBottom: '8px' }}>Total Bookings</div>
          <div style={{ fontSize: '1.6rem', color: theme.textPrimary, fontWeight: 'bold', marginBottom: '4px' }}>{totalBookingsCount}</div>
          <div style={{ fontSize: '0.65rem', color: '#38bdf8' }}>All Time</div>
        </div>
        <div style={{ background: theme.cardBg, padding: '15px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
          <div style={{ fontSize: '0.75rem', color: theme.textMuted, marginBottom: '8px' }}>Confirmed</div>
          <div style={{ fontSize: '1.6rem', color: '#22c55e', fontWeight: 'bold', marginBottom: '4px' }}>{confirmedCount}</div>
          <div style={{ fontSize: '0.65rem', color: '#22c55e' }}>Active Rentals</div>
        </div>
        <div style={{ background: theme.cardBg, padding: '15px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
          <div style={{ fontSize: '0.75rem', color: theme.textMuted, marginBottom: '8px' }}>Pending Requests</div>
          <div style={{ fontSize: '1.6rem', color: '#eab308', fontWeight: 'bold', marginBottom: '4px' }}>{pendingCount}</div>
          <div style={{ fontSize: '0.65rem', color: '#eab308' }}>Needs Action</div>
        </div>
        <div style={{ background: theme.cardBg, padding: '15px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
          <div style={{ fontSize: '0.75rem', color: theme.textMuted, marginBottom: '8px' }}>Rejected</div>
          <div style={{ fontSize: '1.6rem', color: '#ef4444', fontWeight: 'bold', marginBottom: '4px' }}>{rejectedCount}</div>
          <div style={{ fontSize: '0.65rem', color: '#ef4444' }}>Cancelled</div>
        </div>
        <div style={{ background: theme.cardBg, padding: '15px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
          <div style={{ fontSize: '0.75rem', color: theme.textMuted, marginBottom: '8px' }}>Utilization Rate</div>
          <div style={{ fontSize: '1.6rem', color: theme.textPrimary, fontWeight: 'bold', marginBottom: '4px' }}>{stats.utilizationRate}</div>
          <div style={{ fontSize: '0.65rem', color: '#38bdf8' }}>Overall</div>
        </div>
      </div>

      {/* ANALYTICS CHARTS */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '25px' }}>
        <div style={{ background: theme.cardBg, padding: '20px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
          <h3 style={{ color: theme.textPrimary, fontSize: '1rem', margin: '0 0 15px 0' }}>Revenue Over Time</h3>
          <div style={{ width: '100%', height: '250px' }}>
            <ResponsiveContainer>
              <AreaChart data={revenueData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCars" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={theme.borderStrong} />
                <XAxis dataKey="name" stroke={theme.textMuted} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke={theme.textMuted} fontSize={12} tickLine={false} axisLine={false} />
                <RechartsTooltip contentStyle={{ background: theme.surface, border: `1px solid ${theme.borderStrong}`, borderRadius: '8px', color: theme.textPrimary }} />
                <Area type="monotone" dataKey="cars" stroke="#3b82f6" fillOpacity={1} fill="url(#colorCars)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div style={{ background: theme.cardBg, padding: '20px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
          <h3 style={{ color: theme.textPrimary, fontSize: '1rem', margin: '0 0 15px 0' }}>Rentals by Category</h3>
          <div style={{ width: '100%', height: '250px' }}>
            <ResponsiveContainer>
              <BarChart data={revenueData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={theme.borderStrong} />
                <XAxis dataKey="name" stroke={theme.textMuted} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke={theme.textMuted} fontSize={12} tickLine={false} axisLine={false} />
                <RechartsTooltip contentStyle={{ background: theme.surface, border: `1px solid ${theme.borderStrong}`, borderRadius: '8px', color: theme.textPrimary }} cursor={{ fill: 'transparent' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="cars" name="Cars" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={20} />
                <Bar dataKey="bikes" name="Bikes" fill="#10b981" radius={[4, 4, 0, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div style={{ background: theme.cardBg, padding: '20px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
        <h3 style={{ color: theme.textPrimary, fontSize: '1rem', marginBottom: '15px' }}>Recent Bookings Summary</h3>
        {bookings.length === 0 ? (
          <p style={{ color: theme.textSoft, fontSize: '0.85rem', margin: 0 }}>No recent bookings found.</p>
        ) : (
          bookings.slice(0, 12).map((b, idx) => {
            const st = String(b.status || 'Pending').toLowerCase();
            const isGreen = ['confirmed', 'active', 'completed', 'running'].includes(st);
            const isRed = ['rejected', 'cancelled'].includes(st);
            const isBlue = ['payment received', 'paid'].includes(st);
            return (
            <div key={`recent-book-${idx}`} style={{ background: theme.surface, padding: '12px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <div>
                <div style={{ color: theme.textPrimary, fontSize: '0.85rem', fontWeight: '600' }}>{b.vehicleName}</div>
                <div style={{ fontSize: '0.7rem', color: theme.textMuted }}>{b.userEmail} • From {b.startDate} to {b.endDate}</div>
              </div>
              <span style={{
                background: isGreen ? 'rgba(34, 197, 94, 0.2)' : isRed ? 'rgba(239, 68, 68, 0.2)' : isBlue ? 'rgba(59, 130, 246, 0.2)' : 'rgba(234, 179, 8, 0.2)',
                color: isGreen ? '#22c55e' : isRed ? '#ef4444' : isBlue ? '#38bdf8' : '#eab308',
                fontSize: '0.7rem', padding: '4px 10px', borderRadius: '4px', fontWeight: 'bold'
              }}>
                {b.status || 'Pending'}
              </span>
            </div>
            );
          })
        )}
      </div>
    </div>
  );
}
