import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import VehicleQuickViewModal from '../components/VehicleQuickViewModal';
import { fetchBookedStatusMap, getVehicleBookingState } from '../utils/vehicleAvailability';

// ⭐ STAR DISPLAY (read-only)
function StarDisplay({ rating, count }) {
  const filled = Math.round(rating);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
      {[1, 2, 3, 4, 5].map((s) => (
        <span key={s} style={{ color: s <= filled ? '#f59e0b' : '#d1d5db', fontSize: '13px' }}>
          ★
        </span>
      ))}
      <span style={{ fontSize: '11px', color: '#6b7280', marginLeft: '2px' }}>
        {rating > 0 ? `${rating.toFixed(1)}` : 'No ratings'}
        {count > 0 ? ` (${count})` : ''}
      </span>
    </span>
  );
}

// 🏍️ 24 AUTHENTIC, ACCURATE INDIAN MOTORBIKES & SCOOTERS (100% Verified, Working Images & Real Specs)
export const bikesList = [
  {
    id: 1,
    name: 'Royal Enfield Classic 350',
    category: 'Cruiser',
    price: 'Rs 1,200/day',
    image: 'https://images.unsplash.com/photo-1609630875171-b1321377ee65?w=800',
    specs: {
      model: 'Classic 350 Dark Stealth',
      rating: '4.8',
      engine: '349 cc J-Series',
      fuelType: 'Petrol',
      transmission: '5-Speed Manual',
      mileage: '36 km/l',
    },
  },
  {
    id: 2,
    name: 'Royal Enfield Hunter 350',
    category: 'Cruiser',
    price: 'Rs 1,000/day',
    image: 'https://images.unsplash.com/photo-1558980394-4c7c9299fe96?w=800',
    specs: {
      model: 'Hunter 350 Rebel Blue',
      rating: '4.6',
      engine: '349 cc J-Series',
      fuelType: 'Petrol',
      transmission: '5-Speed Manual',
      mileage: '36 km/l',
    },
  },
  {
    id: 3,
    name: 'Royal Enfield Himalayan 450',
    category: 'Adventure',
    price: 'Rs 1,600/day',
    image: 'https://images.unsplash.com/photo-1599819811279-d5ad9cccf838?w=800',
    specs: {
      model: 'Himalayan 450 Sherpa',
      rating: '4.9',
      engine: '452 cc Liquid-Cooled',
      fuelType: 'Petrol',
      transmission: '6-Speed Manual',
      mileage: '30 km/l',
    },
  },
  {
    id: 4,
    name: 'Royal Enfield Meteor 350',
    category: 'Cruiser',
    price: 'Rs 1,300/day',
    image: 'https://images.unsplash.com/photo-1558980664-769d59546b3d?w=800',
    specs: {
      model: 'Meteor 350 Supernova Custom',
      rating: '4.7',
      engine: '349 cc J-Series',
      fuelType: 'Petrol',
      transmission: '5-Speed Manual',
      mileage: '35 km/l',
    },
  },
  {
    id: 5,
    name: 'Yamaha YZF R15 V4',
    category: 'Sports',
    price: 'Rs 1,400/day',
    image: 'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?w=800',
    specs: {
      model: 'R15 V4 Racing Blue (ABS)',
      rating: '4.8',
      engine: '155 cc VVA Liquid-Cooled',
      fuelType: 'Petrol',
      transmission: '6-Speed with Quickshifter',
      mileage: '45 km/l',
    },
  },
  {
    id: 6,
    name: 'Yamaha MT-15 V2',
    category: 'Sports',
    price: 'Rs 1,250/day',
    image: '/bikes/yamaha-mt15.jpg',
    specs: {
      model: 'MT-15 V2 Deluxe Metallic',
      rating: '4.7',
      engine: '155 cc VVA Liquid-Cooled',
      fuelType: 'Petrol',
      transmission: '6-Speed Manual',
      mileage: '48 km/l',
    },
  },
  {
    id: 7,
    name: 'KTM 390 Duke',
    category: 'Sports',
    price: 'Rs 1,800/day',
    image: 'https://images.unsplash.com/photo-1615172282427-9a57ef2d142e?w=800',
    specs: {
      model: '390 Duke Gen 3 Electronic Orange',
      rating: '4.9',
      engine: '399 cc Liquid-Cooled',
      fuelType: 'Petrol',
      transmission: '6-Speed with Quickshifter+',
      mileage: '28 km/l',
    },
  },
  {
    id: 8,
    name: 'KTM RC 200',
    category: 'Sports',
    price: 'Rs 1,500/day',
    image: 'https://images.unsplash.com/photo-1558981359-219d6364c9c8?w=800',
    specs: {
      model: 'RC 200 GP Edition',
      rating: '4.6',
      engine: '199.5 cc Liquid-Cooled',
      fuelType: 'Petrol',
      transmission: '6-Speed Manual',
      mileage: '35 km/l',
    },
  },
  {
    id: 9,
    name: 'Bajaj Pulsar NS200',
    category: 'Sports',
    price: 'Rs 950/day',
    image: 'https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?w=800',
    specs: {
      model: 'Pulsar NS200 USD Forks Dual ABS',
      rating: '4.5',
      engine: '199.5 cc Triple Spark',
      fuelType: 'Petrol',
      transmission: '6-Speed Manual',
      mileage: '38 km/l',
    },
  },
  {
    id: 10,
    name: 'TVS Apache RTR 160 4V',
    category: 'Sports',
    price: 'Rs 850/day',
    image: '/bikes/apache-rtr160.jpg',
    specs: {
      model: 'Apache RTR 160 4V Special Edition',
      rating: '4.5',
      engine: '159.7 cc Oil-Cooled',
      fuelType: 'Petrol',
      transmission: '5-Speed Manual',
      mileage: '45 km/l',
    },
  },
  {
    id: 11,
    name: 'TVS Apache RR 310',
    category: 'Sports',
    price: 'Rs 1,700/day',
    image: '/bikes/apache-rr310.jpg',
    specs: {
      model: 'Apache RR 310 BTO Racing Red',
      rating: '4.8',
      engine: '312.2 cc Liquid-Cooled',
      fuelType: 'Petrol',
      transmission: '6-Speed with Slipper Clutch',
      mileage: '32 km/l',
    },
  },
  {
    id: 12,
    name: "Honda CB350 H'ness",
    category: 'Cruiser',
    price: 'Rs 1,350/day',
    image: 'https://images.unsplash.com/photo-1515777315835-281b94c9589f?w=800',
    specs: {
      model: 'Hness CB350 DLX Pro Chrome',
      rating: '4.7',
      engine: '348.3 cc Air-Cooled',
      fuelType: 'Petrol',
      transmission: '5-Speed Manual',
      mileage: '38 km/l',
    },
  },
  {
    id: 13,
    name: 'Triumph Speed 400',
    category: 'Sports',
    price: 'Rs 1,750/day',
    image: '/bikes/triumph-speed400.jpg',
    specs: {
      model: 'Speed 400 Carnival Red',
      rating: '4.9',
      engine: '398.15 cc Liquid-Cooled',
      fuelType: 'Petrol',
      transmission: '6-Speed Manual',
      mileage: '30 km/l',
    },
  },
  {
    id: 14,
    name: 'Harley-Davidson X440',
    category: 'Cruiser',
    price: 'Rs 1,900/day',
    image: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=800',
    specs: {
      model: 'Harley-Davidson X440 S Top Spec',
      rating: '4.8',
      engine: '440 cc Oil-Cooled Single',
      fuelType: 'Petrol',
      transmission: '6-Speed Manual',
      mileage: '32 km/l',
    },
  },
  {
    id: 15,
    name: 'Jawa 42 Bobber',
    category: 'Cruiser',
    price: 'Rs 1,400/day',
    image: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=800',
    specs: {
      model: '42 Bobber Black Mirror Edition',
      rating: '4.6',
      engine: '334 cc Liquid-Cooled',
      fuelType: 'Petrol',
      transmission: '6-Speed Manual',
      mileage: '30 km/l',
    },
  },
  {
    id: 16,
    name: 'Honda Activa 6G',
    category: 'Scooter',
    price: 'Rs 500/day',
    image: '/bikes/honda-activa.jpg',
    specs: {
      model: 'Activa 6G H-Smart Deluxe',
      rating: '4.7',
      engine: '109.51 cc PGM-FI',
      fuelType: 'Petrol',
      transmission: 'Automatic (CVT)',
      mileage: '50 km/l',
    },
  },
  {
    id: 17,
    name: 'Suzuki Access 125',
    category: 'Scooter',
    price: 'Rs 550/day',
    image: '/bikes/suzuki-access.jpg',
    specs: {
      model: 'Access 125 Ride Connect Bluetooth',
      rating: '4.6',
      engine: '124 cc SEP Engine',
      fuelType: 'Petrol',
      transmission: 'Automatic (CVT)',
      mileage: '48 km/l',
    },
  },
  {
    id: 18,
    name: 'TVS Jupiter 125',
    category: 'Scooter',
    price: 'Rs 520/day',
    image: '/bikes/tvs-jupiter.jpg',
    specs: {
      model: 'Jupiter 125 Disc SmartXonnect',
      rating: '4.5',
      engine: '124.8 cc ET-Fi',
      fuelType: 'Petrol',
      transmission: 'Automatic (CVT)',
      mileage: '52 km/l',
    },
  },
  {
    id: 19,
    name: 'Hero Splendor Plus',
    category: 'Commuter',
    price: 'Rs 450/day',
    image: '/bikes/hero-splendor.jpg',
    specs: {
      model: 'Splendor+ XTEC 2.0 Digital',
      rating: '4.6',
      engine: '97.2 cc i3S Technology',
      fuelType: 'Petrol',
      transmission: '4-Speed Manual',
      mileage: '65 km/l',
    },
  },
  {
    id: 20,
    name: 'Ather 450X',
    category: 'Electric',
    price: 'Rs 750/day',
    image: '/bikes/ather-450x.jpg',
    specs: {
      model: '450X Gen 3.7 Pro Pack (3.7 kWh)',
      rating: '4.8',
      engine: '6.4 kW PMSM Electric Motor',
      fuelType: 'Electric',
      transmission: 'Automatic',
      mileage: '110 km Range',
    },
  },
  {
    id: 21,
    name: 'Ola S1 Pro',
    category: 'Electric',
    price: 'Rs 700/day',
    image: '/bikes/ola-s1pro.jpg',
    specs: {
      model: 'S1 Pro Gen 2 (4 kWh Battery)',
      rating: '4.5',
      engine: '11 kW Peak Electric Motor',
      fuelType: 'Electric',
      transmission: 'Automatic',
      mileage: '140 km Range',
    },
  },
  {
    id: 22,
    name: 'Kawasaki Ninja 300',
    category: 'Sports',
    price: 'Rs 2,800/day',
    image: 'https://images.unsplash.com/photo-1558980664-10e7170b5df9?w=800',
    specs: {
      model: 'Ninja 300 ABS Twin Cylinder',
      rating: '4.9',
      engine: '296 cc Parallel-Twin DOHC',
      fuelType: 'Petrol',
      transmission: '6-Speed Assist & Slipper',
      mileage: '25 km/l',
    },
  },
  {
    id: 23,
    name: 'BMW G 310 GS',
    category: 'Adventure',
    price: 'Rs 2,400/day',
    image: 'https://images.unsplash.com/photo-1558980664-3a031cf67ea8?w=800',
    specs: {
      model: 'BMW G 310 GS Adventure Tourer',
      rating: '4.8',
      engine: '313 cc Water-Cooled 4-Valve',
      fuelType: 'Petrol',
      transmission: '6-Speed Manual',
      mileage: '30 km/l',
    },
  },
  {
    id: 24,
    name: 'Suzuki Hayabusa 1300',
    category: 'Superbike',
    price: 'Rs 8,500/day',
    image: '/bikes/suzuki-hayabusa.jpg',
    specs: {
      model: 'Hayabusa GSX1300R 25th Anniversary',
      rating: '5.0',
      engine: '1340 cc Inline-4 DOHC',
      fuelType: 'Petrol',
      transmission: '6-Speed Bi-directional Quickshifter',
      mileage: '15 km/l',
    },
  },
];

/* PEDAL CYCLE FILTER: Reject obsolete scrap bicycle data */
const PEDAL_BICYCLE_NAMES = new Set([
  'mountain bike', 'road bike', 'hybrid bike', 'electric bike', 'folding bike',
  'cruiser bike', 'bmx bike', 'touring bike', 'city bike', 'adventure bike',
  'gravel bike', 'fat bike', 'dirt bike', 'fixed gear bike', 'tandem bike',
  'recumbent bike', 'cargo bike', 'commuter bike', 'sport bike', 'single speed bike',
  'trail mountain bike', 'aero road bike', 'urban hybrid', 'step-through e-bike',
  'mini folding bike', 'classic beach cruiser', 'pro bmx street', 'long distance tourer',
  'double cruiser tandem', 'comfort recumbent', 'heavy duty cargo', 'triple tandem bike'
]);

export const isObsoletePedalBicycle = (item) => {
  if (!item) return false;
  const name = String(item.name || '').trim().toLowerCase();
  const specs = item.specs || {};
  if (PEDAL_BICYCLE_NAMES.has(name)) return true;
  if (specs.frame && (specs.gears || specs.weight) && !specs.engine && !specs.fuelType) return true;
  if (String(item.image || '').includes('media-amazon.com')) return true;
  return false;
};

/* NORMALIZE BIKE */
export const normalizeBike = (bike, index = 0) => {
  const safeBike = bike || {};
  const safeSpecs = safeBike.specs || {};

  return {
    ...safeBike,
    id: String(safeBike.id || `bike-${index}-${Date.now()}`),
    name: safeBike.name || safeBike.model || 'Unnamed Bike',
    category: safeBike.category || 'Motorcycle',
    price:
      safeBike.price ||
      (safeBike.pricePerDay ? `Rs ${safeBike.pricePerDay}/day` : 'Price not available'),
    image:
      safeBike.image ||
      '/bikes/yamaha-mt15.jpg',
    specs: {
      model: safeSpecs.model || safeBike.model || safeBike.name || 'N/A',
      rating: safeSpecs.rating || safeBike.rating || '4.6',
      engine: safeSpecs.engine || safeBike.engine || '350 cc',
      fuelType: safeSpecs.fuelType || safeBike.fuelType || 'Petrol',
      transmission: safeSpecs.transmission || safeBike.transmission || 'Manual',
      mileage: safeSpecs.mileage || safeBike.mileage || '35 km/l',
    },
    isBooked: Boolean(safeBike.isBooked && safeBike.bookedUntil && Number(safeBike.bookedUntil) > Date.now()),
    bookedUntil: safeBike.bookedUntil || null,
  };
};

/* MERGE BIKES FROM LOCAL STORAGE & ADMIN FLEET */
const loadMergedBikes = () => {
  const baseBikes = bikesList.map((bike, index) =>
    normalizeBike(
      {
        ...bike,
        isBooked: false,
        bookedUntil: null,
      },
      index
    )
  );

  const baseBikeIdMap = new Map();
  baseBikes.forEach((b) => baseBikeIdMap.set(String(b.id), b));

  let savedBikes = [];
  try {
    const raw = localStorage.getItem('rentEasyBikesList');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        // Filter out obsolete pedal cycles
        savedBikes = parsed.filter((item) => item && !isObsoletePedalBicycle(item));
        // Sanitize corrupted localStorage if needed
        if (savedBikes.length !== parsed.length) {
          try {
            localStorage.setItem('rentEasyBikesList', JSON.stringify(savedBikes));
          } catch (_) {}
        }
      }
    }
  } catch (error) {
    console.error('Error loading bikes from localStorage:', error);
  }

  const currentTime = new Date().getTime();

  // Overlay saved properties (booking status, dynamic price) ONLY on authentic base bikes
  const mergedBaseBikes = baseBikes.map((base) => {
    const saved = savedBikes.find((s) => String(s.id) === String(base.id) && !isObsoletePedalBicycle(s));
    if (!saved) return base;

    const isBooked = Boolean(
      saved.isBooked &&
      saved.bookedUntil &&
      currentTime < saved.bookedUntil
    );

    return {
      ...base,
      price: base.price,
      isBooked,
      bookedUntil: isBooked ? saved.bookedUntil : null,
      bookingDetails: saved.bookingDetails || null,
      numberPlate: saved.numberPlate || base.numberPlate,
      status: isBooked ? 'Booked' : 'Available',
    };
  });

  // Custom bikes added by admin/user
  const customBikes = savedBikes
    .filter((s) => {
      if (!s) return false;
      if (baseBikeIdMap.has(String(s.id))) return false;
      if (isObsoletePedalBicycle(s)) return false;
      // Do not resurrect old numeric IDs (1..50) from old pedal cycle data
      const isOldBaseNumericId = !isNaN(Number(s.id)) && Number(s.id) >= 1 && Number(s.id) <= 50;
      if (isOldBaseNumericId) return false;
      return true;
    })
    .map((s, idx) => normalizeBike(s, `custom-${idx}`));

  // Admin Fleet bikes from fleetVehicles
  let fleetBikes = [];
  try {
    const rawFleet = localStorage.getItem('fleetVehicles');
    if (rawFleet) {
      const parsedFleet = JSON.parse(rawFleet);
      if (Array.isArray(parsedFleet)) {
        fleetBikes = parsedFleet
          .filter((v) => {
            if (!v || isObsoletePedalBicycle(v)) return false;
            const type = String(v?.type || '').trim().toLowerCase();
            return (
              type === 'bike' ||
              type === 'bikes' ||
              type === 'motorcycle' ||
              type === 'scooter'
            );
          })
          .map((b, idx) =>
            normalizeBike(
              {
                ...b,
                id: String(b.id || `fleet-${idx}`),
              },
              idx
            )
          );
      }
    }
  } catch (e) {
    console.error('Error loading fleet bikes:', e);
  }

  const fleetIds = new Set(fleetBikes.map((b) => String(b.id)));
  const remainingCustom = customBikes.filter((b) => !fleetIds.has(String(b.id)));
  const remainingBase = mergedBaseBikes.filter((b) => !fleetIds.has(String(b.id)));

  return [...fleetBikes, ...remainingCustom, ...remainingBase];
};

/* BIKES COMPONENT */
export default function Bikes() {
  const [bikes, setBikes] = useState(loadMergedBikes);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [maxPrice, setMaxPrice] = useState(10000);
  const [quickViewBike, setQuickViewBike] = useState(null);
  const [bookedStatusMap, setBookedStatusMap] = useState({ byId: new Map(), byName: new Map() });

  // ⭐ VEHICLE REVIEWS STATE
  const [vehicleReviews, setVehicleReviews] = useState({});

  useEffect(() => {
    const loadReviews = () => {
      try {
        const saved = JSON.parse(localStorage.getItem('vehicleReviews') || '{}');
        setVehicleReviews(saved);
      } catch (_) {}
    };
    loadReviews();
    window.addEventListener('storage', loadReviews);
    return () => window.removeEventListener('storage', loadReviews);
  }, []);

  // Precomputed ratings map for O(1) instant rendering
  const ratingsMap = useMemo(() => {
    const map = {};
    Object.entries(vehicleReviews).forEach(([name, reviews]) => {
      if (Array.isArray(reviews) && reviews.length > 0) {
        map[name] = {
          avg: reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / reviews.length,
          count: reviews.length,
        };
      }
    });
    return map;
  }, [vehicleReviews]);

  /* SYNC FLEET, STORAGE & LIVE BACKEND AVAILABILITY CHANGES */
  useEffect(() => {
    const syncBookedStatus = async () => {
      const map = await fetchBookedStatusMap('bike');
      setBookedStatusMap(map);
    };
    syncBookedStatus();

    const handleStorageChange = (e) => {
      if (
        !e.key ||
        e.key === 'fleetVehicles' ||
        e.key === 'rentEasyBikesList' ||
        e.key === 'rentEasyBikesUpdated'
      ) {
        setBikes(loadMergedBikes());
      }
      syncBookedStatus();
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('rentEasyBikesUpdated', handleStorageChange);
    window.addEventListener('bookingsUpdated', syncBookedStatus);
    window.addEventListener('paymentUpdated', syncBookedStatus);
    window.addEventListener('userBookingsUpdated', syncBookedStatus);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('rentEasyBikesUpdated', handleStorageChange);
      window.removeEventListener('bookingsUpdated', syncBookedStatus);
      window.removeEventListener('paymentUpdated', syncBookedStatus);
      window.removeEventListener('userBookingsUpdated', syncBookedStatus);
    };
  }, []);

  /* SAVE BIKES TO LOCAL STORAGE */
  useEffect(() => {
    try {
      localStorage.setItem('rentEasyBikesList', JSON.stringify(bikes));
    } catch (_) {}
  }, [bikes]);

  const categories = ['All', 'Cruiser', 'Sports', 'Scooter', 'Electric', 'Adventure'];

  /* FILTERS (MEMOIZED FOR SPEED) */
  const filteredBikes = useMemo(() => {
    const searchLower = searchTerm.trim().toLowerCase();

    return bikes.filter((bike) => {
      const bikeName = String(bike?.name || '').toLowerCase();
      const bikeModel = String(bike?.specs?.model || '').toLowerCase();
      const matchesSearch =
        !searchLower ||
        bikeName.includes(searchLower) ||
        bikeModel.includes(searchLower);

      const bikePriceRaw = String(bike?.price || '').replace(/[^0-9]/g, '');
      const bikePrice = bikePriceRaw ? parseInt(bikePriceRaw, 10) : 0;
      const matchesPrice = !maxPrice || bikePrice <= maxPrice;

      const matchesCategory =
        selectedCategory === 'All' ||
        String(bike?.category || '').toLowerCase() === selectedCategory.toLowerCase() ||
        (selectedCategory === 'Electric' && String(bike?.specs?.fuelType || '').toLowerCase() === 'electric');

      return matchesSearch && matchesPrice && matchesCategory;
    });
  }, [bikes, searchTerm, maxPrice, selectedCategory]);

  return (
    <div
      className="catalog-page"
      style={{
        padding: '2rem',
        minHeight: '100vh',
        background: '#f8f9fa',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '2.2rem', fontWeight: '800', color: '#1e293b', marginBottom: '8px' }}>
          🏍️ Available Bikes & Scooters for Rent
        </h2>
        <p style={{ color: '#64748b', fontSize: '15px', margin: 0 }}>
          Ride top-rated Royal Enfield cruisers, Yamaha sports bikes, Activa scooters & EVs at unbeatable rates.
        </p>
      </div>

      {/* Category Filter Pills */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: '10px',
          marginBottom: '20px',
          flexWrap: 'wrap',
        }}
      >
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            style={{
              padding: '8px 18px',
              borderRadius: '20px',
              border: selectedCategory === cat ? 'none' : '1px solid #cbd5e1',
              background: selectedCategory === cat ? '#2563eb' : '#fff',
              color: selectedCategory === cat ? '#fff' : '#475569',
              fontWeight: '600',
              fontSize: '14px',
              cursor: 'pointer',
              boxShadow: selectedCategory === cat ? '0 4px 12px rgba(37, 99, 235, 0.25)' : 'none',
              transition: 'all 0.2s ease',
            }}
          >
            {cat === 'All' ? '🌟 All Fleet' : cat === 'Cruiser' ? '🏍️ Cruiser' : cat === 'Sports' ? '🏁 Sports' : cat === 'Scooter' ? '🛵 Scooter' : cat === 'Electric' ? '⚡ Electric EV' : '⛰️ Adventure'}
          </button>
        ))}
      </div>

      {/* Search and Price Controls */}
      <div
        style={{
          display: 'flex',
          gap: '15px',
          marginBottom: '30px',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <input
          type="text"
          placeholder="Search bikes by name (e.g. Royal Enfield, R15, Activa)..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            padding: '12px 16px',
            fontSize: '15px',
            flex: '1',
            maxWidth: '460px',
            minWidth: '260px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
            outline: 'none',
          }}
        />

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            background: '#fff',
            padding: '10px 18px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
          }}
        >
          <label style={{ fontWeight: '700', fontSize: '13.5px', color: '#334155' }}>
            Max Price: <span style={{ color: '#2563eb' }}>₹{maxPrice.toLocaleString()}</span>
          </label>
          <input
            type="range"
            min="400"
            max="10000"
            step="200"
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            style={{ cursor: 'pointer' }}
          />
        </div>
      </div>

      {/* Bikes Grid */}
      <div className="catalog-grid">
        {filteredBikes.map((bike, index) => {
          const bookingState = getVehicleBookingState(bike, bookedStatusMap);
          const isBookedNow = bookingState.isBookedToday;
          const isReserved = bookingState.hasUpcomingBooking;

          return (
          <div
            key={bike.id || index}
            className="catalog-card"
            onClick={() => setQuickViewBike({ ...bike, bookingState })}
            title="Click for Quick View"
            style={{
              border: isBookedNow ? '1.5px solid #fca5a5' : isReserved ? '1.5px solid #fcd34d' : '1px solid #e2e8f0',
              boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
            }}
          >
            <div>
              {/* IMAGE + CLEAN INSIDE-CORNER BADGES */}
              <div className="catalog-card-media">
                <div className="catalog-card-badges">
                  {(isBookedNow || isReserved) ? (
                    <span
                      className="catalog-badge"
                      style={{
                        background: isBookedNow ? 'rgba(220, 38, 38, 0.92)' : 'rgba(217, 119, 6, 0.92)',
                      }}
                    >
                      {isBookedNow ? '🔴 Booked Today' : '📅 Reserved'}
                    </span>
                  ) : (
                    <span />
                  )}

                  <span
                    className="catalog-badge"
                    style={{
                      background: 'rgba(15, 23, 42, 0.78)',
                      backdropFilter: 'blur(4px)',
                    }}
                  >
                    👁️ Preview
                  </span>
                </div>

                <img
                  src={bike.image}
                  alt={bike.name}
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    e.currentTarget.src = '/bikes/yamaha-mt15.jpg';
                  }}
                />
              </div>

              {/* NAME */}
              <h3
                style={{
                  fontSize: '1.18rem',
                  margin: '4px 0 4px 0',
                  fontWeight: 'bold',
                  color: '#1e293b',
                }}
              >
                {bike.name}
              </h3>

              {/* ⭐ STAR RATING DISPLAY */}
              <div style={{ margin: '0 0 6px', textAlign: 'center' }}>
                <StarDisplay
                  rating={ratingsMap[bike.name]?.avg || Number(bike.specs?.rating) || 4.6}
                  count={ratingsMap[bike.name]?.count || 0}
                />
              </div>

              {/* PRICE */}
              <p
                style={{
                  color: '#16a34a',
                  fontWeight: '800',
                  fontSize: '1.12rem',
                  margin: '6px 0 10px',
                }}
              >
                {bike.price}
              </p>

              {/* SPECS */}
              <div className="catalog-card-specs">
                <p>
                  <strong style={{ color: '#1e293b' }}>Model:</strong> {bike.specs?.model || 'N/A'}
                </p>

                {bike.specs?.engine && (
                  <p>
                    <strong style={{ color: '#1e293b' }}>Engine:</strong> {bike.specs.engine}
                  </p>
                )}

                {bike.specs?.fuelType && (
                  <p>
                    <strong style={{ color: '#1e293b' }}>Fuel:</strong> {bike.specs.fuelType}
                  </p>
                )}

                {bike.specs?.transmission && (
                  <p>
                    <strong style={{ color: '#1e293b' }}>Transmission:</strong> {bike.specs.transmission}
                  </p>
                )}

                {bike.specs?.mileage && (
                  <p>
                    <strong style={{ color: '#1e293b' }}>Mileage:</strong> {bike.specs.mileage}
                  </p>
                )}

                <p>
                  <strong style={{ color: '#1e293b' }}>Status:</strong>{' '}
                  <span
                    style={{
                      color: isBookedNow ? '#dc2626' : isReserved ? '#d97706' : '#16a34a',
                      fontWeight: '700',
                    }}
                  >
                    {isBookedNow
                      ? `Booked (${bookingState.bookedSummary || 'Today'})`
                      : isReserved
                      ? `Reserved (${bookingState.bookedSummary})`
                      : 'Available'}
                  </span>
                </p>
              </div>
            </div>

            {/* ALWAYS ACTIVE & CLICKABLE BOOKING BUTTON */}
            <Link
              to={`/booking/bike/${bike.id}`}
              className="catalog-card-cta"
              onClick={(e) => e.stopPropagation()}
              style={{
                background: isBookedNow ? '#475569' : isReserved ? '#d97706' : '#2563eb',
                boxShadow: '0 2px 6px rgba(37, 99, 235, 0.25)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = isBookedNow ? '#334155' : isReserved ? '#b45309' : '#1d4ed8';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = isBookedNow ? '#475569' : isReserved ? '#d97706' : '#2563eb';
              }}
            >
              {isBookedNow ? 'Book Other Dates' : isReserved ? 'Check Free Dates' : 'Rent Now'}
            </Link>
          </div>
          );
        })}
      </div>

      {/* NO RESULT */}
      {filteredBikes.length === 0 && (
        <div style={{ textAlign: 'center', marginTop: '50px' }}>
          <p style={{ fontSize: '1.2rem', color: '#64748b', marginBottom: '10px' }}>
            No bikes found matching "{searchTerm}".
          </p>
          <button
            onClick={() => {
              setSearchTerm('');
              setSelectedCategory('All');
              setMaxPrice(10000);
            }}
            style={{
              padding: '8px 16px',
              background: '#2563eb',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              fontWeight: '600',
              cursor: 'pointer',
            }}
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* 🎬 JIOHOTSTAR STYLE QUICK VIEW POPUP MODAL */}
      {quickViewBike && (
        <VehicleQuickViewModal
          vehicle={quickViewBike}
          type="bike"
          onClose={() => setQuickViewBike(null)}
        />
      )}
    </div>
  );
}