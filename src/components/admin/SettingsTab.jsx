import React, { useState } from 'react';
import API_BASE_URL from '../../config/api';

export default function SettingsTab({ settings, handleSettingsChange, theme }) {
  const [savedToast, setSavedToast] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordMessage, setPasswordMessage] = useState({ text: '', isError: false });
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const handleExplicitSave = () => {
    localStorage.setItem('appSettings', JSON.stringify(settings));
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordMessage({ text: '', isError: false });
    if (passwordForm.newPassword.length < 8) {
      setPasswordMessage({ text: 'New password must be at least 8 characters.', isError: true });
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordMessage({ text: 'New password and confirmation do not match.', isError: true });
      return;
    }
    setUpdatingPassword(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('accessToken') || ''}`,
        },
        body: JSON.stringify({
          current_password: passwordForm.currentPassword,
          new_password: passwordForm.newPassword,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.detail || 'Unable to update admin password.');
      }
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordMessage({ text: data.message || 'Admin password updated successfully.', isError: false });
    } catch (err) {
      setPasswordMessage({ text: err.message || 'Unable to update admin password.', isError: true });
    } finally {
      setUpdatingPassword(false);
    }
  };

  return (
    <div style={{ padding: '10px', textAlign: 'left' }}>
      <div style={{ marginBottom: '25px' }}>
        <h2 style={{ color: theme.textPrimary, fontSize: '1.4rem', fontWeight: 'bold', margin: 0 }}>System Settings</h2>
        <p style={{ color: theme.textMuted, fontSize: '0.85rem', marginTop: '4px' }}>
          Manage your {settings.companyName || 'Ride Easy'} rental business preferences &amp; configurations
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px' }}>
        {/* LEFT COLUMN */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* General Business Info */}
          <div style={{ background: theme.cardBg, padding: '22px', borderRadius: '12px', border: `1px solid ${theme.border}`, transition: 'all 0.3s' }}>
            <h3 style={{ color: theme.textPrimary, fontSize: '1rem', marginTop: 0, marginBottom: '15px' }}>Business General Settings</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
              <div>
                <label style={{ color: theme.textMuted, fontSize: '0.8rem', display: 'block', marginBottom: '6px', textAlign: 'left' }}>Company Name</label>
                <input
                  name="companyName"
                  placeholder="Enter company name"
                  value={settings.companyName ?? ''}
                  onChange={handleSettingsChange}
                  style={{ width: '100%', padding: '10px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '6px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ color: theme.textMuted, fontSize: '0.8rem', display: 'block', marginBottom: '6px', textAlign: 'left' }}>Admin Name</label>
                <input
                  name="adminName"
                  placeholder="Enter admin name"
                  value={settings.adminName ?? ''}
                  onChange={handleSettingsChange}
                  style={{ width: '100%', padding: '10px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '6px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                />
              </div>
            </div>
          </div>

          {/* Rental & Fleet Settings */}
          <div style={{ background: theme.cardBg, padding: '22px', borderRadius: '12px', border: `1px solid ${theme.border}`, transition: 'all 0.3s' }}>
            <h3 style={{ color: theme.textPrimary, fontSize: '1rem', marginTop: 0, marginBottom: '15px' }}>Rental Rules &amp; Extensions</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
              <div>
                <label style={{ color: theme.textMuted, fontSize: '0.8rem', display: 'block', marginBottom: '6px', textAlign: 'left' }}>Max Extension Limit</label>
                <input
                  type="number"
                  min="0"
                  name="maxExtensions"
                  placeholder="2"
                  value={settings.maxExtensions ?? ''}
                  onChange={handleSettingsChange}
                  style={{ width: '100%', padding: '10px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '6px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ color: theme.textMuted, fontSize: '0.8rem', display: 'block', marginBottom: '6px', textAlign: 'left' }}>Default Currency</label>
                <select
                  name="currency"
                  value={settings.currency || 'INR'}
                  onChange={handleSettingsChange}
                  style={{ width: '100%', padding: '10px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '6px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Notification Settings */}
          <div style={{ background: theme.cardBg, padding: '22px', borderRadius: '12px', border: `1px solid ${theme.border}`, transition: 'all 0.3s' }}>
            <h3 style={{ color: theme.textPrimary, fontSize: '1rem', marginTop: 0, marginBottom: '15px' }}>Rental Notification Triggers</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {[
                { id: 'notifNewBooking', label: 'New Car/Bike Booking' },
                { id: 'notifReturnDue', label: 'Vehicle Return Due Today' },
                { id: 'notifOverdue', label: 'Overdue Rental Alert' },
                { id: 'notifExtensionReq', label: 'Booking Extension Request' },
                { id: 'notifVerification', label: 'Driver Verification Pending' },
                { id: 'notifCompleted', label: 'Rental Completed' }
              ].map(item => (
                <label key={item.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', color: theme.textSecondary, fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    name={item.id}
                    checked={settings[item.id] ?? true}
                    onChange={handleSettingsChange}
                    style={{ width: '16px', height: '16px', accentColor: '#2563eb' }}
                  />
                  {item.label}
                </label>
              ))}
            </div>
          </div>

          {/* Admin Security / Change Password */}
          <div style={{ background: theme.cardBg, padding: '22px', borderRadius: '12px', border: `1px solid ${theme.border}`, transition: 'all 0.3s' }}>
            <h3 style={{ color: theme.textPrimary, fontSize: '1rem', marginTop: 0, marginBottom: '6px' }}>Admin Account Security</h3>
            <p style={{ color: theme.textMuted, fontSize: '0.78rem', marginTop: 0, marginBottom: '14px' }}>
              Change your default administrator password (minimum 8 characters).
            </p>
            <form onSubmit={handlePasswordSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ color: theme.textMuted, fontSize: '0.8rem', display: 'block', marginBottom: '6px', textAlign: 'left' }}>Current Password</label>
                <input
                  type="password"
                  required
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
                  placeholder="Current password"
                  style={{ width: '100%', padding: '10px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '6px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ color: theme.textMuted, fontSize: '0.8rem', display: 'block', marginBottom: '6px', textAlign: 'left' }}>New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))}
                  placeholder="Min 8 characters"
                  style={{ width: '100%', padding: '10px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '6px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ color: theme.textMuted, fontSize: '0.8rem', display: 'block', marginBottom: '6px', textAlign: 'left' }}>Confirm Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                  placeholder="Repeat new password"
                  style={{ width: '100%', padding: '10px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '6px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginTop: '4px' }}>
                <span style={{ fontSize: '0.8rem', color: passwordMessage.isError ? '#f87171' : '#22c55e' }}>
                  {passwordMessage.text}
                </span>
                <button
                  type="submit"
                  disabled={updatingPassword}
                  style={{ background: '#0f766e', color: '#ffffff', border: 'none', padding: '10px 16px', borderRadius: '8px', fontWeight: '600', cursor: updatingPassword ? 'not-allowed' : 'pointer', fontSize: '0.85rem', opacity: updatingPassword ? 0.7 : 1 }}
                >
                  {updatingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* User Preferences / Theme Selection */}
          <div style={{ background: theme.cardBg, padding: '22px', borderRadius: '12px', border: `1px solid ${theme.border}`, transition: 'all 0.3s' }}>
            <h3 style={{ color: theme.textPrimary, fontSize: '1rem', marginTop: 0, marginBottom: '15px' }}>Dashboard Theme</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', color: theme.textPrimary, fontSize: '0.85rem', fontWeight: '500' }}>
                <input
                  type="radio"
                  name="darkThemeRadio"
                  checked={!settings.darkTheme}
                  onChange={() => handleSettingsChange({ target: { name: 'darkTheme', type: 'checkbox', checked: false } })}
                  style={{ cursor: 'pointer', accentColor: '#2563eb' }}
                />
                ☀️ White / Light Theme
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', color: theme.textPrimary, fontSize: '0.85rem', fontWeight: '500' }}>
                <input
                  type="radio"
                  name="darkThemeRadio"
                  checked={settings.darkTheme}
                  onChange={() => handleSettingsChange({ target: { name: 'darkTheme', type: 'checkbox', checked: true } })}
                  style={{ cursor: 'pointer', accentColor: '#2563eb' }}
                />
                🌙 Dark Theme
              </label>
            </div>
          </div>

          {/* Live Rule Preview & Save */}
          <div style={{ background: theme.cardBg, padding: '22px', borderRadius: '12px', border: `1px solid ${theme.border}`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '20px', transition: 'all 0.3s' }}>
            <div>
              <h3 style={{ color: theme.textPrimary, fontSize: '1rem', marginTop: 0, marginBottom: '8px' }}>Active Fleet Status</h3>
              <p style={{ color: theme.textMuted, fontSize: '0.78rem', lineHeight: '1.5' }}>
                Changes are automatically synced for <span style={{ color: '#38bdf8', fontWeight: '600' }}>{settings.companyName || 'Ride Easy'}</span>.
              </p>
            </div>
            <button
              onClick={handleExplicitSave}
              style={{ background: savedToast ? '#16a34a' : '#2563eb', color: theme.onAccent, border: 'none', padding: '12px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', fontSize: '0.9rem', width: '100%', transition: 'background 0.2s' }}
            >
              {savedToast ? '✓ Settings Saved' : 'Save Settings'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
