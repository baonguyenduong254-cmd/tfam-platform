'use client';

import { useId, useState, type FormEvent } from 'react';
import './newsletter-signup.css';

export default function NewsletterSignup({ source }: { source?: string }) {
  const emailId = useId();
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  async function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setMessage('');

    try {
      const response = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), source }),
      });
      if (response.status === 400) {
        setMessage('Enter a valid email address.');
        return;
      }
      if (response.status === 429) {
        setMessage('Too many signup attempts. Please try again later.');
        return;
      }
      if (!response.ok) throw new Error('Signup failed');
      const { alreadySubscribed } = (await response.json()) as { alreadySubscribed?: boolean };
      setMessage(alreadySubscribed ? 'This email is already subscribed.' : 'You’re subscribed to Release Dispatches.');
      setEmail('');
    } catch {
      setMessage('Could not subscribe. Please try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="newsletter-signup" aria-labelledby={`${emailId}-heading`}>
      <h2 id={`${emailId}-heading`}>Release Dispatches</h2>
      <p>Receive one quiet note when the next chapter publishes.</p>
      <form onSubmit={subscribe}>
        <label htmlFor={emailId}>Email address</label>
        <div className="newsletter-signup-fields">
          <input id={emailId} name="email" type="email" autoComplete="email" maxLength={254}
            required readOnly={pending} value={email} onChange={event => setEmail(event.target.value)} />
          <button type="submit" disabled={pending}>{pending ? 'Subscribing…' : 'Subscribe'}</button>
        </div>
      </form>
      <p className="newsletter-signup-status" role="status">{message}</p>
    </section>
  );
}
