import React, { useCallback, useEffect, useMemo, useState } from 'react';
import API_BASE_URL from '../../config/api';

const STATUS_BADGE = {
  'Pending Review': { bg: 'rgba(245, 158, 11, 0.16)', color: '#fbbf24', border: 'rgba(245, 158, 11, 0.4)' },
  'In Review': { bg: 'rgba(56, 189, 248, 0.16)', color: '#38bdf8', border: 'rgba(56, 189, 248, 0.4)' },
  'Repair Scheduled': { bg: 'rgba(168, 85, 247, 0.16)', color: '#c084fc', border: 'rgba(168, 85, 247, 0.4)' },
  Resolved: { bg: 'rgba(34, 197, 94, 0.16)', color: '#4ade80', border: 'rgba(34, 197, 94, 0.4)' },
};

export default function DamageTab({ theme }) {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [updatingId, setUpdatingId] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState('');

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('accessToken') || '';
      const response = await fetch(`${API_BASE_URL}/api/admin/damage-reports`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.detail || 'Failed to load damage reports.');
      }
      setReports(Array.isArray(data.reports) ? data.reports : []);
    } catch (err) {
      setError(err.message || 'Unable to fetch live damage reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleStatusUpdate = async (report, nextStatus) => {
    const reportId = report.id || report.report_id;
    if (!reportId) return;

    let repairCost = report.repair_cost ?? null;
    let adminNotes = report.admin_notes ?? '';

    if (nextStatus === 'Repair Scheduled' || nextStatus === 'Resolved') {
      const costPrompt = window.prompt(
        `Estimated / final repair cost in Rs for ${report.vehicle_name || 'this vehicle'} (optional):`,
        repairCost !== null && repairCost !== undefined ? String(repairCost) : '0'
      );
      if (costPrompt === null) return;
      const parsedCost = Number(costPrompt);
      if (!Number.isNaN(parsedCost) && parsedCost >= 0) {
        repairCost = parsedCost;
      }

      const notesPrompt = window.prompt(
        'Admin review notes (optional):',
        adminNotes || ''
      );
      if (notesPrompt !== null) {
        adminNotes = notesPrompt;
      }
    }

    setUpdatingId(reportId);
    try {
      const token = localStorage.getItem('accessToken') || '';
      const response = await fetch(`${API_BASE_URL}/api/admin/damage-reports/${reportId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          status: nextStatus,
          repair_cost: repairCost,
          admin_notes: adminNotes,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.detail || 'Could not update damage report.');
      }

      setReports((prev) =>
        prev.map((item) =>
          (item.id || item.report_id) === reportId
            ? { ...item, status: nextStatus, repair_cost: repairCost, admin_notes: adminNotes }
            : item
        )
      );
    } catch (err) {
      alert(err.message || 'Status update failed.');
    } finally {
      setUpdatingId('');
    }
  };

  const counts = useMemo(() => {
    return {
      total: reports.length,
      pending: reports.filter((r) => (r.status || 'Pending Review') === 'Pending Review').length,
      active: reports.filter((r) => ['In Review', 'Repair Scheduled'].includes(r.status)).length,
      resolved: reports.filter((r) => r.status === 'Resolved').length,
    };
  }, [reports]);

  const filteredReports = useMemo(() => {
    if (filterStatus === 'All') return reports;
    return reports.filter((r) => (r.status || 'Pending Review') === filterStatus);
  }, [reports, filterStatus]);

  return (
    <div style={{ display: 'grid', gap: '18px' }}>
      {/* Summary Header Card */}
      <div
        style={{
          background: theme.cardBg,
          padding: '20px',
          borderRadius: '10px',
          border: `1px solid ${theme.border}`,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '16px',
          }}
        >
          <div>
            <h3 style={{ color: theme.textPrimary, fontSize: '1.15rem', margin: 0 }}>
              Vehicle Damage Reports
            </h3>
            <p style={{ color: theme.textMuted, fontSize: '0.82rem', margin: '4px 0 0' }}>
              Review customer-submitted post-ride incident reports, inspect photos, and track repair status.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              style={{
                padding: '8px 12px',
                borderRadius: '6px',
                border: `1px solid ${theme.borderStrong}`,
                background: theme.inputBg,
                color: theme.inputText,
                fontSize: '0.85rem',
              }}
            >
              <option value="All">All Statuses ({counts.total})</option>
              <option value="Pending Review">Pending Review ({counts.pending})</option>
              <option value="In Review">In Review</option>
              <option value="Repair Scheduled">Repair Scheduled</option>
              <option value="Resolved">Resolved ({counts.resolved})</option>
            </select>

            <button
              type="button"
              onClick={fetchReports}
              style={{
                padding: '8px 14px',
                borderRadius: '6px',
                border: 0,
                background: '#2563eb',
                color: '#fff',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              ↻ Refresh
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '12px',
          }}
        >
          {[
            { label: 'Total Reports', value: counts.total, accent: '#38bdf8' },
            { label: 'Pending Review', value: counts.pending, accent: '#f59e0b' },
            { label: 'In Review / Repair', value: counts.active, accent: '#a855f7' },
            { label: 'Resolved', value: counts.resolved, accent: '#22c55e' },
          ].map((kpi) => (
            <div
              key={kpi.label}
              style={{
                padding: '12px 14px',
                borderRadius: '8px',
                border: `1px solid ${theme.border}`,
                background: theme.inputBg,
              }}
            >
              <div style={{ color: theme.textMuted, fontSize: '0.75rem', fontWeight: 600 }}>
                {kpi.label}
              </div>
              <div style={{ color: kpi.accent, fontSize: '1.35rem', fontWeight: 800, marginTop: '4px' }}>
                {kpi.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Reports List */}
      <div
        style={{
          background: theme.cardBg,
          padding: '20px',
          borderRadius: '10px',
          border: `1px solid ${theme.border}`,
        }}
      >
        {loading ? (
          <div style={{ color: theme.textSoft, fontSize: '0.9rem', padding: '20px 0', textAlign: 'center' }}>
            Loading damage reports...
          </div>
        ) : error ? (
          <div style={{ color: '#f87171', fontSize: '0.9rem', padding: '12px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.1)' }}>
            {error}
          </div>
        ) : filteredReports.length === 0 ? (
          <div style={{ color: theme.textSoft, fontSize: '0.9rem', padding: '28px 0', textAlign: 'center' }}>
            No damage reports found{filterStatus !== 'All' ? ` for "${filterStatus}"` : ' yet'}. Customers can submit reports from <strong>My Bookings → ⚠️ Report Damage</strong>.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '14px' }}>
            {filteredReports.map((report) => {
              const status = report.status || 'Pending Review';
              const badge = STATUS_BADGE[status] || STATUS_BADGE['Pending Review'];
              const reportId = report.id || report.report_id;
              const isBusy = updatingId === reportId;

              return (
                <div
                  key={reportId || `${report.booking_id}-${report.created_at}`}
                  style={{
                    padding: '16px',
                    borderRadius: '10px',
                    border: `1px solid ${theme.border}`,
                    background: theme.inputBg,
                    display: 'grid',
                    gap: '10px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      flexWrap: 'wrap',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong style={{ color: theme.textPrimary, fontSize: '1rem' }}>
                          {report.vehicle_name || 'Vehicle'}
                        </strong>
                        <span
                          style={{
                            padding: '2px 9px',
                            borderRadius: '999px',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            background: badge.bg,
                            color: badge.color,
                            border: `1px solid ${badge.border}`,
                          }}
                        >
                          {status}
                        </span>
                      </div>
                      <div style={{ color: theme.textMuted, fontSize: '0.78rem', marginTop: '4px' }}>
                        Booking: <strong>#{report.booking_id || 'N/A'}</strong> · Customer: <strong>{report.user_email || 'Unknown'}</strong> · Reported:{' '}
                        {report.created_at ? new Date(report.created_at).toLocaleString('en-IN') : 'N/A'}
                      </div>
                    </div>

                    {report.repair_cost !== undefined && report.repair_cost !== null && (
                      <div style={{ color: '#fbbf24', fontWeight: 700, fontSize: '0.88rem' }}>
                        Repair Cost: ₹{Number(report.repair_cost).toLocaleString('en-IN')}
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      color: theme.textPrimary,
                      fontSize: '0.9rem',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: theme.cardBg,
                      border: `1px solid ${theme.divider}`,
                    }}
                  >
                    {report.description}
                  </div>

                  {report.admin_notes && (
                    <div style={{ color: theme.textSoft, fontSize: '0.8rem' }}>
                      <strong>Admin Notes:</strong> {report.admin_notes}
                    </div>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '10px',
                    }}
                  >
                    <div>
                      {report.photo_url ? (
                        <button
                          type="button"
                          onClick={() => setPreviewPhoto(report.photo_url)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '6px',
                            border: `1px solid ${theme.borderStrong}`,
                            background: 'transparent',
                            color: '#38bdf8',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          🖼️ View Damage Photo
                        </button>
                      ) : (
                        <span style={{ color: theme.textSoft, fontSize: '0.78rem' }}>No photo attached</span>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {status !== 'In Review' && status !== 'Resolved' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStatusUpdate(report, 'In Review')}
                          style={{
                            padding: '6px 11px',
                            borderRadius: '6px',
                            border: 0,
                            background: '#0284c7',
                            color: '#fff',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: isBusy ? 'wait' : 'pointer',
                          }}
                        >
                          Mark In Review
                        </button>
                      )}
                      {status !== 'Repair Scheduled' && status !== 'Resolved' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStatusUpdate(report, 'Repair Scheduled')}
                          style={{
                            padding: '6px 11px',
                            borderRadius: '6px',
                            border: 0,
                            background: '#7c3aed',
                            color: '#fff',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: isBusy ? 'wait' : 'pointer',
                          }}
                        >
                          Schedule Repair
                        </button>
                      )}
                      {status !== 'Resolved' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStatusUpdate(report, 'Resolved')}
                          style={{
                            padding: '6px 11px',
                            borderRadius: '6px',
                            border: 0,
                            background: '#16a34a',
                            color: '#fff',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: isBusy ? 'wait' : 'pointer',
                          }}
                        >
                          ✓ Mark Resolved
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Photo Preview Modal */}
      {previewPhoto && (
        <div
          onClick={() => setPreviewPhoto('')}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            background: 'rgba(0,0,0,0.82)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#0f172a',
              borderRadius: '12px',
              padding: '14px',
              maxWidth: '640px',
              width: '100%',
              border: '1px solid #334155',
              textAlign: 'center',
            }}
          >
            <img
              src={previewPhoto}
              alt="Damage evidence"
              style={{ maxHeight: '72vh', width: '100%', objectFit: 'contain', borderRadius: '8px' }}
            />
            <button
              type="button"
              onClick={() => setPreviewPhoto('')}
              style={{
                marginTop: '12px',
                padding: '8px 18px',
                borderRadius: '6px',
                border: 0,
                background: '#ef4444',
                color: '#fff',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Close Preview
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
