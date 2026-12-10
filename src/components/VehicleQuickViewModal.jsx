import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function VehicleQuickViewModal({ vehicle, type = 'car', onClose }) {
  const navigate = useNavigate();
  const [isSaved, setIsSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Check if vehicle is already in wishlist
    try {
      const savedList = JSON.parse(localStorage.getItem('rentEasyWishlist') || '[]');
      const exists = savedList.some((item) => String(item.id) === String(vehicle?.id) && item.type === type);
      setIsSaved(exists);
    } catch (_) {}

    // Lock body scroll
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Escape key listener
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [vehicle, type, onClose]);

  if (!vehicle) return null;

  const toggleWishlist = (e) => {
    e.stopPropagation();
    try {
      const savedList = JSON.parse(localStorage.getItem('rentEasyWishlist') || '[]');
      let updated;
      if (isSaved) {
        updated = savedList.filter((item) => !(String(item.id) === String(vehicle.id) && item.type === type));
        setIsSaved(false);
      } else {
        updated = [...savedList, { id: vehicle.id, name: vehicle.name, type, price: vehicle.price, image: vehicle.image }];
        setIsSaved(true);
      }
      localStorage.setItem('rentEasyWishlist', JSON.stringify(updated));
    } catch (_) {}
  };

  const handleShare = (e) => {
    e.stopPropagation();
    const url = window.location.origin + `/booking/${type}/${vehicle.id}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }).catch(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    } else {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleRentNow = (e) => {
    e.stopPropagation();
    onClose();
    navigate(`/booking/${type}/${vehicle.id}`);
  };

  const specs = vehicle.specs || {};
  const isCar = type === 'car';

  // Category badge
  const categoryBadge = isCar
    ? specs.fuelType === 'Electric'
      ? '⚡ 100% Electric EV'
      : specs.fuelType === 'Hybrid'
      ? '🌱 Eco Hybrid'
      : (specs.seats || '').includes('7')
      ? '👨‍👩‍👧‍👦 7-Seater Family SUV'
      : (vehicle.name || '').includes('Thar') || (vehicle.name || '').includes('Defender')
      ? '⛰️ 4x4 Off-Road'
      : (vehicle.name || '').includes('BMW') || (vehicle.name || '').includes('Mercedes') || (vehicle.name || '').includes('Audi')
      ? '💎 Luxury Sedan'
      : '🚗 Premium Rental'
    : specs.fuelType === 'Electric' || specs.battery
    ? '⚡ 100% Electric EV Scooter'
    : (vehicle.name || '').includes('Royal Enfield') || (vehicle.name || '').includes('Harley') || (vehicle.name || '').includes('Jawa') || (vehicle.name || '').includes('Classic')
    ? '🏍️ Royal Cruiser'
    : (vehicle.name || '').includes('R15') || (vehicle.name || '').includes('KTM') || (vehicle.name || '').includes('Ninja') || (vehicle.name || '').includes('Hayabusa') || (vehicle.name || '').includes('RR 310')
    ? '🏁 Supersport Racing'
    : (vehicle.name || '').includes('Activa') || (vehicle.name || '').includes('Access') || (vehicle.name || '').includes('Jupiter')
    ? '🛵 City Commuter Scooter'
    : (vehicle.name || '').includes('Himalayan') || (vehicle.name || '').includes('GS')
    ? '⛰️ Adventure Tourer'
    : '🏍️ Premium Two-Wheeler';

  // Dynamic feature pills
  const features = isCar
    ? [
        '❄️ Dual Climate AC',
        '🛡️ ABS & Dual Airbags',
        '🗺️ GPS Navigation',
        '🎵 Bluetooth & Apple CarPlay',
        '⚡ Zero Deposit Option',
        '🔄 Free Cancellation',
      ]
    : [
        '🪖 Free Helmet Included',
        '🛡️ Comprehensive Insurance',
        '⚡ Zero Deposit Option',
        '🛠️ 24/7 Roadside Assistance',
        '🔄 Instant Free Cancellation',
      ];

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        background: 'rgba(5, 7, 15, 0.85)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        animation: 'hotstarFadeIn 0.2s ease-out forwards',
      }}
    >
      <style>{`
        @keyframes hotstarFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes hotstarPopUp {
          from { opacity: 0; transform: scale(0.94) translateY(14px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .hotstar-modal-content {
          animation: hotstarPopUp 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .hotstar-btn {
          cursor: pointer;
          transition: all 0.18s ease;
        }
        .hotstar-btn:hover {
          transform: translateY(-2px);
          filter: brightness(1.1);
        }
        .hotstar-btn:active {
          transform: translateY(0);
        }
      `}</style>

      {/* POPUP CARD (JioHotstar / Streaming Expanded Card Style) */}
      <div
        className="hotstar-modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '560px',
          maxHeight: '92vh',
          background: '#0f1017',
          color: '#f8fafc',
          borderRadius: '16px',
          overflowY: 'auto',
          boxShadow: '0 25px 70px rgba(0, 0, 0, 0.95), 0 0 0 1px rgba(255, 255, 255, 0.12)',
          position: 'relative',
        }}
      >
        {/* CLOSE BUTTON */}
        <button
          onClick={onClose}
          aria-label="Close modal"
          style={{
            position: 'absolute',
            top: '14px',
            right: '14px',
            zIndex: 10,
            width: '38px',
            height: '38px',
            borderRadius: '50%',
            background: 'rgba(239, 68, 68, 0.85)',
            border: '1px solid rgba(255, 255, 255, 0.3)',
            color: '#fff',
            fontSize: '18px',
            fontWeight: 'bold',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
            transition: 'all 0.2s ease',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.1)')}
          onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
        >
          ✕
        </button>

        {/* HERO IMAGE BANNER WITH GRADIENT OVERLAY */}
        <div style={{ position: 'relative', width: '100%', height: '240px', background: '#000', overflow: 'hidden' }}>
          <img
            src={vehicle.image}
            alt={vehicle.name}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: 'brightness(0.95)',
            }}
            onError={(e) => {
              e.currentTarget.src = isCar
                ? '/cars/maruti-dzire.jpg'
                : '/bikes/yamaha-mt15.jpg';
            }}
          />

          {/* Cinematic Bottom Gradient Overlay */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(180deg, rgba(15,16,23,0.05) 0%, rgba(15,16,23,0.5) 60%, #0f1017 100%)',
            }}
          />

          {/* Category Tag Top Left */}
          <div
            style={{
              position: 'absolute',
              top: '14px',
              left: '14px',
              background: 'rgba(0, 0, 0, 0.75)',
              border: '1px solid rgba(255, 255, 255, 0.25)',
              color: '#38bdf8',
              fontSize: '12px',
              fontWeight: '700',
              padding: '4px 10px',
              borderRadius: '20px',
              backdropFilter: 'blur(6px)',
            }}
          >
            {categoryBadge}
          </div>

          {/* Vehicle Name Banner */}
          <div style={{ position: 'absolute', bottom: '12px', left: '20px', right: '20px' }}>
            <h2
              style={{
                margin: 0,
                fontSize: '1.75rem',
                fontWeight: '900',
                color: '#fff',
                textShadow: '0 2px 10px rgba(0,0,0,0.9)',
                letterSpacing: '-0.5px',
              }}
            >
              {vehicle.name}
            </h2>
            <div style={{ fontSize: '13px', color: '#cbd5e1', marginTop: '3px', fontWeight: '500' }}>
              {specs.model || (isCar ? 'Standard Edition 2024' : 'Pro Series 2024')}
            </div>
          </div>
        </div>

        {/* BODY CONTENT */}
        <div style={{ padding: '1.25rem 1.5rem 1.5rem' }}>
          {/* HIGH DEMAND / BOOKED DATES NOTICE IF VEHICLE HAS ACTIVE BOOKINGS */}
          {(vehicle.isBooked || vehicle.bookingState?.isBookedToday || vehicle.bookingState?.hasUpcomingBooking) && (
            <div
              style={{
                background: vehicle.bookingState?.isBookedToday
                  ? 'rgba(239, 68, 68, 0.15)'
                  : 'rgba(245, 158, 11, 0.12)',
                border: vehicle.bookingState?.isBookedToday
                  ? '1px solid rgba(239, 68, 68, 0.4)'
                  : '1px solid rgba(245, 158, 11, 0.35)',
                color: vehicle.bookingState?.isBookedToday ? '#fecaca' : '#fef08a',
                padding: '8px 12px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: '600',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '12px',
              }}
            >
              <span>{vehicle.bookingState?.isBookedToday ? '🔴' : '📅'}</span>
              <span>
                {vehicle.bookingState?.bookedSummary
                  ? `Reserved for ${vehicle.bookingState.bookedSummary}. Select other available dates to book!`
                  : 'High Demand Vehicle: Active on a trip. Advance booking is open for free dates!'}
              </span>
            </div>
          )}

          {/* ACTION BUTTONS (Hotstar style: Rent Now + Wishlist + Share) */}
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '1.2rem', flexWrap: 'wrap' }}>
            {/* Primary Action Button: ALWAYS ACTIVE AND CLICKABLE */}
            <button
              onClick={handleRentNow}
              className="hotstar-btn"
              style={{
                flex: '1 1 200px',
                padding: '0.85rem 1.3rem',
                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                color: '#fff',
                border: 'none',
                borderRadius: '10px',
                fontWeight: '800',
                fontSize: '15px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                cursor: 'pointer',
                boxShadow: '0 4px 15px rgba(37, 99, 235, 0.45)',
              }}
            >
              <span>▶</span>
              <span>Rent Now — {vehicle.price}</span>
            </button>

            {/* Wishlist Button */}
            <button
              onClick={toggleWishlist}
              className="hotstar-btn"
              title={isSaved ? 'Saved in Wishlist' : 'Add to Wishlist'}
              style={{
                padding: '0.85rem 1rem',
                borderRadius: '10px',
                background: isSaved ? '#065f46' : 'rgba(255, 255, 255, 0.1)',
                border: `1px solid ${isSaved ? '#10b981' : 'rgba(255, 255, 255, 0.2)'}`,
                color: isSaved ? '#34d399' : '#fff',
                fontSize: '13px',
                fontWeight: '700',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <span>{isSaved ? '❤️' : '🤍'}</span>
              <span>{isSaved ? 'Saved' : 'Wishlist'}</span>
            </button>

            {/* Share Link Button */}
            <button
              onClick={handleShare}
              className="hotstar-btn"
              title="Copy direct booking link"
              style={{
                padding: '0.85rem 1rem',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.1)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                color: '#fff',
                fontSize: '13px',
                fontWeight: '700',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <span>{copied ? '✓' : '🔗'}</span>
              <span>{copied ? 'Copied' : 'Share'}</span>
            </button>
          </div>

          {copied && (
            <div style={{ color: '#34d399', fontSize: '12px', textAlign: 'center', marginBottom: '10px', fontWeight: '600' }}>
              ✓ Direct booking link copied to clipboard!
            </div>
          )}

          {/* META BADGES ROW (Year • Rating • Fuel • Transmission • Capacity) */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '10px',
              alignItems: 'center',
              padding: '10px 14px',
              background: 'rgba(255, 255, 255, 0.04)',
              borderRadius: '10px',
              border: '1px solid rgba(255, 255, 255, 0.07)',
              fontSize: '13px',
              marginBottom: '1.2rem',
            }}
          >
            <span style={{ fontWeight: '700', color: '#f59e0b' }}>★ {specs.rating || '4.6'} Rating</span>
            <span style={{ color: '#475569' }}>•</span>
            {specs.engine && (
              <>
                <span style={{ color: '#38bdf8', fontWeight: '600' }}>🔧 {specs.engine}</span>
                <span style={{ color: '#475569' }}>•</span>
              </>
            )}
            {specs.fuelType && (
              <>
                <span style={{ color: '#38bdf8', fontWeight: '600' }}>⛽ {specs.fuelType}</span>
                <span style={{ color: '#475569' }}>•</span>
              </>
            )}
            {specs.transmission && (
              <>
                <span style={{ color: '#a78bfa', fontWeight: '600' }}>⚙️ {specs.transmission}</span>
                <span style={{ color: '#475569' }}>•</span>
              </>
            )}
            {specs.seats && (
              <>
                <span style={{ color: '#f43f5e', fontWeight: '600' }}>👥 {specs.seats}</span>
                <span style={{ color: '#475569' }}>•</span>
              </>
            )}
            {specs.mileage && (
              <span style={{ color: '#34d399', fontWeight: '600' }}>⚡ {specs.mileage}</span>
            )}
          </div>

          {/* OVERVIEW / HIGHLIGHTS */}
          <div style={{ marginBottom: '1.2rem' }}>
            <h4 style={{ margin: '0 0 6px', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.8px', color: '#94a3b8' }}>
              Vehicle Highlights
            </h4>
            <p style={{ margin: 0, fontSize: '13.5px', lineHeight: '1.55', color: '#cbd5e1' }}>
              {isCar
                ? `Well-maintained ${vehicle.name} offering smooth driving dynamics, premium cabin comfort, excellent fuel efficiency, and state-of-the-art safety. Ideal for city commutes and long highway road trips.`
                : `High performance ${vehicle.name} designed for thrilling rides, agile handling, and effortless travel. Completely serviced with fresh tires and safety inspection.`}
            </p>
          </div>

          {/* KEY FEATURES PILLS */}
          <div style={{ marginBottom: '1.2rem' }}>
            <h4 style={{ margin: '0 0 8px', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.8px', color: '#94a3b8' }}>
              Included Features
            </h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {features.map((feat, i) => (
                <span
                  key={i}
                  style={{
                    background: 'rgba(255, 255, 255, 0.06)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    padding: '5px 10px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: '#e2e8f0',
                  }}
                >
                  {feat}
                </span>
              ))}
            </div>
          </div>

          {/* TRANSPARENT PRICING & TRUST BADGE */}
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, rgba(37,99,235,0.1) 0%, rgba(16,185,129,0.08) 100%)',
              border: '1px solid rgba(37,99,235,0.25)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <div>
              <div style={{ fontSize: '12px', color: '#94a3b8' }}>Starting From</div>
              <div style={{ fontSize: '1.25rem', fontWeight: '800', color: '#10b981' }}>{vehicle.price}</div>
            </div>
            <div style={{ textAlign: 'right', fontSize: '12px', color: '#cbd5e1' }}>
              <div>🛡️ <strong>Zero Hidden Fees</strong></div>
              <div style={{ color: '#94a3b8' }}>Tax & basic insurance included</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
