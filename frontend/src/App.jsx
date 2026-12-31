import React, { useState, useEffect, useRef } from 'react';
import { Search, ShoppingBag, ShoppingCart, Heart, Bell, UserRound, LogOut, Store, BedDouble, Utensils, MessageSquare, Loader2, ArrowLeft } from 'lucide-react';
import Storefront from './Storefront';
import Deals from './Deals';
import axios from 'axios';
import { API_BASE_URL } from './config.js';
import AuthModal from './AuthModal';
import WishlistDrawer from './WishlistDrawer';
import CartDrawer from './CartDrawer';
import PriceDropNotificationDrawer from './PriceDropNotificationDrawer';
import RestaurantView from './RestaurantView';
import HotelView from './HotelView';
import ReviewView from './ReviewView';

function App() {
  const [submitted, setSubmitted] = useState('');
  const [activeTab, setActiveTab] = useState('SHOPPING'); // SHOPPING | RESTAURANTS | HOTELS | REVIEWS

  const [query, setQuery] = useState('');
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [activeTasks, setActiveTasks] = useState(0);
  const [dispatchedStores, setDispatchedStores] = useState([]);
  const [selectedStore, setSelectedStore] = useState('ALL');
  const [sortBy, setSortBy] = useState('ARRIVAL');

  const activeSearch = useRef(null);

  // Auth & Drawers States
  const [user, setUser] = useState(() => {
    try {
      return localStorage.getItem('auth_token') ? JSON.parse(localStorage.getItem('auth_user')) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => user ? localStorage.getItem('auth_token') : '');
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);
  const [wishlist, setWishlist] = useState([]);
  const [cart, setCart] = useState([]);
  const [priceAlerts, setPriceAlerts] = useState([]);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => () => activeSearch.current?.abort(), []);

  useEffect(() => {
    const close = event => {
      if (event.key !== 'Escape') return;
      setIsAuthOpen(false);
      setIsWishlistOpen(false);
      setIsCartOpen(false);
      setIsAlertsOpen(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);

  // Toast Helper
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const headers = { Authorization: `Bearer ${token}` };
    const load = (path, update) => {
      axios.get(`${API_BASE_URL}/api/user/${path}`, { headers, signal: controller.signal })
        .then(({ data }) => { if (!controller.signal.aborted) update(data); })
        .catch(error => { if (!controller.signal.aborted) console.error(error.message); });
    };
    load('wishlist', setWishlist);
    load('cart', setCart);
    load('price-alerts', setPriceAlerts);
    return () => controller.abort();
  }, [token]);

  const handleAuthSuccess = (userData, tokenData) => {
    setUser(userData);
    setToken(tokenData);
    localStorage.setItem('auth_user', JSON.stringify(userData));
    localStorage.setItem('auth_token', tokenData);
    showToast(`Welcome back, ${userData.name}!`);
  };

  const handleLogout = () => {
    setUser(null);
    setToken('');
    setWishlist([]);
    setCart([]);
    setPriceAlerts([]);
    localStorage.removeItem('auth_user');
    localStorage.removeItem('auth_token');
    showToast('Signed out successfully.');
  };

  // Execute Search across Distributed Workers
  const executeSearch = async (searchTerm) => {
    if (!searchTerm || !searchTerm.trim()) return;

    activeSearch.current?.abort();
    const controller = new AbortController();
    activeSearch.current = controller;
    const { signal } = controller;
    const term = searchTerm.trim();
    setSubmitted(term);
    setActiveTab('SHOPPING');
    window.scrollTo(0, 0);
    setProducts([]);
    setSelectedStore('ALL');
    setDispatchedStores([]);
    setActiveTasks(0);
    setLoading(true);
    setStatus(`Starting search for “${term}”…`);

    try {
      const { data } = await axios.post(`${API_BASE_URL}/api/search`, { productName: term },
        { signal, timeout: 60000 });
      if (signal.aborted) return;
      setActiveTasks(data.active_tasks);
      setDispatchedStores(data.dispatched_stores);
      let idle = AbortSignal.timeout(90000);
      let failures = 0;
      let completedBefore = -1;
      let unchanged = 0;
      let deals = [];
      while (!idle.aborted) {
        const delay = Math.min(4000, 1000 + 500 * unchanged);
        await new Promise(resolve => setTimeout(resolve, delay));
        if (signal.aborted) return;
        try {
          const response = await axios.get(`${API_BASE_URL}/api/results`, {
            params: { searchId: data.searchId, progress: 1, since: completedBefore }, signal, timeout: 10000
          });
          if (signal.aborted) return;
          const { products: incoming, progress: { completed, total, failed } } = response.data;
          if (completed !== completedBefore) {
            idle = AbortSignal.timeout(90000);
            completedBefore = completed;
            unchanged = 0;
          } else {
            unchanged++;
          }
          if (Array.isArray(incoming)) {
            // Store responses are price-sorted snapshots. Keep existing cards in
            // place as later stores arrive unless the shopper chooses a sort.
            const byUrl = new Map(incoming.map(item => [item.url, item]));
            const seen = new Set(deals.map(item => item.url));
            deals = [
              ...deals.map(item => byUrl.get(item.url)).filter(Boolean),
              ...incoming.filter(item => !seen.has(item.url))
            ];
            setProducts(deals);
          }
          setActiveTasks(total - completed);
          failures = 0;
          const summary = `${completed}/${total} stores finished · ${deals.length} deals` +
            (failed ? ` · ${failed} failed` : '');
          setStatus(summary);
          if (completed === total) {
            if (token && deals.length) checkPriceAlerts(deals, signal);
            return;
          }
        } catch (error) {
          if (signal.aborted || error.response?.status === 410 || ++failures >= 3) throw error;
          setStatus('Connection interrupted. Retrying…');
        }
      }
      setStatus(deals.length
        ? `Showing ${deals.length} deals. Some stores stopped responding.`
        : 'No store progress for 90 seconds. Please try again.');
    } catch (error) {
      if (!signal.aborted) setStatus(error.response?.data?.error || 'Search unavailable. Please retry.');
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  };

  const checkPriceAlerts = async (searchedItems, signal) => {
    if (!token) return;
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.post(
        `${API_BASE_URL}/api/user/price-alerts/check`,
        { searchedProducts: searchedItems },
        { headers, signal }
      );
      if (res.data && res.data.allAlerts) {
        setPriceAlerts(res.data.allAlerts);
        if (res.data.newAlerts && res.data.newAlerts.length > 0) {
          showToast(`🔥 ${res.data.newAlerts.length} Price Drop Alerts Detected!`);
        }
      }
    } catch (err) {
      console.error("Error checking price alerts:", err);
    }
  };

  const handleMarkAllAlertsRead = async () => {
    if (!token) return;
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.post(`${API_BASE_URL}/api/user/price-alerts/read-all`, {}, { headers });
      if (res.data) setPriceAlerts(res.data);
      showToast('All alerts marked as read.');
    } catch (err) {
      console.error("Error marking alerts read:", err);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    executeSearch(query);
  };

  const handleSuggestionClick = (term) => {
    setQuery(term);
    executeSearch(term);
  };

  // Toggle Wishlist
  const handleToggleWishlist = async (product) => {
    if (!user || !token) {
      setIsAuthOpen(true);
      return;
    }

    const headers = { Authorization: `Bearer ${token}` };
    const isSaved = wishlist.some(w => w.url === product.url);

    try {
      if (isSaved) {
        const res = await axios.delete(`${API_BASE_URL}/api/user/wishlist`, {
          headers,
          data: { url: product.url }
        });
        setWishlist(res.data);
        showToast('Removed deal from Wishlist.');
      } else {
        const res = await axios.post(`${API_BASE_URL}/api/user/wishlist`, product, { headers });
        setWishlist(res.data);
        showToast('Saved deal to Wishlist! ❤️');
      }
    } catch (err) {
      console.error("Wishlist error:", err);
    }
  };

  // Add to Cart
  const handleAddToCart = async (product) => {
    if (!user || !token) {
      setIsAuthOpen(true);
      return;
    }

    const headers = { Authorization: `Bearer ${token}` };

    try {
      const res = await axios.post(`${API_BASE_URL}/api/user/cart`, product, { headers });
      setCart(res.data);
      showToast('Added deal to Cart! 🛒');
    } catch (err) {
      console.error("Cart error:", err);
    }
  };

  const handleRemoveFromCart = async (url) => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const res = await axios.delete(`${API_BASE_URL}/api/user/cart`, { headers, data: { url } });
      setCart(res.data);
      showToast('Item removed from Cart.');
    } catch (err) {
      console.error("Cart error:", err);
    }
  };

  const handleClearCart = async () => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const res = await axios.delete(`${API_BASE_URL}/api/user/cart/clear`, { headers });
      setCart(res.data);
      showToast('Cart cleared.');
    } catch (err) {
      console.error("Clear cart error:", err);
    }
  };

  // Filtering & Sorting
  const availableStores = ['ALL', ...Array.from(new Set(products.map(p => p.store))).sort()];
  const filteredProducts = products.filter(p => selectedStore === 'ALL' || p.store === selectedStore);

  const sortedProducts = [...filteredProducts].sort((a, b) => {
    if (sortBy === 'PRICE_ASC') return a.price - b.price;
    if (sortBy === 'PRICE_DESC') return b.price - a.price;
    if (sortBy === 'RATING') return (b.rating || 0) - (a.rating || 0);
    if (sortBy === 'DISCOUNT') return (b.discount || 0) - (a.discount || 0);
    return 0;
  });

  const lowestPrice = products.length > 0 ? Math.min(...products.map(p => p.price)) : 0;
  const unreadAlertCount = priceAlerts.filter(a => !a.isRead).length;

  const home = () => {
    activeSearch.current?.abort();
    setLoading(false);
    setProducts([]);
    setStatus('');
    setQuery('');
    setActiveTab('SHOPPING');
    window.scrollTo(0, 0);
  };

  const openPanel = setter => user && token ? setter(true) : setIsAuthOpen(true);
  const tabs = [['SHOPPING','Shopping',<ShoppingBag size={17}/>],['RESTAURANTS','Restaurants',<Utensils size={17}/>],['HOTELS','Hotels',<BedDouble size={17}/>],['REVIEWS','Reviews',<MessageSquare size={17}/>]];
  return (
    <div className="shop">
      {toastMessage && <div className="notice" role="status">{toastMessage}</div>}
      <header className="mast">
        <div className="wrap top">
          <button className="brand" onClick={home} aria-label="IntelEngine home">
            <span><ShoppingBag size={23} strokeWidth={2.3}/></span>Intel<b>Engine</b>
          </button>
          <form onSubmit={handleFormSubmit} role="search">
            <input type="search" placeholder="Search products, brands and more" aria-label="Search products" maxLength={150}
              value={query} onChange={e => setQuery(e.target.value)} required />
            <button aria-label="Search" type="submit"><Search size={21}/></button>
          </form>
          <div className="actions">
            {user ? <button title="Sign out" aria-label="Sign out" onClick={handleLogout}><LogOut/><span>Sign out</span></button>
              : <button onClick={() => setIsAuthOpen(true)} aria-label="Sign in"><UserRound/><span>Sign in</span></button>}
            <button aria-label="Wishlist" onClick={() => openPanel(setIsWishlistOpen)}><Heart/><span>Wishlist</span>{wishlist.length > 0 && <b>{wishlist.length}</b>}</button>
            <button aria-label="Cart" onClick={() => openPanel(setIsCartOpen)}><ShoppingCart/><span>Cart</span>{cart.length > 0 && <b>{cart.length}</b>}</button>
            {user && <button aria-label="Price alerts" onClick={() => openPanel(setIsAlertsOpen)}><Bell/>{unreadAlertCount > 0 && <b>{unreadAlertCount}</b>}</button>}
          </div>
        </div>
        <nav className="wrap" aria-label="Main">
          {tabs.map(([id,label,icon]) => <button key={id} aria-current={activeTab === id ? 'page' : undefined}
            onClick={() => id === 'SHOPPING' && activeTab === id ? home() : setActiveTab(id)}>
            {icon}{label}
          </button>)}
          <span><Store size={16}/> Compare prices across 15 stores</span>
        </nav>
      </header>
      <main className="wrap">
        {activeTab === 'SHOPPING' && (!status ? <Storefront search={handleSuggestionClick}/> :
          <section className="results">
            <button className="back" onClick={home}><ArrowLeft size={16}/> Back to shopping</button>
            <div className="tools">
              <h1>Results for “{submitted}”</h1>
              {products.length > 0 && <div>
                <select aria-label="Store" value={selectedStore} onChange={e => setSelectedStore(e.target.value)}>
                  {availableStores.map(store => <option key={store} value={store}>{store === 'ALL' ? 'All stores' : store}</option>)}
                </select>
                <select aria-label="Sort products" value={sortBy} onChange={e => setSortBy(e.target.value)}>
                  <option value="ARRIVAL">First found</option>
                  <option value="PRICE_ASC">Price low to high</option>
                  <option value="PRICE_DESC">Price high to low</option>
                  <option value="RATING">Top rated</option>
                  <option value="DISCOUNT">Highest discount</option>
                </select>
              </div>}
            </div>
            <div className="progress" role="status">
              {loading && <Loader2 size={18} className="animate-spin"/>}{status}
              {loading && activeTasks > 0 && <span> · {activeTasks} pending</span>}
            </div>
            {dispatchedStores.length > 0 && <details><summary>Stores included ({dispatchedStores.length})</summary>{dispatchedStores.join(' · ')}</details>}
            <Deals items={sortedProducts} saved={wishlist} toggle={handleToggleWishlist} add={handleAddToCart} lowest={lowestPrice}/>
            {loading && !products.length && <div className="catalog" aria-hidden="true">{[1,2,3,4].map(i => <div key={i} className="placeholder"/>)}</div>}
            {!loading && !products.length && <div className="empty">
              <Search size={36}/><h2>No deals to display</h2>
              <p>Try a different product name or check again later.</p>
              <button className="primary" onClick={() => handleSuggestionClick(submitted)}>Try again</button>
            </div>}
          </section>)}
        {/* Render Tab 2: NEARBY RESTAURANTS & TABLES */}
        {activeTab === 'RESTAURANTS' && (
          <RestaurantView
            user={user}
            token={token}
            onOpenAuth={() => setIsAuthOpen(true)}
            showToast={showToast}
          />
        )}

        {/* Render Tab 3: HOTEL STAYS & ROOMS */}
        {activeTab === 'HOTELS' && (
          <HotelView
            user={user}
            token={token}
            onOpenAuth={() => setIsAuthOpen(true)}
            showToast={showToast}
          />
        )}

        {/* Render Tab 4: USER REVIEWS & WEBSITE FEEDBACK */}
        {activeTab === 'REVIEWS' && (
          <ReviewView
            user={user}
            token={token}
            onOpenAuth={() => setIsAuthOpen(true)}
            showToast={showToast}
          />
        )}

      </main>

      {/* Auth Modal */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />

      {/* Wishlist Drawer */}
      <WishlistDrawer
        isOpen={isWishlistOpen}
        onClose={() => setIsWishlistOpen(false)}
        wishlist={wishlist}
        onRemoveFromWishlist={handleToggleWishlist}
        onAddToCart={handleAddToCart}
      />

      {/* Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onRemoveFromCart={handleRemoveFromCart}
        onClearCart={handleClearCart}
      />

      {/* Price Drop Alerts Drawer */}
      <PriceDropNotificationDrawer
        isOpen={isAlertsOpen}
        onClose={() => setIsAlertsOpen(false)}
        alerts={priceAlerts}
        onMarkAllRead={handleMarkAllAlertsRead}
      />

    </div>
  );
}

export default App;