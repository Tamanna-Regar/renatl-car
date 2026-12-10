import React from 'react';

export default function CalendarTab({
  bookings,
  calendarDate,
  setCalendarDate,
  calendarView,
  setCalendarView,
  calendarFilters,
  setCalendarFilters,
  settings,
  theme,
}) {
  const parseCalendarDate = (value) => {
    if (!value) return null;
    const match = String(value).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
  };

  const sameCalendarDay = (a, b) =>
    a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  const formatCalendarDate = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const getBookingStatus = (booking) => {
    const status = booking.status || 'Pending';
    const end = parseCalendarDate(booking.endDate);
    if (status === 'Confirmed' && end && end < new Date(new Date().setHours(0, 0, 0, 0))) return 'Overdue';
    return status;
  };

  const visibleCalendarBookings = bookings.filter((booking) => {
    const status = getBookingStatus(booking);
    return calendarFilters[status] !== false;
  });

  const bookingFallsOnDate = (booking, date) => {
    const start = parseCalendarDate(booking.startDate);
    const end = parseCalendarDate(booking.endDate) || start;
    if (!start || !end) return false;
    return date >= start && date <= end;
  };

  const getMonthDays = () => {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const previousMonthDays = new Date(year, month, 0).getDate();
    const cells = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      cells.push({ date: new Date(year, month - 1, previousMonthDays - i), outside: true });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({ date: new Date(year, month, day), outside: false });
    }
    let nextDay = 1;
    while (cells.length < 42) {
      cells.push({ date: new Date(year, month + 1, nextDay++), outside: true });
    }
    return cells;
  };

  const calendarMonthTitle = calendarDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });

  const changeCalendarMonth = (amount) => {
    setCalendarDate(new Date(calendarDate.getFullYear(), calendarDate.getMonth() + amount, 1));
  };

  const goToToday = () => setCalendarDate(new Date());

  const calendarStatusStyle = (status) => {
    if (status === 'Confirmed') return { background: settings.darkTheme ? 'rgba(16, 185, 129, 0.18)' : '#dcfce7', color: '#16a34a', border: settings.darkTheme ? '1px solid rgba(16,185,129,.25)' : '1px solid #bbf7d0' };
    if (status === 'Rejected') return { background: settings.darkTheme ? 'rgba(239, 68, 68, 0.18)' : '#fee2e2', color: '#dc2626', border: settings.darkTheme ? '1px solid rgba(239,68,68,.25)' : '1px solid #fecaca' };
    if (status === 'Overdue') return { background: settings.darkTheme ? 'rgba(245, 158, 11, 0.18)' : '#fef3c7', color: '#d97706', border: settings.darkTheme ? '1px solid rgba(245,158,11,.25)' : '1px solid #fde68a' };
    return { background: settings.darkTheme ? 'rgba(59, 130, 246, 0.18)' : '#dbeafe', color: '#2563eb', border: settings.darkTheme ? '1px solid rgba(59,130,246,.25)' : '1px solid #bfdbfe' };
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '190px minmax(0, 1fr)', gap: '18px', alignItems: 'start' }}>
      {/* CALENDAR FILTERS */}
      <div style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: '14px', padding: '18px', boxSizing: 'border-box' }}>
        <h3 style={{ color: theme.textPrimary, fontSize: '0.95rem', margin: '0 0 18px 0' }}>Calendar Filters</h3>
        {['Confirmed', 'Pending', 'Overdue', 'Rejected'].map((status) => (
          <label key={status} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: theme.textSecondary, fontSize: '0.82rem', marginBottom: '14px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={calendarFilters[status]}
              onChange={(e) => setCalendarFilters(prev => ({ ...prev, [status]: e.target.checked }))}
              style={{ accentColor: '#2563eb', width: '14px', height: '14px' }}
            />
            {status}
          </label>
        ))}
        <div style={{ borderTop: `1px solid ${theme.border}`, margin: '18px 0' }} />
        <div style={{ color: theme.textSoft, fontSize: '0.72rem', lineHeight: 1.5 }}>
          Green = confirmed<br />
          Blue = pending<br />
          Orange = overdue<br />
          Red = rejected
        </div>
      </div>

      {/* CALENDAR */}
      <div style={{ background: theme.cardBg, border: `1px solid ${theme.border}`, borderRadius: '14px', padding: '18px', minWidth: 0, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '18px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button onClick={() => changeCalendarMonth(-1)} style={{ background: theme.surfaceAlt, color: theme.textPrimary, border: `1px solid ${theme.border}`, width: '32px', height: '32px', borderRadius: '8px', cursor: 'pointer', fontSize: '1.1rem' }}>‹</button>
            <button onClick={goToToday} style={{ background: theme.surfaceAlt, color: theme.textSecondary, border: `1px solid ${theme.border}`, padding: '7px 11px', borderRadius: '8px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '600' }}>Today</button>
            <button onClick={() => changeCalendarMonth(1)} style={{ background: theme.surfaceAlt, color: theme.textPrimary, border: `1px solid ${theme.border}`, width: '32px', height: '32px', borderRadius: '8px', cursor: 'pointer', fontSize: '1.1rem' }}>›</button>
            <h2 style={{ color: theme.textPrimary, fontSize: '1rem', margin: '0 0 0 10px' }}>{calendarMonthTitle}</h2>
          </div>

          <div style={{ display: 'flex', border: `1px solid ${theme.border}`, borderRadius: '8px', overflow: 'hidden' }}>
            {['month', 'week', 'day'].map(view => (
              <button key={view} onClick={() => setCalendarView(view)} style={{ background: calendarView === view ? '#2563eb' : theme.surfaceAlt, color: calendarView === view ? '#fff' : theme.textSecondary, border: 'none', padding: '8px 13px', cursor: 'pointer', fontSize: '0.72rem', fontWeight: '600', textTransform: 'capitalize' }}>{view}</button>
            ))}
          </div>
        </div>

        {calendarView === 'month' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '7px', marginBottom: '7px' }}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                <div key={day} style={{ color: theme.textSoft, fontSize: '0.68rem', fontWeight: '700', textAlign: 'center', padding: '5px 0', textTransform: 'uppercase' }}>{day}</div>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '7px' }}>
              {getMonthDays().map(({ date, outside }, index) => {
                const dayBookings = visibleCalendarBookings.filter(b => bookingFallsOnDate(b, date));
                const isToday = sameCalendarDay(date, new Date());
                return (
                  <div key={`${formatCalendarDate(date)}-${index}`} style={{ minHeight: '92px', background: outside ? (settings.darkTheme ? '#0b101b' : '#f8fafc') : theme.surfaceAlt, border: `1px solid ${isToday ? '#2563eb' : theme.border}`, borderRadius: '8px', padding: '7px', boxSizing: 'border-box', opacity: outside ? 0.55 : 1, overflow: 'hidden' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                      <span style={{ color: isToday ? '#2563eb' : theme.textSecondary, fontSize: '0.72rem', fontWeight: '700' }}>{date.getDate()}</span>
                      {isToday && <span style={{ color: '#2563eb', fontSize: '0.58rem', fontWeight: '700' }}>TODAY</span>}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      {dayBookings.slice(0, 3).map((booking, bookingIndex) => {
                        const status = getBookingStatus(booking);
                        const statusStyle = calendarStatusStyle(status);
                        return (
                          <div key={`${booking.vehicleName || 'vehicle'}-${bookingIndex}`} title={`${booking.vehicleName || 'Vehicle'} | ${booking.userEmail || 'Customer'} | ${booking.startDate || ''} - ${booking.endDate || ''}`} style={{ ...statusStyle, padding: '4px 5px', borderRadius: '4px', fontSize: '0.61rem', fontWeight: '600', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {booking.vehicleName || 'Vehicle'}
                          </div>
                        );
                      })}
                      {dayBookings.length > 3 && <div style={{ color: theme.textSoft, fontSize: '0.58rem', paddingLeft: '4px' }}>+{dayBookings.length - 3} more</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {calendarView === 'week' && (
          <div style={{ color: theme.textSecondary, fontSize: '0.82rem', background: theme.surfaceAlt, border: `1px solid ${theme.border}`, borderRadius: '10px', padding: '20px' }}>
            <strong style={{ color: theme.textPrimary }}>Weekly schedule</strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '8px', marginTop: '15px' }}>
              {Array.from({ length: 7 }, (_, i) => {
                const start = new Date(calendarDate.getFullYear(), calendarDate.getMonth(), calendarDate.getDate() - calendarDate.getDay() + i);
                const dayBookings = visibleCalendarBookings.filter(b => bookingFallsOnDate(b, start));
                return (
                  <div key={i} style={{ minHeight: '130px', border: `1px solid ${theme.border}`, borderRadius: '8px', padding: '8px', background: theme.cardBg }}>
                    <div style={{ color: theme.textMuted, fontSize: '0.65rem', marginBottom: '7px' }}>{start.toLocaleString('en-US', { weekday: 'short' })} {start.getDate()}</div>
                    {dayBookings.map((b, j) => { const status = getBookingStatus(b); const st = calendarStatusStyle(status); return <div key={j} style={{ ...st, padding: '5px', borderRadius: '4px', marginBottom: '4px', fontSize: '0.62rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.vehicleName || 'Vehicle'}</div>; })}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {calendarView === 'day' && (
          <div style={{ color: theme.textSecondary, background: theme.surfaceAlt, border: `1px solid ${theme.border}`, borderRadius: '10px', padding: '20px' }}>
            <h3 style={{ color: theme.textPrimary, margin: '0 0 14px', fontSize: '0.95rem' }}>{calendarDate.toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</h3>
            {visibleCalendarBookings.filter(b => bookingFallsOnDate(b, calendarDate)).length === 0 ? (
              <div style={{ color: theme.textSoft, fontSize: '0.8rem' }}>No rentals scheduled for this day.</div>
            ) : (
              visibleCalendarBookings.filter(b => bookingFallsOnDate(b, calendarDate)).map((b, i) => {
                const status = getBookingStatus(b);
                const st = calendarStatusStyle(status);
                return (
                  <div key={i} style={{ ...st, borderRadius: '8px', padding: '12px', marginBottom: '8px' }}>
                    <div style={{ fontWeight: '700', fontSize: '0.82rem' }}>{b.vehicleName || 'Vehicle'}</div>
                    <div style={{ fontSize: '0.7rem', marginTop: '4px' }}>{b.userEmail || 'Customer'} • {b.startDate || '-'} to {b.endDate || '-'}</div>
                    <div style={{ fontSize: '0.65rem', marginTop: '5px', fontWeight: '700' }}>{status}</div>
                  </div>
                );
              })
            )}
          </div>
        )}

        <div style={{ marginTop: '14px', display: 'flex', gap: '15px', flexWrap: 'wrap', color: theme.textSoft, fontSize: '0.65rem' }}>
          <span>● Confirmed</span><span>● Pending</span><span>● Overdue</span><span>● Rejected</span>
          <span style={{ marginLeft: 'auto' }}>{visibleCalendarBookings.length} booking{visibleCalendarBookings.length === 1 ? '' : 's'}</span>
        </div>
      </div>
    </div>
  );
}
