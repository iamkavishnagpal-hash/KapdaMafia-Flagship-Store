'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { PublicReviews } from '@/lib/commerce/review-results';
import styles from './ProductReviews.module.css';

export default function ProductReviews({ productId, data }: { productId: string; data: PublicReviews }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [signIn, setSignIn] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !rating) return;
    setBusy(true); setMessage(''); setSignIn(false);
    try {
      const response = await fetch('/api/commerce/reviews', { method: 'POST',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId, rating, text: body }) });
      const result = await response.json();
      if (!response.ok) { setSignIn(response.status === 401); setMessage(result.error || 'Unable to submit review.'); return; }
      if (result.status !== 'pending') throw Error('Unexpected response');
      setSubmitted(true); setOpen(false); setMessage('Review submitted for moderation.');
    } catch { setMessage('Unable to submit your review. Please try again.'); }
    finally { setBusy(false); }
  }
  return <section className={styles.section} aria-labelledby="reviews-title">
    <div className={styles.heading}><div><p>VERIFIED PURCHASES</p><h2 id="reviews-title">Customer reviews</h2></div>
      {!submitted && <button type="button" aria-expanded={open} onClick={() => { setOpen(!open); setMessage(''); }}> {open ? 'Close review form' : 'Write a review'} </button>}</div>
    {data.count > 0 ? <><p className={styles.rating}>{data.average} / 5 · {data.count} {data.count === 1 ? 'review' : 'reviews'}</p>
      <div className={styles.list}>{data.reviews.map((review, index) => <article key={index}>
        <strong>{review.rating} / 5 · Verified purchase</strong><p>{review.body}</p>
        <time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</time>
      </article>)}</div></> : <p>No published reviews yet.</p>}
    {open && <form className={styles.form} onSubmit={submit}>
      <fieldset><legend>Your rating</legend><div className={styles.ratings}>{[1,2,3,4,5].map(n =>
        <label key={n}><input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} required />{n}</label>)}</div></fieldset>
      <label>Review<textarea value={body} onChange={e => setBody(e.target.value)} minLength={20} maxLength={2000} required rows={4} /></label>
      <p>Reviews are available for linked, delivered purchases and are moderated before publication.</p>
      <button disabled={busy || !rating}>{busy ? 'Submitting…' : 'Submit review'}</button>
    </form>}
    {message && <p role="status">{message} {signIn && <Link href="/account">Sign in ↗</Link>}</p>}
  </section>;
}
