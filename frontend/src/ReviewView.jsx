import React, { useState, useEffect, useRef, useEffectEvent } from 'react';
import { MessageSquare, Star, ThumbsUp, Bug, Sparkles, Lightbulb, Plus, X, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from './config.js';

const TYPE_TAGS = [
  { id: 'ALL', label: 'All Reviews' },
  { id: 'FAULT', label: '🐛 Website Faults & Bugs' },
  { id: 'POSITIVE', label: '⭐ Good Feedback & Praise' },
  { id: 'SUGGESTION', label: '💡 Feature Suggestions' }
];

function ReviewView({ user, token, onOpenAuth, showToast }) {
  const [selectedType, setSelectedType] = useState('ALL');
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState({ totalCount: 0, faultCount: 0, positiveCount: 0, suggestionCount: 0, avgRating: 0 });
  const [loading, setLoading] = useState(false);

  // Submit Modal State
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [subType, setSubType] = useState('POSITIVE');
  const [subRating, setSubRating] = useState(5);
  const [subTitle, setSubTitle] = useState('');
  const [subComment, setSubComment] = useState('');
  const [subLoading, setSubLoading] = useState(false);

  const request = useRef(null);

  const fetchReviews = async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedType !== 'ALL') params.append('type', selectedType);

      const res = await axios.get(`${API_BASE_URL}/api/reviews?${params.toString()}`, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setReviews(res.data.reviews || []);
      if (res.data.stats) setStats(res.data.stats);
    } catch (err) {
      if (!controller.signal.aborted) console.error("Error fetching reviews:", err);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const refresh = useEffectEvent(fetchReviews);
  useEffect(() => {
    const timer = setTimeout(refresh, 200);
    return () => {
      clearTimeout(timer);
      request.current?.abort();
    };
  }, [selectedType]);

  const handleUpvote = async (reviewId) => {
    try {
      const res = await axios.post(`${API_BASE_URL}/api/reviews/${reviewId}/upvote`);
      if (res.data) {
        setReviews(prev => prev.map(r => r._id === reviewId ? { ...r, upvotes: res.data.upvotes } : r));
        showToast('Upvoted feedback! 👍');
      }
    } catch (err) {
      console.error("Upvote error:", err);
    }
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    if (!user || !token) {
      setIsSubmitOpen(false);
      onOpenAuth();
      return;
    }

    if (!subTitle.trim() || !subComment.trim()) {
      showToast('Please provide a title and detailed comment.');
      return;
    }

    setSubLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.post(
        `${API_BASE_URL}/api/reviews`,
        {
          type: subType,
          rating: subRating,
          title: subTitle,
          comment: subComment
        },
        { headers }
      );

      if (res.data) {
        showToast('Feedback submitted! Thank you for helping us improve ❤️');
        setIsSubmitOpen(false);
        setSubTitle('');
        setSubComment('');
        fetchReviews();
      }
    } catch (err) {
      console.error("Submit feedback error:", err);
      showToast(err.response?.data?.error || 'Failed to submit feedback.');
    } finally {
      setSubLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-violet-50 via-white to-indigo-50 p-6 md:p-10 border border-violet-200">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-600/20 text-violet-700 text-xs font-extrabold uppercase border border-violet-600/30 mb-3">
            <MessageSquare size={14} /> Community Reviews & Website Feedback
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-slate-950 tracking-tight leading-tight mb-2">
            Share Your Experience & Report Website Issues
          </h1>
          <p className="text-slate-600 text-sm">
            Help us improve our distributed scraper platform by giving positive feedback, reporting website faults/bugs, or suggesting new features.
          </p>
        </div>
      </div>

      {/* Stats Summary & Submit Button Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Rating Score Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Community Rating</div>
            <div className="text-2xl font-bold text-slate-950 flex items-center gap-1.5 mt-0.5">
              <span>{stats.avgRating || '—'}</span>
              <div className="flex text-violet-700">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} size={14} className="fill-violet-500 text-violet-700" />
                ))}
              </div>
            </div>
          </div>
          <span className="text-xs text-slate-600 font-bold">{stats.totalCount} Reviews</span>
        </div>

        {/* Good Feedback Stats */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Good Feedback</div>
            <div className="text-2xl font-bold text-emerald-700 mt-0.5">{stats.positiveCount}</div>
          </div>
          <Sparkles size={24} className="text-emerald-700 opacity-60" />
        </div>

        {/* Website Faults Reported Stats */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Faults Reported</div>
            <div className="text-2xl font-bold text-violet-700 mt-0.5">{stats.faultCount}</div>
          </div>
          <Bug size={24} className="text-violet-700 opacity-60" />
        </div>

        {/* Submit Review CTA */}
        <button
          onClick={() => {
            if (!user) {
              onOpenAuth();
              return;
            }
            setIsSubmitOpen(true);
          }}
          className="bg-gradient-to-r from-violet-600 to-violet-700 hover:from-violet-500 hover:to-violet-600 text-white rounded-2xl p-5 font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-violet-100 transition-all"
        >
          <Plus size={20} />
          Submit Feedback / Report
        </button>

      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-4 rounded-2xl border border-slate-200">
        {TYPE_TAGS.map(t => (
          <button
            key={t.id}
            onClick={() => setSelectedType(t.id)}
            className={`text-xs px-4 py-2 rounded-xl font-bold transition-all ${
              selectedType === t.id
                ? 'bg-violet-600 text-white shadow-md shadow-violet-100'
                : 'bg-slate-50 text-slate-600 hover:text-slate-800 border border-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Reviews List */}
      <div className="space-y-4">
        {reviews.map((rev) => (
          <div
            key={rev._id}
            className="bg-white border border-slate-200 rounded-3xl p-6 hover:border-violet-200 transition-all space-y-4"
          >
            {/* Header: User Avatar, Type Pill, Upvote Button */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-violet-700 to-black border border-violet-500/40 flex items-center justify-center font-bold text-white text-sm shrink-0">
                  {rev.userName ? rev.userName.charAt(0).toUpperCase() : 'U'}
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-slate-950 flex items-center gap-2">
                    <span>{rev.userName}</span>
                    <span className="text-[10px] font-bold text-slate-600">
                      {new Date(rev.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </h4>

                  {/* Type Badge */}
                  <div className="mt-1 inline-flex">
                    {rev.type === 'FAULT' && (
                      <span className="text-[10px] font-extrabold uppercase bg-violet-600/20 text-violet-700 px-2.5 py-0.5 rounded-md border border-violet-600/30 flex items-center gap-1">
                        <Bug size={12} /> Website Fault Report
                      </span>
                    )}
                    {rev.type === 'POSITIVE' && (
                      <span className="text-[10px] font-extrabold uppercase bg-emerald-600/20 text-emerald-700 px-2.5 py-0.5 rounded-md border border-emerald-600/30 flex items-center gap-1">
                        <Sparkles size={12} /> Good Feedback
                      </span>
                    )}
                    {rev.type === 'SUGGESTION' && (
                      <span className="text-[10px] font-extrabold uppercase bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-md border border-slate-200 flex items-center gap-1">
                        <Lightbulb size={12} /> Feature Suggestion
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Rating & Upvote Button */}
              <div className="flex items-center gap-3 shrink-0">
                <div className="flex text-violet-700">
                  {[...Array(rev.rating)].map((_, i) => (
                    <Star key={i} size={14} className="fill-violet-500 text-violet-700" />
                  ))}
                </div>

                <button
                  onClick={() => handleUpvote(rev._id)}
                  className="bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5"
                >
                  <ThumbsUp size={14} className="text-violet-700" />
                  <span>Helpful ({rev.upvotes})</span>
                </button>
              </div>
            </div>

            {/* Title & Body */}
            <div>
              <h3 className="font-extrabold text-base text-slate-950 mb-1.5">{rev.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{rev.comment}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Empty State */}
      {!loading && reviews.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 border border-dashed border-slate-200 rounded-3xl bg-white">
          <MessageSquare size={48} className="text-slate-800 mb-3" />
          <h3 className="text-base font-bold text-slate-600 mb-1">No Reviews Found</h3>
          <p className="text-xs text-slate-600 max-w-sm text-center">
            Be the first to submit feedback or report a website issue using the button above!
          </p>
        </div>
      )}

      {/* Submit Feedback Modal */}
      {isSubmitOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl overflow-hidden">
            
            <button
              onClick={() => setIsSubmitOpen(false)}
              className="absolute top-5 right-5 text-slate-600 hover:text-slate-950 p-2 rounded-full hover:bg-slate-50"
            >
              <X size={20} />
            </button>

            <div className="mb-6">
              <span className="text-[10px] font-extrabold uppercase bg-violet-600/20 text-violet-700 px-2.5 py-1 rounded-md border border-violet-600/30">
                Community Feedback
              </span>
              <h3 className="text-xl font-bold text-slate-950 mt-2">Submit Website Feedback / Fault</h3>
              <p className="text-xs text-slate-600">Tell us what you love or what issue you encountered on our platform.</p>
            </div>

            <form onSubmit={handleSubmitFeedback} className="space-y-4">
              
              {/* Type Picker */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                  Feedback Type
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setSubType('POSITIVE')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                      subType === 'POSITIVE'
                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-700'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    ⭐ Good Feedback
                  </button>

                  <button
                    type="button"
                    onClick={() => setSubType('FAULT')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                      subType === 'FAULT'
                        ? 'bg-violet-600/20 border-violet-500 text-violet-700'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    🐛 Website Fault
                  </button>

                  <button
                    type="button"
                    onClick={() => setSubType('SUGGESTION')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                      subType === 'SUGGESTION'
                        ? 'bg-slate-100 border-slate-200 text-slate-950'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    💡 Suggestion
                  </button>
                </div>
              </div>

              {/* Star Rating */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                  Star Rating (1 to 5 Stars)
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setSubRating(star)}
                      className="p-1 text-violet-700 hover:scale-110 transition-transform"
                    >
                      <Star
                        size={24}
                        className={star <= subRating ? "fill-violet-500 text-violet-700" : "text-slate-700"}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  Subject / Summary Title
                </label>
                <input
                  type="text"
                  value={subTitle}
                  onChange={(e) => setSubTitle(e.target.value)}
                  placeholder="e.g. Saved ₹3,000 on laptop OR Scraping issue on Flipkart..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 px-4 text-slate-900 text-sm focus:outline-none focus:border-violet-500"
                />
              </div>

              {/* Detailed Description */}
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
                  Detailed Feedback / Fault Report
                </label>
                <textarea
                  rows={4}
                  value={subComment}
                  onChange={(e) => setSubComment(e.target.value)}
                  placeholder="Describe your feedback, what feature you loved, or exact steps to reproduce any website fault..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 px-4 text-slate-900 text-sm focus:outline-none focus:border-violet-500"
                />
              </div>

              <button
                type="submit"
                disabled={subLoading}
                className="w-full mt-2 bg-gradient-to-r from-violet-600 to-violet-700 hover:from-violet-500 hover:to-violet-600 text-white font-extrabold py-3.5 rounded-xl shadow-lg shadow-violet-100 transition-all flex items-center justify-center gap-2"
              >
                {subLoading ? <Loader2 size={18} className="animate-spin" /> : 'Publish Feedback'}
              </button>

            </form>

          </div>
        </div>
      )}

    </div>
  );
}

export default ReviewView;
