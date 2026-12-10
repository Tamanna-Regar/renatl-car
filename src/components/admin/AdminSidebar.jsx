import React from 'react';

export default function AdminSidebar({ activeTab, setActiveTab, handleLogout, theme }) {
  const navBtnStyle = (isActive) => ({
    background: isActive ? '#2563eb' : 'transparent',
    color: isActive ? theme.onAccent : theme.textMuted,
    border: 'none',
    padding: '9px 11px',
    borderRadius: '6px',
    textAlign: 'left',
    cursor: 'pointer',
    fontWeight: '600',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    width: '100%',
    marginBottom: '5px',
    fontSize: '0.82rem',
    whiteSpace: 'nowrap',
    transition: 'all 0.2s'
  });

  return (
    <div style={{ width: '260px', background: theme.sidebarBg, borderRight: `1px solid ${theme.border}`, padding: '15px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flexShrink: 0, height: '100vh', boxSizing: 'border-box', overflowY: 'auto' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '25px' }}>
          <div style={{ background: '#2563eb', padding: '8px', borderRadius: '8px', color: theme.onAccent, fontWeight: 'bold' }}>🚗</div>
          <div>
            <h3 style={{ color: theme.textPrimary, fontSize: '0.95rem', margin: 0 }}>Ride Easy</h3>
            <span style={{ fontSize: '0.7rem', color: theme.textSoft }}>Car &amp; Bike Rental</span>
          </div>
        </div>

        <div style={{ fontSize: '0.7rem', color: theme.textSoft, fontWeight: 'bold', marginBottom: '8px', letterSpacing: '0.5px' }}>CORE MANAGEMENT</div>

        <button onClick={() => setActiveTab('calendar')} style={navBtnStyle(activeTab === 'calendar')}>📅 Calendar</button>
        <button onClick={() => setActiveTab('dashboard')} style={navBtnStyle(activeTab === 'dashboard')}>📊 Dashboard</button>
        <button onClick={() => setActiveTab('vehicles')} style={navBtnStyle(activeTab === 'vehicles')}>🚙 Vehicles Fleet</button>
        <button onClick={() => setActiveTab('maintenance')} style={navBtnStyle(activeTab === 'maintenance')}>🔧 Maintenance Orders</button>
        <button onClick={() => setActiveTab('bookings')} style={navBtnStyle(activeTab === 'bookings')}>📋 Bookings List</button>
        <button onClick={() => setActiveTab('booking order')} style={navBtnStyle(activeTab === 'booking order')}>📝 Booking Order</button>
        <button onClick={() => setActiveTab('booking history')} style={navBtnStyle(activeTab === 'booking history')}>📝 Booking History</button>
        <button onClick={() => setActiveTab('booking status')} style={navBtnStyle(activeTab === 'booking status')}>📝 Booking Status</button>
        <button onClick={() => setActiveTab('extensions')} style={navBtnStyle(activeTab === 'extensions')}>🔑 Extensions</button>

        <div style={{ fontSize: '0.7rem', color: theme.textSoft, fontWeight: 'bold', margin: '18px 0 8px 0', letterSpacing: '0.5px' }}>REPORTS &amp; INSIGHTS</div>
        <button onClick={() => setActiveTab('revenue')} style={navBtnStyle(activeTab === 'revenue')}>📈 Revenue Analytics</button>
        <button onClick={() => setActiveTab('overdue')} style={navBtnStyle(activeTab === 'overdue')}>⚠️ Overdue Tracker</button>
        <button onClick={() => setActiveTab('damage')} style={navBtnStyle(activeTab === 'damage')}>🚗 Damage Reports</button>

        <div style={{ fontSize: '0.7rem', color: theme.textSoft, fontWeight: 'bold', margin: '18px 0 8px 0', letterSpacing: '0.5px' }}>USER MANAGEMENT</div>
        <button onClick={() => setActiveTab('users')} style={navBtnStyle(activeTab === 'users')}>👥 Registered Users</button>
        <button onClick={() => setActiveTab('verification')} style={navBtnStyle(activeTab === 'verification')}>🛡️ Driver Verification</button>

        <button onClick={() => setActiveTab('settings')} style={navBtnStyle(activeTab === 'settings')}>⚙️ Settings</button>
      </div>

      <button onClick={handleLogout} style={{ background: 'transparent', color: '#ef4444', border: 'none', padding: '8px 10px', borderRadius: '6px', textAlign: 'left', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
        🚪 Logout
      </button>
    </div>
  );
}
