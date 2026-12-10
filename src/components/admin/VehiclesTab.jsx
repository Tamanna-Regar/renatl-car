import React from 'react';

export default function VehiclesTab({ vehicles, newVehicle, setNewVehicle, handleAddVehicle, handleUpdateVehicle, handleDeleteVehicle, editingVehicle, setEditingVehicle, viewingVehicle, setViewingVehicle, showAddModal, setShowAddModal, fleetHealthSummary, theme }) {
  return (
    <div style={{ background: theme.cardBg, padding: '20px', borderRadius: '10px', border: `1px solid ${theme.border}`, position: 'relative' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
        <h3 style={{ color: theme.textPrimary, fontSize: '1.1rem', margin: 0 }}>Fleet Management</h3>
        <button
          onClick={() => setShowAddModal(!showAddModal)}
          style={{ background: '#2563eb', color: theme.onAccent, border: 'none', padding: '8px 14px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.8rem' }}
        >
          {showAddModal ? 'Cancel' : '+ Add Vehicle'}
        </button>
      </div>

      {/* ADD VEHICLE FORM */}
      {showAddModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(2, 6, 23, 0.72)',
          backdropFilter: 'blur(3px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px',
          zIndex: 1000
        }}>
          <form onSubmit={handleAddVehicle} style={{
            width: '100%',
            maxWidth: '680px',
            maxHeight: '90vh',
            overflowY: 'auto',
            background: theme.cardBg,
            border: `1px solid ${theme.borderStrong}`,
            borderRadius: '14px',
            boxShadow: '0 25px 60px rgba(0,0,0,0.35)',
            padding: '24px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '22px' }}>
              <div>
                <h2 style={{ margin: 0, color: theme.textPrimary, fontSize: '1.35rem' }}>Create New Vehicle</h2>
                <p style={{ margin: '6px 0 0', color: theme.textMuted, fontSize: '0.82rem' }}>Add a vehicle to your Ride Easy rental fleet</p>
              </div>
              <button type="button" onClick={() => setShowAddModal(false)} style={{ background: 'transparent', border: 'none', color: theme.textMuted, fontSize: '1.5rem', cursor: 'pointer', lineHeight: 1 }}>×</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              {/* Image Upload Preview */}
              <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '4px' }}>
                <div style={{ width: '70px', height: '70px', borderRadius: '10px', border: `1px dashed ${theme.borderStrong}`, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', background: theme.surface }}>
                  {newVehicle.image ? (
                    <img src={newVehicle.image} alt="preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                  ) : (
                    <span style={{ fontSize: '1.5rem', color: theme.textMuted }}>🚗</span>
                  )}
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Vehicle Image URL</label>
                  <input type="url" placeholder="https://example.com/car.jpg" value={newVehicle.image || ''} onChange={(e) => setNewVehicle({...newVehicle, image: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', outline: 'none' }} />
                </div>
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Vehicle Name</label>
                <input type="text" placeholder="e.g. SUV Luxury" value={newVehicle.name} onChange={(e) => setNewVehicle({...newVehicle, name: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', outline: 'none' }} required />
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Vehicle Type</label>
                <select value={(newVehicle.type || 'car').toLowerCase()} onChange={(e) => setNewVehicle({...newVehicle, type: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem' }}>
                  <option value="car">Car</option>
                  <option value="bike">Bike</option>
                </select>
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Brand</label>
                <input type="text" placeholder="e.g. Volvo" value={newVehicle.brand || ''} onChange={(e) => setNewVehicle({...newVehicle, brand: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', outline: 'none' }} />
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Model</label>
                <input type="text" placeholder="e.g. C40 EV" value={newVehicle.model || ''} onChange={(e) => setNewVehicle({...newVehicle, model: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', outline: 'none' }} />
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Year</label>
                <input type="number" placeholder="2021" value={newVehicle.year || ''} onChange={(e) => setNewVehicle({...newVehicle, year: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', outline: 'none' }} />
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Price Per Day</label>
                <input type="number" min="0" placeholder="e.g. 1500" value={newVehicle.pricePerDay} onChange={(e) => setNewVehicle({...newVehicle, pricePerDay: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', outline: 'none' }} required />
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Category</label>
                <select value={newVehicle.category || 'SUV'} onChange={(e) => setNewVehicle({...newVehicle, category: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem' }}>
                  <option value="Sedan">Sedan</option>
                  <option value="SUV">SUV</option>
                  <option value="Hatchback">Hatchback</option>
                  <option value="Luxury">Luxury</option>
                </select>
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Transmission</label>
                <select value={newVehicle.transmission || 'Automatic'} onChange={(e) => setNewVehicle({...newVehicle, transmission: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem' }}>
                  <option value="Automatic">Automatic</option>
                  <option value="Manual">Manual</option>
                </select>
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Fuel Type</label>
                <select value={newVehicle.fuelType} onChange={(e) => setNewVehicle({...newVehicle, fuelType: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem' }}>
                  <option value="Petrol">Petrol</option>
                  <option value="Diesel">Diesel</option>
                  <option value="Electric">Electric</option>
                  <option value="CNG">CNG</option>
                </select>
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Seating Capacity</label>
                <input type="number" placeholder="5" value={newVehicle.seatingCapacity || ''} onChange={(e) => setNewVehicle({...newVehicle, seatingCapacity: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', outline: 'none' }} />
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>
                  {(newVehicle.type || '').toLowerCase() === 'bike' ? 'Engine (CC)' : 'Mileage (km/l)'}
                </label>
                {(newVehicle.type || '').toLowerCase() === 'bike' ? (
                  <input type="number" min="0" placeholder="e.g. 350" value={newVehicle.engineCc || ''} onChange={(e) => setNewVehicle({...newVehicle, engineCc: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', outline: 'none' }} />
                ) : (
                  <input type="number" min="0" step="0.1" placeholder="e.g. 18.5" value={newVehicle.mileageKmpl || ''} onChange={(e) => setNewVehicle({...newVehicle, mileageKmpl: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', outline: 'none' }} />
                )}
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Battery Range (km)</label>
                <input type="number" min="0" placeholder="For electric vehicles" value={newVehicle.batteryRangeKm || ''} onChange={(e) => setNewVehicle({...newVehicle, batteryRangeKm: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', outline: 'none' }} />
              </div>

              {(newVehicle.type || '').toLowerCase() === 'bike' && (
                <>
                  <div>
                    <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Helmet Count</label>
                    <input type="number" min="0" value={newVehicle.helmetCount || '0'} onChange={(e) => setNewVehicle({...newVehicle, helmetCount: e.target.value, helmetIncluded: Number(e.target.value) > 0})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', outline: 'none' }} />
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: theme.textSecondary, fontSize: '0.8rem', alignSelf: 'end', paddingBottom: '11px' }}>
                    <input type="checkbox" checked={newVehicle.helmetIncluded} onChange={(e) => setNewVehicle({...newVehicle, helmetIncluded: e.target.checked})} />
                    Helmet included with rental
                  </label>
                </>
              )}

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Location</label>
                <select value={newVehicle.location || 'Delhi'} onChange={(e) => setNewVehicle({...newVehicle, location: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem' }}>
                  <option value="Delhi">Delhi</option>
                  <option value="Mumbai">Mumbai</option>
                  <option value="Jaipur">Jaipur</option>
                  <option value="Bengaluru">Bengaluru</option>
                </select>
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Vehicle Status</label>
                <select value={newVehicle.status} onChange={(e) => setNewVehicle({...newVehicle, status: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem' }}>
                  <option value="Available">Available</option>
                  <option value="Rented">Rented</option>
                  <option value="Maintenance">Maintenance</option>
                </select>
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Odometer (km)</label>
                <input type="number" min="0" value={newVehicle.odometer || ''} onChange={(e) => setNewVehicle({...newVehicle, odometer: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', outline: 'none' }} />
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Last Service (km)</label>
                <input type="number" min="0" value={newVehicle.lastServiceKm || ''} onChange={(e) => setNewVehicle({...newVehicle, lastServiceKm: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', outline: 'none' }} />
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Service Interval (km)</label>
                <input type="number" min="1000" value={newVehicle.serviceIntervalKm || '5000'} onChange={(e) => setNewVehicle({...newVehicle, serviceIntervalKm: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', outline: 'none' }} />
              </div>

              <div>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Next Service Date</label>
                <input type="date" value={newVehicle.nextServiceDate || ''} onChange={(e) => setNewVehicle({...newVehicle, nextServiceDate: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', outline: 'none' }} />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ color: theme.textSecondary, fontSize: '0.8rem', fontWeight: '600', display: 'block', marginBottom: '7px' }}>Description</label>
                <textarea rows="4" placeholder="Enter vehicle description..." value={newVehicle.description} onChange={(e) => setNewVehicle({...newVehicle, description: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.inputText, borderRadius: '7px', fontSize: '0.88rem', resize: 'vertical', fontFamily: 'inherit' }} />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '24px', paddingTop: '18px', borderTop: `1px solid ${theme.border}` }}>
              <button type="button" onClick={() => setShowAddModal(false)} style={{ background: theme.surface, color: theme.textSecondary, border: `1px solid ${theme.borderStrong}`, padding: '10px 18px', borderRadius: '7px', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}>Cancel</button>
              <button type="submit" style={{ background: '#2563eb', color: theme.onAccent, border: 'none', padding: '10px 20px', borderRadius: '7px', cursor: 'pointer', fontWeight: '700', fontSize: '0.85rem' }}>List Your Vehicle</button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT VEHICLE FORM MODAL */}
      {editingVehicle && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.7)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '16px', boxSizing: 'border-box' }}>
          <div style={{ background: theme.surface, padding: '25px', borderRadius: '10px', width: '100%', maxWidth: '420px', maxHeight: '90vh', overflowY: 'auto', border: `1px solid ${theme.divider}`, boxSizing: 'border-box' }}>
            <h3 style={{ color: theme.textPrimary, marginTop: 0, marginBottom: '15px' }}>✏️ Edit Vehicle</h3>
            <form onSubmit={handleUpdateVehicle}>
              <div style={{ marginBottom: '12px' }}>
                <label style={{ fontSize: '0.75rem', color: theme.textMuted, display: 'block', marginBottom: '4px' }}>Vehicle Name</label>
                <input type="text" value={editingVehicle.name || ''} onChange={(e) => setEditingVehicle({...editingVehicle, name: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '8px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.textPrimary, borderRadius: '4px' }} required />
              </div>
              <div style={{ marginBottom: '12px' }}>
                <label style={{ fontSize: '0.75rem', color: theme.textMuted, display: 'block', marginBottom: '4px' }}>Type</label>
                <select value={(editingVehicle.type || 'car').toLowerCase()} onChange={(e) => setEditingVehicle({...editingVehicle, type: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '8px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.textPrimary, borderRadius: '4px' }}>
                  <option value="car">Car</option>
                  <option value="bike">Bike</option>
                </select>
              </div>
              <div style={{ marginBottom: '12px' }}>
                <label style={{ fontSize: '0.75rem', color: theme.textMuted, display: 'block', marginBottom: '4px' }}>Number Plate</label>
                <input type="text" value={editingVehicle.numberPlate || editingVehicle.car_number || ''} onChange={(e) => setEditingVehicle({...editingVehicle, numberPlate: e.target.value, car_number: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '8px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.textPrimary, borderRadius: '4px' }} />
              </div>
              <div style={{ marginBottom: '12px' }}>
                <label style={{ fontSize: '0.75rem', color: theme.textMuted, display: 'block', marginBottom: '4px' }}>Price Per Day</label>
                <input type="number" min="1" value={editingVehicle.pricePerDay ?? editingVehicle.price_per_day ?? ''} onChange={(e) => setEditingVehicle({...editingVehicle, pricePerDay: e.target.value, price_per_day: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '8px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.textPrimary, borderRadius: '4px' }} required />
              </div>
              <div style={{ marginBottom: '12px' }}>
                <label style={{ fontSize: '0.75rem', color: theme.textMuted, display: 'block', marginBottom: '4px' }}>Status</label>
                <select value={editingVehicle.status || 'Available'} onChange={(e) => setEditingVehicle({...editingVehicle, status: e.target.value})} style={{ width: '100%', boxSizing: 'border-box', padding: '8px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.textPrimary, borderRadius: '4px' }}>
                  <option value="Available">Available</option>
                  <option value="Rented">Rented</option>
                  <option value="Maintenance">Maintenance</option>
                </select>
              </div>
              <div style={{ marginBottom: '15px' }}>
                <label style={{ fontSize: '0.75rem', color: theme.textMuted, display: 'block', marginBottom: '4px' }}>Vehicle Image URL</label>
                <input
                  type="url"
                  value={editingVehicle.image || ''}
                  onChange={(e) => setEditingVehicle({ ...editingVehicle, image: e.target.value })}
                  placeholder="https://example.com/car.jpg"
                  style={{ width: '100%', boxSizing: 'border-box', padding: '8px', background: theme.inputBg, border: `1px solid ${theme.borderStrong}`, color: theme.textPrimary, borderRadius: '4px' }}
                />
                {editingVehicle.image && (
                  <img
                    src={editingVehicle.image}
                    alt={editingVehicle.name || 'Vehicle'}
                    style={{ width: '100%', height: '140px', objectFit: 'cover', borderRadius: '6px', marginTop: '10px', border: `1px solid ${theme.border}` }}
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                )}
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setEditingVehicle(null)} style={{ padding: '8px 14px', background: '#64748b', color: theme.onAccent, border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ padding: '8px 14px', background: '#2563eb', color: theme.onAccent, border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Update</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW VEHICLE MODAL */}
      {viewingVehicle && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.75)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ background: theme.cardBg, padding: '25px', borderRadius: '12px', width: '520px', border: `1px solid ${theme.border}`, color: theme.textSecondary, boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: `1px solid ${theme.border}`, paddingBottom: '15px', marginBottom: '15px' }}>
              <div>
                <h3 style={{ color: theme.textPrimary, fontSize: '1.2rem', margin: '0 0 4px 0' }}>{viewingVehicle.name}</h3>
                {viewingVehicle.image && (
                  <img
                    src={viewingVehicle.image}
                    alt={viewingVehicle.name}
                    style={{ width: '100%', height: '220px', objectFit: 'cover', borderRadius: '8px', marginTop: '10px', marginBottom: '15px' }}
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                )}
                <span style={{ fontSize: '0.75rem', color: theme.textMuted }}>{viewingVehicle.type || 'Car'} • Fleet Management • Active</span>
              </div>
              <button onClick={() => setViewingVehicle(null)} style={{ background: theme.surface, color: theme.textMuted, border: 'none', borderRadius: '50%', width: '28px', height: '28px', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
              <div style={{ background: theme.surfaceAlt, padding: '12px', borderRadius: '8px', border: `1px solid ${theme.border}` }}>
                <div style={{ fontSize: '0.75rem', color: theme.textMuted, fontWeight: 'bold', marginBottom: '8px' }}>Basic Information</div>
                <div style={{ fontSize: '0.8rem', marginBottom: '5px', display: 'flex', justifyContent: 'space-between' }}><span>Type:</span> <b style={{ color: theme.textPrimary }}>{viewingVehicle.type || 'Car'}</b></div>
                <div style={{ fontSize: '0.8rem', marginBottom: '5px', display: 'flex', justifyContent: 'space-between' }}><span>Number Plate:</span> <b style={{ color: theme.textPrimary }}>{viewingVehicle.numberPlate || viewingVehicle.car_number || 'N/A'}</b></div>
                <div style={{ fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between' }}><span>Status:</span> <b style={{ color: '#22c55e' }}>{viewingVehicle.status || 'Available'}</b></div>
              </div>

              <div style={{ background: theme.surfaceAlt, padding: '12px', borderRadius: '8px', border: `1px solid ${theme.border}` }}>
                <div style={{ fontSize: '0.75rem', color: theme.textMuted, fontWeight: 'bold', marginBottom: '8px' }}>Rental Pricing</div>
                <div style={{ fontSize: '0.8rem', marginBottom: '5px', display: 'flex', justifyContent: 'space-between' }}><span>Price / Day:</span> <b style={{ color: '#38bdf8' }}>{viewingVehicle.pricePerDay ? `₹${viewingVehicle.pricePerDay}` : (viewingVehicle.price_per_day ? `₹${viewingVehicle.price_per_day}` : (viewingVehicle.price || 'N/A'))}</b></div>
                <div style={{ fontSize: '0.8rem', marginBottom: '5px', display: 'flex', justifyContent: 'space-between' }}><span>Odometer:</span> <b style={{ color: theme.textPrimary }}>{viewingVehicle.odometer ? `${viewingVehicle.odometer} km` : 'Not recorded'}</b></div>
                <div style={{ fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between' }}><span>Fuel Type:</span> <b style={{ color: '#22c55e' }}>{viewingVehicle.fuelType || viewingVehicle.fuel_type || 'N/A'}</b></div>
              </div>
            </div>

            <div style={{ background: theme.surfaceAlt, padding: '12px', borderRadius: '8px', border: `1px solid ${theme.border}`, marginBottom: '20px' }}>
              <div style={{ fontSize: '0.75rem', color: theme.textMuted, fontWeight: 'bold', marginBottom: '8px' }}>Fleet Service Details</div>
              <div style={{ fontSize: '0.75rem', color: theme.textSecondary, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <span style={{ width: '8px', height: '8px', background: '#22c55e', borderRadius: '50%' }}></span>
                Next Service Date: {viewingVehicle.nextServiceDate || 'Not scheduled'}
              </div>
              <div style={{ fontSize: '0.75rem', color: theme.textSecondary, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ width: '8px', height: '8px', background: '#3b82f6', borderRadius: '50%' }}></span>
                Service Interval: {viewingVehicle.serviceIntervalKm ? `${viewingVehicle.serviceIntervalKm} km` : '5000 km'}
              </div>
            </div>

            <button onClick={() => setViewingVehicle(null)} style={{ width: '100%', padding: '10px', background: '#2563eb', color: theme.onAccent, border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.85rem' }}>Close Details</button>
          </div>
        </div>
      )}

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
          <thead>
            <tr style={{ borderBottom: `1px solid ${theme.borderStrong}`, color: theme.textMuted }}>
              <th style={{ padding: '12px' }}>Vehicle Name</th>
              <th style={{ padding: '12px' }}>Type</th>
              <th style={{ padding: '12px' }}>Number Plate</th>
              <th style={{ padding: '12px' }}>Price/Day</th>
              <th style={{ padding: '12px' }}>Status</th>
              <th style={{ padding: '12px', textAlign: 'center' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {vehicles.length === 0 ? (
              <tr><td colSpan="6" style={{ padding: '20px', textAlign: 'center', color: theme.textSoft }}>No vehicles added in fleet yet.</td></tr>
            ) : (
              vehicles.map((v, index) => (
                <tr key={`fleet-veh-${index}`} style={{ borderBottom: `1px solid ${theme.border}`, color: theme.textSecondary }}>
                  <td style={{ padding: '12px', fontWeight: '600' }}>{v.name}</td>
                  <td style={{ padding: '12px' }}>{v.type || 'Car'}</td>
                  <td style={{ padding: '12px' }}>{v.numberPlate || v.car_number || 'N/A'}</td>
                  <td style={{ padding: '12px' }}>{v.pricePerDay ? `₹${v.pricePerDay}` : (v.price_per_day ? `₹${v.price_per_day}` : (v.price || 'N/A'))}</td>
                  <td style={{ padding: '12px' }}>
                    {(() => {
                      const isAvail = String(v.status || 'Available').toLowerCase() === 'available';
                      return (
                    <span style={{ background: isAvail ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)', color: isAvail ? '#22c55e' : '#ef4444', padding: '4px 10px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 'bold' }}>
                      {v.status || 'Available'}
                    </span>
                      );
                    })()}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                      <button onClick={() => setViewingVehicle(v)} style={{ padding: '5px 8px', background: '#3b82f6', color: theme.textPrimary, border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 'bold' }}>View</button>
                      <button onClick={() => setEditingVehicle(v)} style={{ padding: '5px 8px', background: '#eab308', color: theme.inputText, border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 'bold' }}>Edit</button>
                      <button onClick={() => handleDeleteVehicle(v, index)} style={{ padding: '5px 8px', background: '#ef4444', color: theme.onAccent, border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 'bold' }}>Delete</button>
                    </div>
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
