import React from 'react';

export default function MaintenanceTab({ maintenanceOrders, maintenanceForm, setMaintenanceForm, createMaintenanceOrder, updateMaintenanceOrder, vehicles, theme }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 0.8fr) minmax(0, 1.2fr)', gap: '18px' }}>
      <form onSubmit={createMaintenanceOrder} style={{ background: theme.cardBg, padding: '20px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
        <h3 style={{ color: theme.textPrimary, marginTop: 0 }}>Create Service Work Order</h3>
        <select required value={maintenanceForm.vehicleName} onChange={(event) => {
          const vehicle = vehicles.find((item) => item.name === event.target.value);
          setMaintenanceForm({ ...maintenanceForm, vehicleName: event.target.value, vehicleId: String(vehicle?.id || vehicle?._id || ''), vehicleType: vehicle?.type || 'car' });
        }} style={{ width: '100%', padding: '10px', marginBottom: '10px', background: theme.inputBg, color: theme.inputText, border: `1px solid ${theme.borderStrong}`, borderRadius: '6px' }}>
          <option value="">Select vehicle</option>
          {vehicles.map((vehicle, index) => <option key={`${vehicle.name}-${index}`} value={vehicle.name}>{vehicle.name} ({vehicle.type || 'car'})</option>)}
        </select>
        <input required placeholder="Issue / service required" value={maintenanceForm.issue} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, issue: event.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '10px', marginBottom: '10px', background: theme.inputBg, color: theme.inputText, border: `1px solid ${theme.borderStrong}`, borderRadius: '6px' }} />
        <input placeholder="Mechanic / workshop" value={maintenanceForm.mechanic} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, mechanic: event.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '10px', marginBottom: '10px', background: theme.inputBg, color: theme.inputText, border: `1px solid ${theme.borderStrong}`, borderRadius: '6px' }} />
        <input required type="date" value={maintenanceForm.scheduledDate} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, scheduledDate: event.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '10px', marginBottom: '10px', background: theme.inputBg, color: theme.inputText, border: `1px solid ${theme.borderStrong}`, borderRadius: '6px' }} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          <input type="number" min="0" placeholder="Parts cost" value={maintenanceForm.partsCost} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, partsCost: event.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '10px', background: theme.inputBg, color: theme.inputText, border: `1px solid ${theme.borderStrong}`, borderRadius: '6px' }} />
          <input type="number" min="0" placeholder="Labour cost" value={maintenanceForm.labourCost} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, labourCost: event.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '10px', background: theme.inputBg, color: theme.inputText, border: `1px solid ${theme.borderStrong}`, borderRadius: '6px' }} />
        </div>
        <textarea placeholder="Repair notes" value={maintenanceForm.notes} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, notes: event.target.value })} style={{ width: '100%', boxSizing: 'border-box', minHeight: '90px', marginTop: '10px', padding: '10px', background: theme.inputBg, color: theme.inputText, border: `1px solid ${theme.borderStrong}`, borderRadius: '6px' }} />
        <button type="submit" style={{ width: '100%', marginTop: '12px', padding: '11px', border: 0, borderRadius: '6px', background: '#2563eb', color: '#fff', fontWeight: 700 }}>Create Work Order</button>
      </form>
      <div style={{ background: theme.cardBg, padding: '20px', borderRadius: '10px', border: `1px solid ${theme.border}` }}>
        <h3 style={{ color: theme.textPrimary, marginTop: 0 }}>Service History &amp; Active Orders</h3>
        {maintenanceOrders.length === 0 ? <p style={{ color: theme.textMuted }}>No maintenance work orders yet.</p> : maintenanceOrders.map((order) => (
          <div key={order.work_order_id} style={{ padding: '12px 0', borderBottom: `1px solid ${theme.divider}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
              <strong style={{ color: theme.textPrimary }}>{order.vehicle_name}</strong>
              <span style={{ color: order.status === 'completed' ? '#22c55e' : '#f59e0b', fontSize: '0.78rem', fontWeight: 700 }}>{order.status}</span>
            </div>
            <div style={{ color: theme.textMuted, fontSize: '0.8rem', margin: '5px 0' }}>{order.issue} · ₹{Number(order.total_cost || 0).toLocaleString('en-IN')}</div>
            <div style={{ color: theme.textSoft, fontSize: '0.75rem' }}>Mechanic: {order.mechanic || 'Not assigned'} · Due: {order.scheduled_date}</div>
            <div style={{ display: 'flex', gap: '7px', marginTop: '8px' }}>
              {order.status === 'open' && <button onClick={() => updateMaintenanceOrder(order, 'in_progress')} style={{ padding: '5px 8px' }}>Start service</button>}
              {order.status === 'in_progress' && <button onClick={() => updateMaintenanceOrder(order, 'completed')} style={{ padding: '5px 8px' }}>Mark completed</button>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
