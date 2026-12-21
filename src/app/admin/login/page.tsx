'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ShieldCheck, LoaderCircle } from 'lucide-react';

/**
 * The owner's way in. Deliberately unlinked from anywhere in the product — no
 * nav entry, no footer link — and it never mentions Google sign-in, because the
 * admin account isn't a user account.
 */
export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const { error: message } = await res.json().catch(() => ({ error: '' }));
        setError(message || 'Invalid credentials');
        setPassword('');
        return;
      }
      // Replace so the back button can't land on the login form post-auth.
      router.replace('/admin');
      router.refresh();
    } catch {
      setError('Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-xl border border-border bg-card p-8 space-y-5 shadow-(--lp-shadow)"
      >
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-11 h-11 rounded-lg bg-(--lp-accent)/10 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-(--lp-accent)" />
          </div>
          <h1 className="mt-2 text-xl font-semibold">Pickbid Owner Console</h1>
          <p className="text-sm text-muted-foreground">Restricted access. Authorised operator only.</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="email" className="text-sm font-medium">
            Email
          </Label>
          <Input
            id="email" name="email" type="email" autoComplete="username" required
            value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-10 rounded-lg border-border bg-background"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password" className="text-sm font-medium">
            Password
          </Label>
          <Input
            id="password" name="password" type="password" autoComplete="current-password" required
            value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="h-10 rounded-lg border-border bg-background"
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-500 dark:text-red-400 text-center">{error}</p>
        )}

        <Button
          type="submit" disabled={loading || !email || !password}
          className="w-full h-10 rounded-lg bg-(--lp-cta) text-(--lp-cta-fg) font-semibold hover:bg-(--lp-cta) hover:opacity-90"
        >
          {loading && <LoaderCircle className="w-4 h-4 mr-2 animate-spin" />}
          {loading ? 'Verifying…' : 'Sign in'}
        </Button>
      </form>
    </div>
  );
}
