import { useState, useContext } from 'react';
import { api } from '../../api.js';
import { AuthContext } from '../../context/AuthContext.jsx';

export default function ReviewForm({ movieId, onSuccess }) {
  const { user } = useContext(AuthContext);
  const [comment, setComment] = useState('');
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  if (!user) return null;

  async function submit(event) {
    event.preventDefault();
    if (!comment.trim() || saving) return;
    setFeedback('');
    setSaving(true);
    try {
      await api.post(`reviews/${movieId}`, { comment: comment.trim(), rating },
        { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
      setComment('');
      setRating(5);
      setFeedback('Review posted.');
      onSuccess?.();
    } catch {
      setFeedback('Couldn’t post your review. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="movie-review-form">
      <label htmlFor="movie-review-comment">Your review</label>
      <textarea id="movie-review-comment" rows="3" value={comment} maxLength={1000} required
        onChange={(event) => setComment(event.target.value)} />
      <div>
        <label htmlFor="movie-review-rating">Rating out of 5</label>
        <select id="movie-review-rating" value={rating} onChange={(event) => setRating(Number(event.target.value))}>
          {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        <button disabled={saving || !comment.trim()} className="movie-action movie-action-primary" type="submit">
          {saving ? 'Posting…' : 'Post review'}
        </button>
      </div>
      {feedback && <p role="status">{feedback}</p>}
    </form>
  );
}
