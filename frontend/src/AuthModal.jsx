import React, { useState } from 'react';
import { X, Mail, Lock, User as UserIcon, Eye, EyeOff, Loader2, ShieldCheck, AlertCircle } from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from './config.js';

function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please fill in all required fields.');
      return;
    }

    if (!isLogin && !name) {
      setError('Please enter your full name.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);

    try {
      const endpoint = isLogin ? `${API_BASE_URL}/api/auth/login` : `${API_BASE_URL}/api/auth/register`;
      const payload = isLogin ? { email, password } : { name, email, password };

      const res = await axios.post(endpoint, payload);

      if (res.data && res.data.token && res.data.user) {
        onAuthSuccess(res.data.user, res.data.token);
        onClose();
        // Reset form
        setName('');
        setEmail('');
        setPassword('');
      }
    } catch (err) {
      console.error("Auth error:", err);
      const msg = err.response?.data?.error || (err.message === 'Network Error' ? 'Cannot connect to server. Please check your network or backend API connection.' : 'Authentication failed. Please try again.');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-violet-100 overflow-hidden">
        
        {/* Glowing Top Accent Line */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-violet-600 via-indigo-500 to-indigo-400"></div>

        {/* Close Button */}
        <button 
          aria-label="Close" onClick={onClose}
          className="absolute top-5 right-5 text-slate-600 hover:text-slate-950 p-2 rounded-full hover:bg-slate-50 transition-colors"
        >
          <X size={20} />
        </button>

        {/* Header Branding */}
        <div className="text-center mb-6">
          <div className="inline-flex p-3 rounded-2xl bg-violet-600/10 border border-violet-600/20 text-violet-700 mb-3">
            <ShieldCheck size={28} />
          </div>
          <h2 className="text-2xl font-bold text-slate-950 tracking-tight">
            {isLogin ? 'Welcome Back' : 'Create Account'}
          </h2>
          <p className="text-slate-600 text-xs mt-1">
            {isLogin 
              ? 'Sign in to see your wishlist, cart and price alerts.'
              : 'Save products and track deals across stores.'}
          </p>
        </div>

        {/* Tab Toggle */}
        <div className="flex bg-slate-50 p-1 rounded-2xl mb-6 border border-slate-200">
          <button
            type="button"
            onClick={() => { setIsLogin(true); setError(''); }}
            className={`flex-1 py-2 text-xs font-extrabold rounded-xl transition-all ${
              isLogin ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 hover:text-violet-700'
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => { setIsLogin(false); setError(''); }}
            className={`flex-1 py-2 text-xs font-extrabold rounded-xl transition-all ${
              !isLogin ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 hover:text-violet-700'
            }`}
          >
            Register
          </button>
        </div>

        {/* Error Alert Banner */}
        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-violet-50 border border-violet-200 text-violet-700 text-xs font-medium flex items-center gap-2.5">
            <AlertCircle size={16} className="text-violet-700 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form Inputs */}
        <form onSubmit={handleSubmit} className="space-y-4">
          
          {!isLogin && (
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-11 pr-4 text-slate-900 text-sm focus:outline-none focus:border-violet-500 transition-all placeholder:text-slate-600"
                />
                <UserIcon size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600" />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-11 pr-4 text-slate-900 text-sm focus:outline-none focus:border-violet-500 transition-all placeholder:text-slate-600"
              />
              <Mail size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-11 pr-11 text-slate-900 text-sm focus:outline-none focus:border-violet-500 transition-all placeholder:text-slate-600"
              />
              <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600" />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-700"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-extrabold py-3.5 rounded-xl shadow-lg shadow-violet-100 transition-all transform active:scale-98 flex items-center justify-center gap-2"
          >
            {loading ? (
              <Loader2 size={18} className="animate-spin" />
            ) : isLogin ? (
              'Sign In to Dashboard'
            ) : (
              'Create Free Account'
            )}
          </button>

        </form>

        {/* Footer info */}
        <div className="mt-6 text-center text-slate-600 text-[11px]">
          By continuing, you agree to our 256-bit encrypted authentication protocols.
        </div>

      </div>
    </div>
  );
}

export default AuthModal;
