import React, { useState, useEffect, useRef, useEffectEvent } from 'react';
import { MapPin, Search, Star, Utensils, Calendar, Clock, Users, CheckCircle2, Loader2, Sparkles, Filter, X, Navigation, Crosshair, Home } from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from './config.js';

const POPULAR_LOCATIONS = ['Delhi', 'Mumbai', 'Bangalore', 'Pune', 'Hyderabad', 'Kolkata'];
const CUISINE_TAGS = ['ALL', 'North Indian', 'Fine Dining', 'Italian', 'Seafood', 'Asian', 'Continental', 'Fast Food'];

function RestaurantView({ user, token, onOpenAuth, showToast }) {
  const [location, setLocation] = useState('Delhi');
  const [fullAddress, setFullAddress] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState('ALL');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoStatus, setGeoStatus] = useState('');

  // Reservation Modal state
  const [selectedRestaurant, setSelectedRestaurant] = useState(null);
  const [resDate, setResDate] = useState(new Date().toISOString().split('T')[0]);
  const [resTime, setResTime] = useState('08:00 PM');
  const [resGuests, setResGuests] = useState(2);
  const [resLoading, setResLoading] = useState(false);

  const request = useRef(null);

  // Reverse Geocoding using Browser Geolocation API & OpenStreetMap Nominatim
  const handleGetDeviceLocation = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported by your browser.');
      return;
    }

    setGeoLoading(true);
    setGeoStatus('Requesting location permission...');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        setGeoStatus('Resolving current address...');

        try {
          // Free Nominatim reverse geocoding
          const res = await axios.get(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );

          if (res.data && res.data.address) {
            const addr = res.data.address;
            const detectedCity = addr.city || addr.town || addr.state_district || addr.suburb || '';
            const detectedFull = res.data.display_name || `${addr.road || ''}, ${addr.suburb || ''}, ${detectedCity}`;
            
            setLocation(detectedCity);
            setFullAddress(detectedFull);
            showToast(`📍 Location Detected: ${detectedCity}`);
            setGeoStatus(`Detected: ${detectedCity}`);
          } else {
            setLocation(`${latitude.toFixed(2)}, ${longitude.toFixed(2)}`);
          }
        } catch (err) {
          console.error("Geocoding error:", err);
          showToast(`Latitude: ${latitude.toFixed(2)}, Longitude: ${longitude.toFixed(2)}`);
        } finally {
          setGeoLoading(false);
        }
      },
      (err) => {
        console.error("Geolocation denied/error:", err);
        setGeoLoading(false);
        setGeoStatus('');
        if (err.code === err.PERMISSION_DENIED) {
          showToast('Location access denied. Please type your city/address below.');
        } else {
          showToast('Could not fetch GPS location.');
        }
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const fetchRestaurants = async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (location) params.append('location', location);
      if (searchQuery) params.append('query', searchQuery);
      if (selectedCuisine !== 'ALL') params.append('cuisine', selectedCuisine);
      if (availableOnly) params.append('availableOnly', 'true');

      const res = await axios.get(`${API_BASE_URL}/api/restaurants?${params.toString()}`, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setRestaurants(res.data || []);
    } catch (err) {
      if (!controller.signal.aborted) console.error("Error fetching restaurants:", err);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const refresh = useEffectEvent(fetchRestaurants);
  useEffect(() => {
    const timer = setTimeout(refresh, 200);
    return () => {
      clearTimeout(timer);
      request.current?.abort();
    };
  }, [location, selectedCuisine, availableOnly]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchRestaurants();
  };

  const handleReserveTable = async (e) => {
    e.preventDefault();
    if (!user || !token) {
      setSelectedRestaurant(null);
      onOpenAuth();
      return;
    }

    setResLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.post(
        `${API_BASE_URL}/api/restaurants/reserve`,
        {
          restaurantId: selectedRestaurant._id,
          date: resDate,
          time: resTime,
          guests: resGuests
        },
        { headers }
      );

      if (res.data) {
        showToast(`Table Reserved at ${selectedRestaurant.name}! 🎉`);
        setSelectedRestaurant(null);
        fetchRestaurants();
      }
    } catch (err) {
      console.error("Reservation error:", err);
      showToast(err.response?.data?.error || 'Failed to reserve table.');
    } finally {
      setResLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-violet-50 via-white to-indigo-50 p-6 md:p-10 border border-violet-200">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-600/20 text-violet-700 text-xs font-extrabold uppercase border border-violet-600/30 mb-3">
            <Utensils size={14} /> Nearby Dining & Table Availability
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-slate-950 tracking-tight leading-tight mb-2">
            Discover Top Restaurants & Reserve Tables Instantly
          </h1>
          <p className="text-slate-600 text-sm">
            Check real-time table availability, distances, ratings, and price for two across your live GPS location or custom address.
          </p>
        </div>
      </div>

      {/* GPS Location & Full Address Control Bar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleGetDeviceLocation}
            disabled={geoLoading}
            className="bg-gradient-to-r from-violet-600 to-violet-700 hover:from-violet-500 hover:to-violet-600 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl transition-all shadow-md shadow-violet-100 flex items-center gap-2 shrink-0"
          >
            {geoLoading ? <Loader2 size={16} className="animate-spin" /> : <Navigation size={16} />}
            <span>{geoLoading ? 'Detecting...' : 'Detect GPS Location'}</span>
          </button>
          
          <div className="text-xs text-slate-600">
            {geoStatus ? (
              <span className="text-violet-700 font-bold">{geoStatus}</span>
            ) : (
              <span>Allow location access for automatic nearby restaurant distance calculations.</span>
            )}
          </div>
        </div>

        {/* Popular City Shortcuts */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 shrink-0">
          <span className="text-[11px] font-bold text-slate-600 uppercase mr-1">Quick Cities:</span>
          {POPULAR_LOCATIONS.map(city => (
            <button
              key={city}
              onClick={() => { setLocation(city); setFullAddress(''); }}
              className={`text-xs px-2.5 py-1 rounded-lg font-bold transition-colors ${
                location.toLowerCase() === city.toLowerCase()
                  ? 'bg-violet-600 text-white'
                  : 'bg-slate-50 text-slate-600 hover:text-slate-950 border border-slate-200'
              }`}
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      {/* Location & Search Bar */}
      <div className="space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row gap-3">
          
          {/* City / Area Input */}
          <div className="relative md:w-1/3">
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City / Locality (e.g. Bandra, Delhi)..."
              className="w-full bg-white border border-slate-200 rounded-2xl py-4 pl-12 pr-4 text-slate-900 text-sm focus:outline-none focus:border-violet-500 transition-all placeholder:text-slate-600 font-bold"
            />
            <MapPin size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-violet-700" />
          </div>

          {/* Full Detailed Address Input */}
          <div className="relative md:w-1/3">
            <input
              type="text"
              value={fullAddress}
              onChange={(e) => setFullAddress(e.target.value)}
              placeholder="Full Address / Landmark (Optional)..."
              className="w-full bg-white border border-slate-200 rounded-2xl py-4 pl-12 pr-4 text-slate-900 text-sm focus:outline-none focus:border-violet-500 transition-all placeholder:text-slate-600"
            />
            <Home size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600" />
          </div>

          {/* Search Query Input */}
          <div className="relative flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search restaurant name or cuisine..."
              className="w-full bg-white border border-slate-200 rounded-2xl py-4 pl-12 pr-28 text-slate-900 text-sm focus:outline-none focus:border-violet-500 transition-all placeholder:text-slate-600"
            />
            <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600" />
            <button
              type="submit"
              disabled={loading}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-violet-600 hover:bg-violet-500 text-white font-extrabold px-5 py-2.5 rounded-xl text-xs transition-all flex items-center gap-1.5"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : 'Find Tables'}
            </button>
          </div>

        </form>

        {/* Cuisine Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <span className="text-xs font-bold text-slate-600 uppercase tracking-wider shrink-0 mr-1">Cuisine:</span>
            {CUISINE_TAGS.map(tag => (
              <button
                key={tag}
                onClick={() => setSelectedCuisine(tag)}
                className={`text-xs px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 ${
                  selectedCuisine === tag
                    ? 'bg-violet-600 text-white shadow-md shadow-violet-100'
                    : 'bg-slate-50 text-slate-600 hover:text-slate-800 border border-slate-200'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 shrink-0">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
              className="w-4 h-4 accent-violet-600 rounded bg-slate-50 border-slate-200"
            />
            <span>Available Tables Only</span>
          </label>
        </div>
      </div>

      {/* Restaurant Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {restaurants.map((rest) => (
          <div
            key={rest._id}
            className="bg-white border border-slate-200 rounded-3xl overflow-hidden hover:border-violet-200 transition-all hover:scale-[1.01] flex flex-col justify-between group"
          >
            <div>
              {/* Image & Badges Header */}
              <div className="relative h-48 bg-white overflow-hidden">
                <img
                  src={rest.image}
                  alt={rest.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-black/40"></div>

                {/* Rating Badge (Red/White - No Yellow) */}
                <div className="absolute top-3 left-3 bg-violet-600 text-white font-extrabold text-xs px-2.5 py-1 rounded-lg flex items-center gap-1 shadow-md">
                  <Star size={13} className="fill-white" />
                  <span>{rest.rating}</span>
                </div>

                {/* Distance Badge */}
                <div className="absolute top-3 right-3 bg-white backdrop-blur-md text-slate-700 font-bold text-xs px-2.5 py-1 rounded-lg border border-slate-200 flex items-center gap-1">
                  <MapPin size={12} className="text-violet-700" />
                  <span>{rest.distanceKm} km away</span>
                </div>
              </div>

              {/* Info Body */}
              <div className="p-5 space-y-3">
                <div>
                  <h3 className="font-bold text-lg text-slate-950 group-hover:text-violet-700 transition-colors">
                    {rest.name}
                  </h3>
                  <p className="text-xs text-slate-600 flex items-center gap-1 mt-0.5">
                    <MapPin size={12} className="text-slate-600" />
                    <span>{rest.area}, {rest.city}</span>
                  </p>
                </div>

                {/* Cuisines */}
                <div className="flex flex-wrap gap-1.5">
                  {rest.cuisine.map((c, i) => (
                    <span key={i} className="text-[10px] font-bold bg-slate-50 text-slate-600 px-2 py-0.5 rounded-md border border-slate-200">
                      {c}
                    </span>
                  ))}
                </div>

                {/* Pricing & Table Availability */}
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] text-slate-600 font-bold uppercase block">Cost for Two</span>
                    <span className="font-bold text-slate-950 text-base">₹{rest.priceForTwo}</span>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-slate-600 font-bold uppercase block">Table Status</span>
                    {rest.availableTables > 0 ? (
                      <span className="text-emerald-700 font-extrabold text-xs flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping inline-block"></span>
                        {rest.availableTables} Tables Open
                      </span>
                    ) : (
                      <span className="text-violet-700 font-extrabold text-xs">Fully Booked</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Action Footer */}
            <div className="p-5 pt-0">
              <button
                onClick={() => {
                  if (!user) {
                    onOpenAuth();
                    return;
                  }
                  setSelectedRestaurant(rest);
                }}
                disabled={rest.availableTables <= 0}
                className="w-full bg-slate-50 hover:bg-violet-600 disabled:opacity-40 disabled:hover:bg-slate-50 text-slate-900 hover:text-white disabled:hover:text-slate-900 font-extrabold py-3 rounded-2xl text-xs transition-all border border-slate-200 hover:border-violet-500 flex items-center justify-center gap-2"
              >
                <Calendar size={14} />
                {rest.availableTables > 0 ? 'Reserve Table Instantly' : 'No Tables Available'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Empty State */}
      {!loading && restaurants.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 border border-dashed border-slate-200 rounded-3xl bg-white">
          <Utensils size={48} className="text-slate-800 mb-3" />
          <h3 className="text-base font-bold text-slate-600 mb-1">No Restaurants Found</h3>
          <p className="text-xs text-slate-600 max-w-sm text-center">
            Try searching for a different city or location (e.g. Delhi, Mumbai, Bangalore, Pune).
          </p>
        </div>
      )}

      {/* Table Reservation Modal */}
      {selectedRestaurant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl overflow-hidden">
            
            <button
              onClick={() => setSelectedRestaurant(null)}
              className="absolute top-5 right-5 text-slate-600 hover:text-slate-950 p-2 rounded-full hover:bg-slate-50"
            >
              <X size={20} />
            </button>

            <div className="mb-6">
              <span className="text-[10px] font-extrabold uppercase bg-violet-600/20 text-violet-700 px-2.5 py-1 rounded-md border border-violet-600/30">
                Instant Table Reservation
              </span>
              <h3 className="text-xl font-bold text-slate-950 mt-2">{selectedRestaurant.name}</h3>
              <p className="text-xs text-slate-600">{selectedRestaurant.area}, {selectedRestaurant.city}</p>
            </div>

            <form onSubmit={handleReserveTable} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  Reservation Date
                </label>
                <input
                  type="date"
                  value={resDate}
                  onChange={(e) => setResDate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 px-4 text-slate-900 text-sm focus:outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  Time Slot
                </label>
                <select
                  value={resTime}
                  onChange={(e) => setResTime(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 px-4 text-slate-900 text-sm focus:outline-none focus:border-violet-500"
                >
                  <option value="12:30 PM">12:30 PM (Lunch)</option>
                  <option value="01:30 PM">01:30 PM (Lunch)</option>
                  <option value="07:30 PM">07:30 PM (Dinner)</option>
                  <option value="08:30 PM">08:30 PM (Dinner)</option>
                  <option value="09:30 PM">09:30 PM (Late Dinner)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  Number of Guests
                </label>
                <select
                  value={resGuests}
                  onChange={(e) => setResGuests(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 px-4 text-slate-900 text-sm focus:outline-none focus:border-violet-500"
                >
                  <option value={1}>1 Guest</option>
                  <option value={2}>2 Guests</option>
                  <option value={4}>4 Guests</option>
                  <option value={6}>6 Guests</option>
                  <option value={8}>8+ Guests</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={resLoading}
                className="w-full mt-4 bg-gradient-to-r from-violet-600 to-violet-700 hover:from-violet-500 hover:to-violet-600 text-white font-extrabold py-3.5 rounded-xl shadow-lg shadow-violet-100 transition-all flex items-center justify-center gap-2"
              >
                {resLoading ? <Loader2 size={18} className="animate-spin" /> : 'Confirm Table Reservation'}
              </button>
            </form>

          </div>
        </div>
      )}

    </div>
  );
}

export default RestaurantView;
