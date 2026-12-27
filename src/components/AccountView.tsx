'use client';
import { useCallback, useEffect, useState } from 'react';
import { accountRequest, flushWishlist, replaceWishlist, wishlistIds, wishlistOwner } from '@/lib/commerce/wishlist';
import styles from './Journey.module.css';
import Link from 'next/link';
import AccountOrderDetails from './AccountOrderDetails';
type Session = { signedIn: boolean; id?: string; email?: string; signup?: boolean };
export type Address = { name: string; phone: string; line1: string; city: string; state: string; pincode: string };
type Account = { name: string; size: string; wishlist: string[]; addresses: { id: string; label: string; address: Address }[];
  nextOrders?: { beforeTime: string; beforeId: string } | null;
  orders: { id: string; status: string; createdAt: string; total: number; items: { title: string; quantity: number }[] }[] };
async function sessionRequest(action: string, data: Record<string,string> = {}) {
  const response = await fetch('/api/account/session', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...data }) });
  const result = await response.json();
  if (!response.ok && response.status !== 503) throw Error(result.error || 'Sign-in unavailable');
  return result as Session & { enabled?: boolean; message?: string };
}
export default function AccountView() {
  const [session, setSession] = useState<Session | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const sync = useCallback(async (user: Session) => {
    if (!user.id) return;
    const owner = wishlistOwner();
    await flushWishlist(user.id);
    const data = await accountRequest(owner && owner !== user.id ? 'read' : owner ? 'read' : 'wishlist_merge',
      owner ? {} : wishlistIds(), user.id) as Account;
    setAccount(data); replaceWishlist(data.wishlist, user.id);
  }, []);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      sessionRequest('session').then(async user => {
        if (!active) return;
        if (user.enabled === false) { setEnabled(false); return; }
        setSession(user);
        if (user.signedIn) await sync(user);
      }).catch(() => { if (active) setMessage('Account services are unavailable. Please try again.'); });
    });
    return () => { active = false; };
  }, [sync]);
  async function act(action: string, data: Record<string,string> = {}) {
    setBusy(true); setMessage('');
    try {
      const result = await sessionRequest(action, data);
      if (action === 'logout') { replaceWishlist([], null); setAccount(null); setSession({ signedIn: false, signup: session?.signup }); }
      else if (action === 'signup') setMessage(result.message || 'Check your email for confirmation.');
      else { setSession(result); if (result.signedIn) await sync(result); }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Account unavailable.'); }
    finally { setBusy(false); }
  }
  async function update(action: string, data: unknown) {
    if (!session?.id) return;
    setBusy(true); setMessage('');
    try {
      await flushWishlist(session.id);
      const result = await accountRequest(action, data, session.id) as Account;
      setAccount(result); replaceWishlist(result.wishlist, session.id); setMessage('Account updated.');
    } catch { setMessage('Unable to update your account. Check your session and try again.'); }
    finally { setBusy(false); }
  }
  async function moreOrders() {
    if (!session?.id || !account?.nextOrders) return;
    setBusy(true);
    try {
      const page = await accountRequest('orders_page', account.nextOrders, session.id) as { orders: Account['orders']; next: Account['nextOrders'] };
      setAccount(current => current ? { ...current, orders: [...current.orders, ...page.orders], nextOrders: page.next } : current);
    } catch { setMessage('Unable to load earlier orders. Please try again.'); }
    finally { setBusy(false); }
  }
  const values = (form: HTMLFormElement) => Object.fromEntries(new FormData(form).entries()) as Record<string,string>;
  return <div className={styles.wrap}><p className={styles.kicker}>KAPDA MAFIA × SHOES MAFIA / ACCOUNT</p><h1>Your account</h1>
    {message && <p role="status">{message}</p>}
    {!enabled ? <section className={styles.panel}><h2>Account unavailable</h2><p>Customer sign-in is not configured yet. You can still shop as a guest.</p><Link className={styles.button} href="/collection">Explore collection</Link></section> :
    !session ? <p role="status">Checking your session…</p> : !session.signedIn ?
      <form className={styles.form} onSubmit={e => { e.preventDefault(); void act('login',values(e.currentTarget)); }}>
        <h2>Sign in</h2><label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={128} /></label>
        <button className={styles.button} disabled={busy}>Sign in</button>
        {session.signup && <button type="button" className={styles.secondary} disabled={busy} onClick={e => {
          const form = e.currentTarget.form; if (form?.reportValidity()) void act('signup',values(form));
        }}>Create account</button>}
      </form> :
      <>
        <p>Signed in as {session.email}</p>
        <Link className={styles.secondary} href="/cart">Return to bag ↗</Link>
        <button className={styles.secondary} disabled={busy} onClick={() => void act('logout')}>Sign out</button>
        {!account ? <button className={styles.button} disabled={busy} onClick={() => { setBusy(true); void sync(session).catch(() => setMessage('Unable to sync your account.')).finally(() => setBusy(false)); }}>Sync account</button> :
        <div className={styles.accountGrid}>
          <form className={styles.form} onSubmit={e => { e.preventDefault(); void update('profile',values(e.currentTarget)); }}>
            <h2>Profile & fit</h2><label>Display name<input name="name" defaultValue={account.name} maxLength={100} /></label>
            <label>Preferred size<input name="size" defaultValue={account.size} maxLength={40} /></label>
            <button className={styles.button} disabled={busy}>Save profile</button>
          </form>
          <section className={styles.panel}><h2>Wishlist</h2><p>{account.wishlist.length} saved pieces</p><Link className={styles.secondary} href="/wishlist">View wishlist ↗</Link></section>
          <section className={styles.panel}><h2>Order history</h2>
            {account.orders.length ? account.orders.map(o => <article key={o.id} className={styles.item}><div>
              <h3>{o.id}</h3><p>{o.status} · ₹{(o.total / 100).toLocaleString('en-IN')}</p>
              {o.items.map((i,n) => <p key={n}>{i.title} × {i.quantity}</p>)}
              <AccountOrderDetails orderId={o.id} /></div></article>) : <p>No linked orders yet.</p>}
            {account.nextOrders && <button className={styles.secondary} disabled={busy} onClick={() => void moreOrders()}>Load earlier orders</button>}
            <form className={styles.form} onSubmit={e => { e.preventDefault(); void update('claim_order',values(e.currentTarget)); }}>
              <label>Order ID<input name="orderId" required /></label>
              <label>Private tracking reference<input name="trackingToken" type="password" autoComplete="off" required /></label>
              <button className={styles.button} disabled={busy}>Link guest order</button>
            </form>
          </section>
          <section className={styles.panel}><h2>Saved addresses</h2>
            {account.addresses.map(a => <article key={a.id} className={styles.item}><div><h3>{a.label}</h3>
              <p>{a.address.name}, {a.address.line1}, {a.address.city}, {a.address.state} {a.address.pincode}</p>
              <button className={styles.secondary} disabled={busy} onClick={() => void update('address_delete',{id:a.id})}>Remove address</button>
            </div></article>)}
            <form className={styles.form} onSubmit={e => { e.preventDefault(); const v=values(e.currentTarget);
              const { label, ...address }=v; void update('address_add',{label,address}); }}>
              {([['label','Address label'],['name','Full name'],['phone','Phone number'],['line1','Street address'],['city','City'],['state','State'],['pincode','PIN code']] as const)
                .map(([key,label]) => <label key={key}>{label}<input name={key} required maxLength={key === 'label' ? 60 : 200}
                  pattern={key === 'pincode' ? '[1-9][0-9]{5}' : undefined} /></label>)}
              <button className={styles.button} disabled={busy}>Save address</button>
            </form>
          </section>
        </div>}
      </>}
  </div>;
}
