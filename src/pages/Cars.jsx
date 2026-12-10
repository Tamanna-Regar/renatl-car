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

// 🚗 22 VERIFIED, ACCURATE CARS (Every car has a 100% unique, working photo & genuine specs)
export const carsList = [
  {
    id: 1,
    name: 'Maruti Swift',
    price: 'Rs 2,500/day',
    image: 'https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?w=800',
    specs: {
      model: 'Swift VXI 2024',
      rating: '4.4',
      fuelType: 'Petrol',
      transmission: 'Manual',
      seats: '5 Seater',
      mileage: '22 km/l',
    },
  },
  {
    id: 2,
    name: 'Hyundai Creta',
    price: 'Rs 3,800/day',
    image: 'https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=800',
    specs: {
      model: 'Creta SX 2024',
      rating: '4.6',
      fuelType: 'Petrol',
      transmission: 'Automatic',
      seats: '5 Seater',
      mileage: '18 km/l',
    },
  },
  {
    id: 3,
    name: 'Tata Nexon',
    price: 'Rs 3,200/day',
    image: 'https://images.unsplash.com/photo-1619767886558-efdc259cde1a?w=800',
    specs: {
      model: 'Nexon XZ+',
      rating: '4.5',
      fuelType: 'Petrol',
      transmission: 'Manual',
      seats: '5 Seater',
      mileage: '17 km/l',
    },
  },
  {
    id: 4,
    name: 'Mahindra Thar',
    price: 'Rs 4,500/day',
    image: 'https://images.unsplash.com/photo-1609521263047-f8f205293f24?w=800',
    specs: {
      model: 'Thar LX 4x4',
      rating: '4.7',
      fuelType: 'Diesel',
      transmission: 'Manual',
      seats: '4 Seater',
      mileage: '15 km/l',
    },
  },
  {
    id: 5,
    name: 'Toyota Fortuner',
    price: 'Rs 6,500/day',
    image: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=800',
    specs: {
      model: 'Fortuner Legender',
      rating: '4.8',
      fuelType: 'Diesel',
      transmission: 'Automatic',
      seats: '7 Seater',
      mileage: '14 km/l',
    },
  },
  {
    id: 6,
    name: 'Kia Seltos',
    price: 'Rs 3,700/day',
    image: 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=800',
    specs: {
      model: 'Seltos HTX',
      rating: '4.5',
      fuelType: 'Petrol',
      transmission: 'Automatic',
      seats: '5 Seater',
      mileage: '17 km/l',
    },
  },
  {
    id: 7,
    name: 'Honda City',
    price: 'Rs 3,400/day',
    image: 'https://images.unsplash.com/photo-1553440569-bcc63803a83d?w=800',
    specs: {
      model: 'City ZX',
      rating: '4.6',
      fuelType: 'Petrol',
      transmission: 'Manual',
      seats: '5 Seater',
      mileage: '18 km/l',
    },
  },
  {
    id: 8,
    name: 'Toyota Innova Crysta',
    price: 'Rs 4,800/day',
    image: 'https://images.unsplash.com/photo-1563720223185-11003d516935?w=800',
    specs: {
      model: 'Innova Crysta GX',
      rating: '4.7',
      fuelType: 'Diesel',
      transmission: 'Manual',
      seats: '7 Seater',
      mileage: '15 km/l',
    },
  },
  {
    id: 9,
    name: 'Hyundai i20',
    price: 'Rs 2,600/day',
    image: 'https://images.unsplash.com/photo-1590362891991-f776e747a588?w=800',
    specs: {
      model: 'i20 Asta (O)',
      rating: '4.3',
      fuelType: 'Petrol',
      transmission: 'Manual',
      seats: '5 Seater',
      mileage: '20 km/l',
    },
  },
  {
    id: 10,
    name: 'Mahindra XUV700',
    price: 'Rs 5,200/day',
    image: 'https://images.unsplash.com/photo-1551830820-330a71b99659?w=800',
    specs: {
      model: 'XUV700 AX7 Luxury',
      rating: '4.8',
      fuelType: 'Diesel',
      transmission: 'Automatic',
      seats: '7 Seater',
      mileage: '16 km/l',
    },
  },
  {
    id: 18,
    name: 'Maruti Brezza',
    price: 'Rs 3,100/day',
    image: 'https://images.unsplash.com/photo-1502877338535-766e1452684a?w=800',
    specs: {
      model: 'Brezza ZXI+',
      rating: '4.4',
      fuelType: 'Petrol',
      transmission: 'Automatic',
      seats: '5 Seater',
      mileage: '19 km/l',
    },
  },
  {
    id: 23,
    name: 'Renault Duster',
    price: 'Rs 3,300/day',
    image: 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=800',
    specs: {
      model: 'Duster RXZ Turbo',
      rating: '4.3',
      fuelType: 'Petrol',
      transmission: 'Manual',
      seats: '5 Seater',
      mileage: '16 km/l',
    },
  },
  {
    id: 29,
    name: 'Kia Carens',
    price: 'Rs 3,900/day',
    image: '/cars/kia-carens.jpg',
    specs: {
      model: 'Carens Luxury Plus',
      rating: '4.5',
      fuelType: 'Diesel',
      transmission: 'Automatic',
      seats: '7 Seater',
      mileage: '17 km/l',
    },
  },
  {
    id: 33,
    name: 'Hyundai Alcazar',
    price: 'Rs 4,400/day',
    image: '/cars/hyundai-alcazar.jpg',
    specs: {
      model: 'Alcazar Signature',
      rating: '4.6',
      fuelType: 'Diesel',
      transmission: 'Automatic',
      seats: '7 Seater',
      mileage: '16 km/l',
    },
  },
  {
    id: 37,
    name: 'Maruti Dzire',
    price: 'Rs 2,400/day',
    image: '/cars/maruti-dzire.jpg',
    specs: {
      model: 'Dzire ZXI',
      rating: '4.4',
      fuelType: 'Petrol',
      transmission: 'Manual',
      seats: '5 Seater',
      mileage: '23 km/l',
    },
  },
  {
    id: 40,
    name: 'Maruti Ciaz',
    price: 'Rs 3,000/day',
    image: '/cars/maruti-ciaz.jpg',
    specs: {
      model: 'Ciaz Alpha',
      rating: '4.3',
      fuelType: 'Petrol',
      transmission: 'Automatic',
      seats: '5 Seater',
      mileage: '20 km/l',
    },
  },
  {
    id: 41,
    name: 'BMW 3 Series',
    price: 'Rs 8,500/day',
    image: 'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=800',
    specs: {
      model: '330i M Sport',
      rating: '4.9',
      fuelType: 'Petrol',
      transmission: 'Automatic',
      seats: '5 Seater',
      mileage: '13 km/l',
    },
  },
  {
    id: 42,
    name: 'Mercedes-Benz C-Class',
    price: 'Rs 9,000/day',
    image: 'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=800',
    specs: {
      model: 'C 200 Progressive',
      rating: '4.9',
      fuelType: 'Petrol',
      transmission: 'Automatic',
      seats: '5 Seater',
      mileage: '14 km/l',
    },
  },
  {
    id: 43,
    name: 'Audi A4',
    price: 'Rs 8,200/day',
    image: 'https://images.unsplash.com/photo-1603584173870-7f23fdae1b7a?w=800',
    specs: {
      model: 'A4 40 TFSI Technology',
      rating: '4.8',
      fuelType: 'Petrol',
      transmission: 'Automatic',
      seats: '5 Seater',
      mileage: '14 km/l',
    },
  },
  {
    id: 47,
    name: 'Hyundai Ioniq 5',
    price: 'Rs 7,500/day',
    image: 'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=800',
    specs: {
      model: 'Ioniq 5 RWD Electric',
      rating: '4.8',
      fuelType: 'Electric',
      transmission: 'Automatic',
      seats: '5 Seater',
      mileage: '480 km range',
    },
  },
  {
    id: 48,
    name: 'Toyota Camry',
    price: 'Rs 6,800/day',
    image: 'https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?w=800',
    specs: {
      model: 'Camry Hybrid 2.5L',
      rating: '4.7',
      fuelType: 'Hybrid',
      transmission: 'Automatic',
      seats: '5 Seater',
      mileage: '23 km/l',
    },
  },
  {
    id: 50,
    name: 'Land Rover Defender',
    price: 'Rs 12,000/day',
    image: 'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=800',
    specs: {
      model: 'Defender 110',
      rating: '4.9',
      fuelType: 'Diesel',
      transmission: 'Automatic',
      seats: '7 Seater',
      mileage: '11 km/l',
    },
  },
];

/* BIKE DETECTION & CAR FILTERING */
const BIKE_KEYWORDS = [
  'bike', 'cycle', 'bicycle', 'scooter', 'motorcycle', 'scooty', 'moped',
  'bullet', 'royal enfield', 'pulsar', 'splendor', 'activa', 'ktm', 'yamaha',
  'tvs', 'hero', 'suzuki gixxer', 'access', 'jupiter', 'dio', 'ninja',
  'hayabusa', 'harley', 'ducati', 'triumph', 'vespa', 'ather', 'ola s1', 'chetak',
  'roadmaster', 'mtb', 'ebike', 'e-bike', 'bmx', 'tourer', 'cruiser'
];

const KNOWN_BIKE_NAMES = new Set([
  'mountain bike', 'road bike', 'hybrid bike', 'electric bike', 'folding bike',
  'cruiser bike', 'bmx bike', 'touring bike', 'city bike', 'adventure bike',
  'gravel bike', 'fat bike', 'dirt bike', 'fixed gear bike', 'tandem bike',
  'recumbent bike', 'cargo bike', 'commuter bike', 'sport bike', 'single speed bike',
  'trail mountain bike', 'aero road bike', 'urban hybrid', 'step-through e-bike',
  'mini folding bike', 'classic beach cruiser', 'pro bmx street', 'long distance tourer',
  'city comfort bike', 'all-terrain adventure', 'carbon gravel bike', 'extreme fat bike',
  'junior dirt bike', 'track fixed gear', 'triple tandem bike', 'ergonomic recumbent',
  'heavy cargo e-bike', 'daily commuter pro', 'endurance sport bike', 'vintage single speed',
  'full suspension mtb', 'time trial bike', 'fitness hybrid bike', 'heavy duty e-bike',
  'compact folding bike', 'retro cruiser', 'freestyle bmx', 'expedition touring bike',
  'urban commuter plus', 'pro racing bicycle'
]);

export const isBikeVehicle = (vehicle) => {
  if (!vehicle) return false;

  // 1. Explicit vehicle type check
  const type = String(vehicle.type || '').trim().toLowerCase();
  if (['bike', 'bikes', 'bicycle', 'bicycles', 'scooter', 'scooters', 'motorcycle', 'motorcycles', 'two-wheeler'].includes(type)) {
    return true;
  }

  // 2. Bike/Bicycle-specific specs check
  const specs = vehicle.specs || {};
  if (specs.frame || (specs.gears && !specs.fuelType && !specs.transmission)) {
    return true;
  }

  // 3. Category check
  const category = String(vehicle.category || '').toLowerCase();
  if (category.includes('bike') || category.includes('scooter') || category.includes('motorcycle') || category.includes('cycle') || category.includes('two-wheeler')) {
    return true;
  }

  // 4. Exact bike name match
  const name = String(vehicle.name || '').trim().toLowerCase();
  const model = String(specs.model || vehicle.model || '').trim().toLowerCase();
  if (KNOWN_BIKE_NAMES.has(name) || KNOWN_BIKE_NAMES.has(model)) {
    return true;
  }

  // 5. Keyword search in name or model
  for (const kw of BIKE_KEYWORDS) {
    if (name.includes(kw) || model.includes(kw)) {
      return true;
    }
  }

  return false;
};

/* NORMALIZE CAR */
const normalizeCar = (car, index = 0) => {
  const safeCar = car || {};
  const safeSpecs = safeCar.specs || {};

  return {
    ...safeCar,
    id: String(safeCar.id || `car-${index}-${Date.now()}`),
    name: safeCar.name || safeCar.model || 'Unnamed Car',
    price:
      safeCar.price ||
      (safeCar.pricePerDay ? `Rs ${safeCar.pricePerDay}/day` : 'Price not available'),
    image:
      safeCar.image && !String(safeCar.image).includes('1549924231-f129b911e442')
        ? safeCar.image
        : '/cars/maruti-dzire.jpg',
    specs: {
      model: safeSpecs.model || safeCar.model || safeCar.name || 'N/A',
      rating: safeSpecs.rating || safeCar.rating || '4.5',
      fuelType: safeSpecs.fuelType || safeCar.fuelType || safeCar.fuel || 'Petrol',
      transmission: safeSpecs.transmission || safeCar.transmission || 'Manual',
      seats: safeSpecs.seats || safeCar.seats || (safeCar.seatingCapacity ? `${safeCar.seatingCapacity} Seater` : '5 Seater'),
      mileage: safeSpecs.mileage || safeCar.mileage || (safeCar.mileageKmpl ? `${safeCar.mileageKmpl} km/l` : '18 km/l'),
    },
    isBooked: Boolean(safeCar.isBooked && safeCar.bookedUntil && Number(safeCar.bookedUntil) > Date.now()),
    bookedUntil: safeCar.bookedUntil || null,
  };
};

// HELPER: Merge curated cars with any saved localStorage state or admin fleet, strictly omitting bikes and outdated entries
const loadMergedCars = () => {
  const baseCars = carsList.map((car, index) =>
    normalizeCar(
      {
        ...car,
        isBooked: false,
        bookedUntil: null,
      },
      index
    )
  );

  const baseCarIdMap = new Map();
  baseCars.forEach((c) => baseCarIdMap.set(String(c.id), c));

  let savedCars = [];
  try {
    const raw = localStorage.getItem('rentEasyCarsList');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        // Exclude any bikes that leaked into rentEasyCarsList
        savedCars = parsed.filter((item) => item && !isBikeVehicle(item));
        // Sanitize localStorage if contaminated
        if (savedCars.length !== parsed.length) {
          try {
            localStorage.setItem('rentEasyCarsList', JSON.stringify(savedCars));
          } catch (_) {}
        }
      }
    }
  } catch (error) {
    console.error('Error reading rentEasyCarsList:', error);
  }

  const currentTime = new Date().getTime();

  // Overlay saved properties (booking status, dynamic price) ONLY on authentic base cars
  // Base car image, name, and core specs are preserved to avoid corruption
  const mergedBaseCars = baseCars.map((base) => {
    const saved = savedCars.find((s) => String(s.id) === String(base.id) && !isBikeVehicle(s));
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

  // Custom cars created by user/admin in rentEasyCarsList (strictly excluding old baseline numeric IDs that were removed)
  const customCars = savedCars
    .filter((s) => {
      if (!s) return false;
      if (baseCarIdMap.has(String(s.id))) return false;
      if (isBikeVehicle(s)) return false;
      // Do not resurrect removed baseline cars from old numeric IDs 1..50
      const isOldBaseNumericId = !isNaN(Number(s.id)) && Number(s.id) >= 1 && Number(s.id) <= 50;
      if (isOldBaseNumericId) return false;
      const vType = String(s.type || '').trim().toLowerCase();
      if (vType && vType !== 'car' && vType !== 'cars') return false;
      return true;
    })
    .map((s, idx) => normalizeCar(s, `custom-${idx}`));

  // Admin Fleet cars from fleetVehicles (strictly excluding bikes)
  let fleetCars = [];
  try {
    const rawFleet = localStorage.getItem('fleetVehicles');
    if (rawFleet) {
      const parsedFleet = JSON.parse(rawFleet);
      if (Array.isArray(parsedFleet)) {
        fleetCars = parsedFleet
          .filter((v) => {
            if (!v) return false;
            if (isBikeVehicle(v)) return false;
            const vType = String(v.type || '').trim().toLowerCase();
            return vType === 'car' || vType === 'cars' || (!vType && !isBikeVehicle(v));
          })
          .map((v, idx) =>
            normalizeCar(
              {
                ...v,
                id: String(v.id || `fleet-${idx}`),
              },
              idx
            )
          );
      }
    }
  } catch (e) {
    console.error('Error loading fleet vehicles:', e);
  }

  const fleetIds = new Set(fleetCars.map((c) => String(c.id)));
  const remainingCustom = customCars.filter((c) => !fleetIds.has(String(c.id)));
  const remainingBase = mergedBaseCars.filter((c) => !fleetIds.has(String(c.id)));

  const combined = [...fleetCars, ...remainingCustom, ...remainingBase];
  return combined.filter((c) => c && !isBikeVehicle(c));
};

/* CARS COMPONENT */
export default function Cars() {
  const [cars, setCars] = useState(loadMergedCars);

  // Search & Filter Controls state
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFuel, setSelectedFuel] = useState('All');
  const [selectedTransmission, setSelectedTransmission] = useState('All');
  const [maxPrice, setMaxPrice] = useState(15000);
  const [quickViewCar, setQuickViewCar] = useState(null);
  const [bookedStatusMap, setBookedStatusMap] = useState({ byId: new Map(), byName: new Map() });

  // ⭐ VEHICLE REVIEWS STATE
  const [vehicleReviews, setVehicleReviews] = useState({});

  // Load reviews from localStorage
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

  /* PERIODICALLY CHECK BOOKING EXPIRATION & SYNC LIVE BACKEND AVAILABILITY */
  useEffect(() => {
    const syncBookedStatus = async () => {
      const map = await fetchBookedStatusMap('car');
      setBookedStatusMap(map);
    };
    syncBookedStatus();

    const handleStorageChange = (e) => {
      if (
        !e.key ||
        e.key === 'fleetVehicles' ||
        e.key === 'rentEasyCarsList' ||
        e.key === 'rentEasyCarsUpdated'
      ) {
        setCars(loadMergedCars());
      }
      syncBookedStatus();
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('rentEasyCarsUpdated', handleStorageChange);
    window.addEventListener('bookingsUpdated', syncBookedStatus);
    window.addEventListener('paymentUpdated', syncBookedStatus);
    window.addEventListener('userBookingsUpdated', syncBookedStatus);

    const interval = setInterval(() => {
      const currentTime = new Date().getTime();
      setCars((prevCars) =>
        prevCars.map((car) => {
          if (car.isBooked && car.bookedUntil && currentTime > car.bookedUntil) {
            return {
              ...car,
              isBooked: false,
              bookedUntil: null,
            };
          }
          return car;
        })
      );
      syncBookedStatus();
    }, 60000);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('rentEasyCarsUpdated', handleStorageChange);
      window.removeEventListener('bookingsUpdated', syncBookedStatus);
      window.removeEventListener('paymentUpdated', syncBookedStatus);
      window.removeEventListener('userBookingsUpdated', syncBookedStatus);
      clearInterval(interval);
    };
  }, []);

  /* SYNC CLEAN CARS TO LOCALSTORAGE */
  useEffect(() => {
    try {
      const cleanCars = cars.filter((c) => c && !isBikeVehicle(c));
      localStorage.setItem('rentEasyCarsList', JSON.stringify(cleanCars));
    } catch (_) {}
  }, [cars]);

  /* MEMOIZED INSTANT FILTERING (Search, Fuel Type, Transmission, Max Price) */
  const filteredCars = useMemo(() => {
    const searchLower = searchTerm.trim().toLowerCase();

    return cars.filter((car) => {
      if (isBikeVehicle(car)) return false;

      const carName = String(car?.name || '').toLowerCase();
      const carModel = String(car?.specs?.model || '').toLowerCase();

      const matchesSearch =
        !searchLower ||
        carName.includes(searchLower) ||
        carModel.includes(searchLower);

      const matchesFuel =
        selectedFuel === 'All' ||
        String(car?.specs?.fuelType || '').toLowerCase() === selectedFuel.toLowerCase();

      const matchesTrans =
        selectedTransmission === 'All' ||
        String(car?.specs?.transmission || '').toLowerCase() === selectedTransmission.toLowerCase();

      const carPriceRaw = String(car?.price || '').replace(/[^0-9]/g, '');
      const carPrice = carPriceRaw ? parseInt(carPriceRaw, 10) : 0;
      const matchesPrice = !maxPrice || carPrice <= maxPrice;

      return matchesSearch && matchesFuel && matchesTrans && matchesPrice;
    });
  }, [cars, searchTerm, selectedFuel, selectedTransmission, maxPrice]);

  /* RENDER */
  return (
    <div
      className="catalog-page"
      style={{
        padding: '2rem',
        minHeight: '100vh',
        background: '#f8f9fa',
      }}
    >
      <h2
        style={{
          textAlign: 'center',
          marginBottom: '2rem',
        }}
      >
        Available Cars for Rent
      </h2>

      {/* 🔍 TOP SEARCH & FILTER CONTROLS BAR */}
      <div
        style={{
          display: 'flex',
          gap: '15px',
          marginBottom: '25px',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        {/* Name / Model Search */}
        <input
          type="text"
          placeholder="Search cars by name or model..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            padding: '10px 14px',
            fontSize: '15px',
            flex: '1',
            maxWidth: '380px',
            minWidth: '220px',
            borderRadius: '6px',
            border: '1px solid #ccc',
            outline: 'none',
            background: '#fff',
          }}
        />

        {/* Fuel Type Filter */}
        <select
          value={selectedFuel}
          onChange={(e) => setSelectedFuel(e.target.value)}
          style={{
            padding: '10px 14px',
            fontSize: '15px',
            borderRadius: '6px',
            border: '1px solid #ccc',
            background: '#fff',
            cursor: 'pointer',
          }}
        >
          <option value="All">All Fuel Types</option>
          <option value="Petrol">Petrol</option>
          <option value="Diesel">Diesel</option>
          <option value="Hybrid">Hybrid</option>
          <option value="Electric">Electric</option>
        </select>

        {/* Transmission Filter */}
        <select
          value={selectedTransmission}
          onChange={(e) => setSelectedTransmission(e.target.value)}
          style={{
            padding: '10px 14px',
            fontSize: '15px',
            borderRadius: '6px',
            border: '1px solid #ccc',
            background: '#fff',
            cursor: 'pointer',
          }}
        >
          <option value="All">All Transmissions</option>
          <option value="Automatic">Automatic</option>
          <option value="Manual">Manual</option>
        </select>

        {/* Max Price Range Slider */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            background: '#fff',
            padding: '6px 12px',
            borderRadius: '6px',
            border: '1px solid #ccc',
          }}
        >
          <label style={{ fontWeight: 'bold', fontSize: '14px', whiteSpace: 'nowrap' }}>
            Max Price: ₹{maxPrice}
          </label>
          <input
            type="range"
            min="1000"
            max="15000"
            step="500"
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            style={{ cursor: 'pointer' }}
          />
        </div>
      </div>

      {/* 🚘 CAR CARDS GRID */}
      <div className="catalog-grid">
        {filteredCars.map((car, index) => {
          const bookingState = getVehicleBookingState(car, bookedStatusMap);
          const isBookedNow = bookingState.isBookedToday;
          const isReserved = bookingState.hasUpcomingBooking;

          return (
          <div
            key={car.id || index}
            className="catalog-card"
            onClick={() => setQuickViewCar({ ...car, bookingState })}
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
                  src={car.image}
                  alt={car.name}
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    e.currentTarget.src = '/cars/maruti-dzire.jpg';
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
                {car.name}
              </h3>

              {/* ⭐ STAR RATING DISPLAY */}
              <div style={{ margin: '0 0 6px', textAlign: 'center' }}>
                <StarDisplay
                  rating={ratingsMap[car.name]?.avg || 0}
                  count={ratingsMap[car.name]?.count || 0}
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
                {car.price}
              </p>

              {/* SPECS */}
              <div className="catalog-card-specs">
                <p>
                  <strong style={{ color: '#1e293b' }}>Model:</strong> {car.specs?.model || 'N/A'}
                </p>

                {car.specs?.fuelType && (
                  <p>
                    <strong style={{ color: '#1e293b' }}>Fuel:</strong> {car.specs.fuelType}
                  </p>
                )}

                {car.specs?.transmission && (
                  <p>
                    <strong style={{ color: '#1e293b' }}>Transmission:</strong> {car.specs.transmission}
                  </p>
                )}

                {car.specs?.seats && (
                  <p>
                    <strong style={{ color: '#1e293b' }}>Seats:</strong> {car.specs.seats}
                  </p>
                )}

                {car.specs?.mileage && (
                  <p>
                    <strong style={{ color: '#1e293b' }}>Mileage:</strong> {car.specs.mileage}
                  </p>
                )}

                {car.numberPlate && (
                  <p>
                    <strong style={{ color: '#1e293b' }}>Number Plate:</strong> {car.numberPlate}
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

            {/* BOOKING BUTTON */}
            <Link
              to={`/booking/car/${car.id}`}
              className="catalog-card-cta"
              onClick={(e) => e.stopPropagation()}
              style={{
                background: isBookedNow ? '#475569' : isReserved ? '#d97706' : '#2563eb',
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = isBookedNow ? '#334155' : isReserved ? '#b45309' : '#1d4ed8')
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.background = isBookedNow ? '#475569' : isReserved ? '#d97706' : '#2563eb')
              }
            >
              {isBookedNow ? 'Book Other Dates' : isReserved ? 'Check Free Dates' : 'Rent Now'}
            </Link>
          </div>
          );
        })}
      </div>

      {/* NO RESULT */}
      {filteredCars.length === 0 && (
        <p
          style={{
            textAlign: 'center',
            color: '#718096',
            marginTop: '40px',
          }}
        >
          No cars found matching your criteria.
        </p>
      )}

      {/* 🎬 JIOHOTSTAR STYLE QUICK VIEW POPUP MODAL */}
      {quickViewCar && (
        <VehicleQuickViewModal
          vehicle={quickViewCar}
          type="car"
          onClose={() => setQuickViewCar(null)}
        />
      )}
    </div>
  );
}