'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { Product } from '@/types/ecommerce';
import { useCart } from '@/context/CartContext';

export default function ProductDetail({ product }: { product: Product }) {
  const { addToCart } = useCart();
  const [colorIndex, setColorIndex] = useState(0);
  const [size, setSize] = useState('');
  const [imageIndex, setImageIndex] = useState(0);
  const variant = product.variants[colorIndex];
  const selected = variant.sizes.find(s => s.size === size);
  const image = variant.images[imageIndex] || variant.images[0];
  const price = selected?.price ?? product.price;
  const add = () => {
    if (!selected || selected.stock < 1) return;
    addToCart({ productId: product.id, variantId: selected.variantId, name: product.name, price,
      image: image.url, size, category: product.category, storeWorld: product.storeWorld || 'clothing' });
  };
  return <main className="min-h-screen bg-[#080808] py-12 text-[#f3f0e8] sm:py-20">
    <div className="mx-auto max-w-7xl px-4 sm:px-8">
      <nav aria-label="Breadcrumb" className="mb-8 text-xs uppercase tracking-widest text-[#aaa]">
        <Link href="/" className="hover:text-white">Home</Link> / <Link href="/shop" className="hover:text-white">Shop</Link> / {product.name}
      </nav>
      <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <section aria-label="Product photographs">
          <div className="aspect-[4/5] overflow-hidden bg-[#171717]"><img src={image.url} alt={image.alt} className="h-full w-full object-contain" /></div>
          <div className="mt-3 flex flex-wrap gap-2">{variant.images.map((m, i) => <button key={m.id} type="button" aria-label={`Show ${m.view} photograph`} aria-pressed={i === imageIndex} onClick={() => setImageIndex(i)} className={`h-20 w-16 border ${i === imageIndex ? 'border-white' : 'border-[#444]'}`}><img src={m.url} alt="" className="h-full w-full object-cover" /></button>)}</div>
        </section>
        <section className="space-y-6">
          <div><p className="text-xs uppercase tracking-[.2em] text-[#c65959]">Kapda Mafia · {product.category}</p><h1 className="mt-3 text-4xl font-black uppercase tracking-tight sm:text-6xl">{product.name}</h1><p className="mt-3 text-xl">₹{price.toLocaleString('en-IN')}{!selected && product.variants.some(v => v.sizes.some(s => s.price !== product.price)) ? ' onwards' : ''}</p></div>
          <p className="text-[#c8c3b8]">{product.description}</p>
          <fieldset><legend className="mb-3 text-xs uppercase tracking-widest">Colour · {variant.colorName}</legend><div className="flex flex-wrap gap-2">{product.variants.map((v, i) => <button key={v.id} type="button" aria-pressed={i === colorIndex} onClick={() => { setColorIndex(i); setSize(''); setImageIndex(0); }} className={`border px-3 py-2 text-sm ${i === colorIndex ? 'border-white' : 'border-[#444]'}`}>{v.colorName}</button>)}</div></fieldset>
          <fieldset><legend className="mb-3 text-xs uppercase tracking-widest">Select size</legend><div className="flex flex-wrap gap-2">{variant.sizes.map(s => <button key={s.variantId || s.size} type="button" disabled={s.stock < 1} aria-pressed={size === s.size} onClick={() => setSize(s.size)} className={`min-h-11 min-w-11 border px-3 ${size === s.size ? 'border-white bg-white text-black' : 'border-[#444]'} disabled:opacity-35`}>{s.size}</button>)}</div></fieldset>
          <button type="button" disabled={!selected || selected.stock < 1} onClick={add} className="min-h-12 w-full bg-[#a5161f] px-5 py-3 font-bold uppercase tracking-widest disabled:cursor-not-allowed disabled:opacity-40">Add to bag</button>
          <div className="space-y-2 border-t border-[#333] pt-5 text-sm text-[#c8c3b8]"><p>Fit · {product.fit}</p>{product.gsm && <p>Fabric weight · {product.gsm} GSM</p>}{product.fabricDetails.map((d, i) => <p key={i}>{d}</p>)}{product.careInstructions.length > 0 && <><h2 className="pt-3 font-bold text-white">Care</h2>{product.careInstructions.map((d, i) => <p key={i}>{d}</p>)}</>}</div>
        </section>
      </div>
    </div>
  </main>;
}
