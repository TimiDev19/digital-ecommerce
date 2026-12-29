'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { supabaseBrowser } from '@/lib/supabase/browser';
import { siteUrl } from '@/lib/site-url';
import './account.css';
const accountSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(8, 'Use at least 8 characters.'),
});
type AccountFields = z.infer<typeof accountSchema>;
export default function Account() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [message, setMessage] = useState('');
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AccountFields>();
  async function submit(values: AccountFields) {
    setMessage('');
    const parsed = accountSchema.safeParse(values);
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message || 'Check your details.');
      return;
    }
    try {
      const supabase = supabaseBrowser();
      const result =
        mode === 'login'
          ? await supabase.auth.signInWithPassword(parsed.data)
          : await supabase.auth.signUp({
              email: parsed.data.email,
              password: parsed.data.password,
              options: { emailRedirectTo: siteUrl('/account') },
            });
      if (result.error) throw result.error;
      const signedIn = Boolean(result.data.session);
      setMessage(
        mode === 'login'
          ? 'Welcome back.'
          : signedIn
            ? 'Account created.'
            : 'Check your email to confirm your account.',
      );
      if (signedIn) {
        const redirectTo = new URLSearchParams(window.location.search).get('redirect');
        router.push(
          redirectTo === '/cart' ? '/cart' : redirectTo === '/account/orders' ? '/account/orders' : '/account/library',
        );
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Account service is not configured.');
    }
  }
  return (
    <main className="account-page">
      <section className="account-card">
        <span className="eyebrow">Your StephGifts account</span>
        <h1>{mode === 'login' ? 'Welcome back.' : 'Make a little space.'}</h1>
        <p>Sign in to find the things you’ve picked up along the way.</p>
        <form onSubmit={handleSubmit(submit)} noValidate>
          <label>
            Email address
            <input type="email" autoComplete="email" placeholder="you@somewhere.com" {...register('email')} />
            {errors.email && <small>{errors.email.message}</small>}
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="At least 8 characters"
              {...register('password')}
            />
            {errors.password && <small>{errors.password.message}</small>}
          </label>
          <button className="button dark" disabled={isSubmitting}>
            {isSubmitting ? 'One moment…' : mode === 'login' ? 'Sign in' : 'Create account'} <span>→</span>
          </button>
        </form>
        {message && (
          <div role="status" className="account-message">
            {message}
          </div>
        )}
        <button
          className="switch-mode"
          onClick={() => {
            setMode(mode === 'login' ? 'signup' : 'login');
            setMessage('');
          }}
        >
          {mode === 'login' ? 'New around here? Create an account' : 'Already have an account? Sign in'}
        </button>
        <a className="forgot-link" href="/account/reset">
          Forgot your password?
        </a>
      </section>
    </main>
  );
}
