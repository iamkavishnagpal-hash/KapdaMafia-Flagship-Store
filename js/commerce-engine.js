/* ==========================================================================
   KAPDA MAFIA — LUXURY E-COMMERCE & CLIENT EXPERIENCE ENGINE
   Multi-Currency • Trunk Drawer • Checkout • Custom Cursor • Loupe
   ========================================================================== */

(function initCommerceEngine() {
  // ── Currency Exchange Rates (Base: INR) ──
  const CURRENCIES = {
    INR: { symbol: '₹', rate: 1.0, format: (n) => '₹' + n.toLocaleString('en-IN') },
    USD: { symbol: '$', rate: 0.0118, format: (n) => '$' + Math.round(n * 0.0118).toLocaleString('en-US') },
    EUR: { symbol: '€', rate: 0.0112, format: (n) => '€' + Math.round(n * 0.0112).toLocaleString('en-EU') },
    GBP: { symbol: '£', rate: 0.0094, format: (n) => '£' + Math.round(n * 0.0094).toLocaleString('en-GB') },
    JPY: { symbol: '¥', rate: 1.82, format: (n) => '¥' + Math.round(n * 1.82).toLocaleString('ja-JP') }
  };

  let activeCurrency = 'INR';

  // ── Product Catalog Matrix ──
  const PRODUCTS = [
    {
      id: 'km-01',
      key: 'trench',
      category: 'outerwear',
      genre: 'ARCHITECTURAL OUTERWEAR // SYNDICATE DROP',
      name: 'Architectural Tactical Trench',
      priceINR: 24500,
      origINR: 32000,
      badge: 'LIMITED TO 50',
      badgeClass: 'limited',
      stock: 'Only 4 pieces remaining',
      specs: 'Japanese raw matte wool (620 GSM) • Crimson silk contrast lapel • Fidlock magnetic buckle • Weather-sealed seams',
      sizes: ['S', 'M', 'L', 'XL']
    },
    {
      id: 'km-02',
      key: 'kimono',
      category: 'tailoring',
      genre: 'HAUTE TAILORING // MILAN RUNWAY',
      name: 'Kimono Tactical Drop Blazer',
      priceINR: 18900,
      origINR: 26000,
      badge: 'RUNWAY EDITION',
      badgeClass: '',
      stock: 'Bespoke atelier batch',
      specs: 'Midnight black technical cashmere • Drop-shoulder structure • Hand-forged palladium clasps • Inner holster sling',
      sizes: ['S', 'M', 'L', 'XL']
    },
    {
      id: 'km-03',
      key: 'hoodie',
      category: 'outerwear',
      genre: 'HEAVYWEIGHT STREETWEAR // TOKYO SYNDICATE',
      name: '500-GSM Raw Oversized Hoodie',
      priceINR: 9800,
      origINR: 14500,
      badge: 'HOT / RESTOCKED',
      badgeClass: 'limited',
      stock: 'High demand — ships in 24h',
      specs: '500 GSM loopback French terry • Dual-ply architectural hood • Raw edge cuffs • Gunmetal eyelets',
      sizes: ['S', 'M', 'L', 'XL', 'XXL']
    },
    {
      id: 'km-04',
      key: 'cargo',
      category: 'denim',
      genre: 'CONSTRUCTED DENIM // ATELIER CUT',
      name: 'Raw Pleated Wide-Leg Cargo Trouser',
      priceINR: 14200,
      origINR: 19000,
      badge: 'JAPANESE SELVEDGE',
      badgeClass: '',
      stock: 'Pre-washed raw rigid drape',
      specs: '14.5oz Okayama selvedge denim • 3D origami cargo pockets • Matte black hardware • Triple-needle stitch',
      sizes: ['30', '32', '34', '36']
    },
    {
      id: 'km-05',
      key: 'jewelry',
      category: 'metals',
      genre: 'BRUTALIST HARDWARE // COUTURE METALS',
      name: 'Titanium & Sterling Syndicate Chain',
      priceINR: 11500,
      origINR: 16000,
      badge: 'SOLID .925 & TITANIUM',
      badgeClass: 'limited',
      stock: 'Hand-numbered edition',
      specs: 'Solid .925 Sterling Silver & Grade 5 Titanium • Chiseled link geometry • Micro-engraved insignia • 55cm drop',
      sizes: ['ONE SIZE']
    },
    {
      id: 'km-06',
      key: 'bomber',
      category: 'outerwear',
      genre: 'TACTICAL SHELL // PARIS CAMPAIGN',
      name: 'Obsidian Technical Flight Bomber',
      priceINR: 21000,
      origINR: 28500,
      badge: 'ARCHIVE CLASSIC',
      badgeClass: '',
      stock: 'Thermal insulated',
      specs: 'Ballistic flight nylon twill • Primaloft Gold thermal core • Ribbed storm cuffs • Modular zip utility sleeve',
      sizes: ['S', 'M', 'L', 'XL']
    }
  ];

  // ── Trunk Drawer (Cart) State ──
  let trunkItems = [
    {
      product: PRODUCTS[0],
      size: 'L',
      qty: 1
    }
  ];

  let appliedDiscount = 0; // percentage
  let promoCodeApplied = '';

  // ── Toast Notification Helper ──
  function showToast(message) {
    let toast = document.getElementById('km-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'km-toast';
      toast.className = 'km-toast';
      toast.innerHTML = `<span class="toast-dot"></span><span id="toast-msg"></span>`;
      document.body.appendChild(toast);
    }
    document.getElementById('toast-msg').textContent = message;
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
    }, 3200);
  }

  // ── Currency Conversion Formatter ──
  function formatMoney(amountINR) {
    const cur = CURRENCIES[activeCurrency] || CURRENCIES.INR;
    return cur.format(amountINR);
  }

  function updateAllPricesInDOM() {
    document.querySelectorAll('[data-price-inr]').forEach(el => {
      const inr = parseFloat(el.dataset.priceInr);
      el.textContent = formatMoney(inr);
    });
    renderTrunkDrawer();
  }

  // ── Render Products Catalog ──
  function renderCatalog(filter = 'all') {
    const grid = document.getElementById('products-grid');
    if (!grid) return;

    const list = filter === 'all' ? PRODUCTS : PRODUCTS.filter(p => p.category === filter);

    grid.innerHTML = list.map(prod => {
      // Find asset src
      let imgSrc = `assets/images/${prod.key}.jpg`;
      if (window.KAPDA_ASSETS && window.KAPDA_ASSETS[prod.key]) {
        imgSrc = window.KAPDA_ASSETS[prod.key];
      }

      return `
        <article class="km-product-card" data-product-id="${prod.id}">
          <div class="product-image-container">
            <img class="product-image" src="${imgSrc}" alt="${prod.name}" loading="lazy" />
            <span class="card-badge-tag ${prod.badgeClass}">${prod.badge}</span>
            <div class="card-quick-actions">
              <button class="btn-card-quickadd" data-add-id="${prod.id}">+ Add To Trunk</button>
              <button class="btn-card-inspect" data-inspect-id="${prod.id}" aria-label="Inspect ${prod.name}">Inspect ↗</button>
            </div>
          </div>
          <div class="product-meta-block">
            <span class="product-genre">${prod.genre}</span>
            <h3 class="product-title">${prod.name}</h3>
            <div class="product-price-row">
              <div>
                <span class="price-current" data-price-inr="${prod.priceINR}">${formatMoney(prod.priceINR)}</span>
                <span class="price-original" data-price-inr="${prod.origINR}">${formatMoney(prod.origINR)}</span>
              </div>
              <span class="stock-indicator">${prod.stock}</span>
            </div>
            <div class="size-selector-pills">
              ${prod.sizes.map((s, idx) => `
                <button class="size-pill ${idx === 1 || s === 'ONE SIZE' ? 'active' : ''}" data-size="${s}">${s}</button>
              `).join('')}
            </div>
          </div>
        </article>
      `;
    }).join('');

    // Attach Event Listeners to rendered cards
    grid.querySelectorAll('.size-pill').forEach(pill => {
      pill.addEventListener('click', (e) => {
        const parent = e.target.closest('.size-selector-pills');
        parent.querySelectorAll('.size-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        if (window.KAPDA_AUDIO) window.KAPDA_AUDIO.click(1100);
      });
    });

    grid.querySelectorAll('.btn-card-quickadd').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = btn.dataset.addId;
        const card = btn.closest('.km-product-card');
        const activeSizePill = card.querySelector('.size-pill.active');
        const size = activeSizePill ? activeSizePill.dataset.size : 'M';
        addToTrunk(id, size);
      });
    });

    grid.querySelectorAll('.btn-card-inspect').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.inspectId;
        openInspectModal(id);
      });
    });
  }

  // ── Trunk Drawer Operations ──
  function addToTrunk(productId, size) {
    const prod = PRODUCTS.find(p => p.id === productId);
    if (!prod) return;

    const existing = trunkItems.find(item => item.product.id === productId && item.size === size);
    if (existing) {
      existing.qty += 1;
    } else {
      trunkItems.push({
        product: prod,
        size: size,
        qty: 1
      });
    }

    renderTrunkDrawer();
    openTrunkDrawer();
    showToast(`Added ${prod.name} (${size}) to trunk.`);
    if (window.KAPDA_AUDIO) window.KAPDA_AUDIO.click(650);
  }

  function removeFromTrunk(index) {
    trunkItems.splice(index, 1);
    renderTrunkDrawer();
    showToast('Item removed from trunk.');
    if (window.KAPDA_AUDIO) window.KAPDA_AUDIO.click(500);
  }

  function renderTrunkDrawer() {
    const body = document.getElementById('trunk-items-body');
    const badge = document.getElementById('trunk-nav-badge');
    const countLabel = document.getElementById('trunk-count-label');
    const subtotalEl = document.getElementById('trunk-subtotal');
    const discountRow = document.getElementById('trunk-discount-row');
    const discountEl = document.getElementById('trunk-discount-val');
    const totalEl = document.getElementById('trunk-total');
    const progressFill = document.getElementById('shipping-progress-fill');
    const progressText = document.getElementById('shipping-progress-text');

    const totalCount = trunkItems.reduce((acc, it) => acc + it.qty, 0);
    if (badge) badge.textContent = totalCount;
    if (countLabel) countLabel.textContent = `[${totalCount} ACQUISITIONS]`;

    let subtotalINR = trunkItems.reduce((acc, it) => acc + (it.product.priceINR * it.qty), 0);

    // Shipping threshold (Complimentary express over ₹15,000)
    const threshold = 15000;
    if (progressFill && progressText) {
      if (subtotalINR >= threshold) {
        progressFill.style.width = '100%';
        progressText.textContent = 'COMPLIMENTARY WHITE-GLOVE AIR COURIER UNLOCKED';
      } else {
        const pct = Math.min(100, Math.round((subtotalINR / threshold) * 100));
        progressFill.style.width = `${pct}%`;
        const diff = threshold - subtotalINR;
        progressText.textContent = `ADD ${formatMoney(diff)} MORE FOR COMPLIMENTARY WHITE-GLOVE COURIER`;
      }
    }

    if (body) {
      if (trunkItems.length === 0) {
        body.innerHTML = `
          <div style="text-align: center; padding: 48px 0; color: #666;">
            <div style="font-size: 32px; margin-bottom: 12px;">◻</div>
            <p style="font-family: var(--km-font-mono); font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase;">
              Your Syndicate Trunk is empty.<br>Acquire from Collection 01.
            </p>
          </div>
        `;
      } else {
        body.innerHTML = trunkItems.map((item, idx) => {
          let imgSrc = `assets/images/${item.product.key}.jpg`;
          if (window.KAPDA_ASSETS && window.KAPDA_ASSETS[item.product.key]) {
            imgSrc = window.KAPDA_ASSETS[item.product.key];
          }

          return `
            <div class="trunk-item">
              <img class="trunk-item-thumb" src="${imgSrc}" alt="${item.product.name}" />
              <div class="trunk-item-details">
                <span class="trunk-item-name">${item.product.name}</span>
                <span class="trunk-item-size">SIZE: ${item.size} • QTY: ${item.qty}</span>
                <span class="trunk-item-price">${formatMoney(item.product.priceINR * item.qty)}</span>
                <button class="trunk-item-remove" data-remove-index="${idx}">[Remove]</button>
              </div>
            </div>
          `;
        }).join('');

        body.querySelectorAll('.trunk-item-remove').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.removeIndex, 10);
            removeFromTrunk(idx);
          });
        });
      }
    }

    const discountAmount = subtotalINR * (appliedDiscount / 100);
    const finalTotalINR = Math.max(0, subtotalINR - discountAmount);

    if (subtotalEl) subtotalEl.textContent = formatMoney(subtotalINR);
    if (discountRow) {
      if (appliedDiscount > 0) {
        discountRow.style.display = 'flex';
        discountEl.textContent = `-${formatMoney(discountAmount)} (${appliedDiscount}% OFF)`;
      } else {
        discountRow.style.display = 'none';
      }
    }
    if (totalEl) totalEl.textContent = formatMoney(finalTotalINR);
  }

  function openTrunkDrawer() {
    const backdrop = document.getElementById('trunk-drawer-backdrop');
    if (backdrop) backdrop.classList.add('open');
  }

  function closeTrunkDrawer() {
    const backdrop = document.getElementById('trunk-drawer-backdrop');
    if (backdrop) backdrop.classList.remove('open');
  }

  // ── Promo Code Handler ──
  function applyPromo(code) {
    const clean = code.trim().toUpperCase();
    if (clean === 'MAFIA10' || clean === 'GENZ10' || clean === 'SYNDICATE') {
      appliedDiscount = 10;
      promoCodeApplied = clean;
      renderTrunkDrawer();
      showToast(`Promo ${clean} applied! 10% privilege discount unlocked.`);
      if (window.KAPDA_AUDIO) window.KAPDA_AUDIO.click(900);
    } else {
      showToast('Invalid syndicate code. Use MAFIA10.');
    }
  }

  // ── Inspect Modal ──
  function openInspectModal(productId) {
    const prod = PRODUCTS.find(p => p.id === productId);
    if (!prod) return;

    let imgSrc = `assets/images/${prod.key}.jpg`;
    if (window.KAPDA_ASSETS && window.KAPDA_ASSETS[prod.key]) {
      imgSrc = window.KAPDA_ASSETS[prod.key];
    }

    const modal = document.getElementById('km-inspect-modal');
    const content = document.getElementById('inspect-modal-body');
    if (!modal || !content) return;

    content.innerHTML = `
      <div class="inspect-modal-grid">
        <div style="aspect-ratio: 3/4; background: #000; overflow: hidden; border: 1px solid var(--km-border);">
          <img src="${imgSrc}" alt="${prod.name}" style="width: 100%; height: 100%; object-fit: cover;" />
        </div>
        <div style="display: flex; flex-direction: column;">
          <span style="font-family: var(--km-font-mono); font-size: 10px; color: var(--km-accent-red); letter-spacing: 0.15em; text-transform: uppercase;">${prod.genre}</span>
          <h2 style="font-size: 22px; font-weight: 800; text-transform: uppercase; margin: 8px 0 14px; line-height: 1.1;">${prod.name}</h2>
          <div style="font-family: var(--km-font-mono); font-size: 20px; font-weight: 700; margin-bottom: 16px;">
            ${formatMoney(prod.priceINR)} <span style="font-size: 14px; color: #666; text-decoration: line-through;">${formatMoney(prod.origINR)}</span>
          </div>
          <p style="font-size: 13px; color: var(--km-secondary); line-height: 1.6; margin-bottom: 20px;">
            ${prod.specs}
          </p>
          <div style="background: var(--km-surface-lowest); border: 1px solid var(--km-border); padding: 12px; margin-bottom: 20px; font-family: var(--km-font-mono); font-size: 11px;">
            <div>• CRAFTED IN: TOKYO & NEW DELHI ATELIER</div>
            <div>• SHIPPING: 24-HOUR DISPATCH WITH SERIAL SEAL</div>
            <div>• AUTHENTICITY: VERIFIED CIPHER NFC IN HEM</div>
          </div>
          <button class="btn-primary-km" id="modal-quick-add-btn" style="width: 100%; justify-content: center;">
            Acquire Piece → ${formatMoney(prod.priceINR)}
          </button>
        </div>
      </div>
    `;

    document.getElementById('modal-quick-add-btn').addEventListener('click', () => {
      addToTrunk(prod.id, prod.sizes[0]);
      closeModal();
    });

    modal.classList.add('open');
  }

  // ── Checkout Modal & Receipt Flow ──
  function openCheckoutModal() {
    if (trunkItems.length === 0) {
      showToast('Your trunk is empty.');
      return;
    }
    closeTrunkDrawer();
    const modal = document.getElementById('km-checkout-modal');
    if (!modal) return;

    let subtotalINR = trunkItems.reduce((acc, it) => acc + (it.product.priceINR * it.qty), 0);
    const discountAmount = subtotalINR * (appliedDiscount / 100);
    const finalTotalINR = Math.max(0, subtotalINR - discountAmount);

    const container = document.getElementById('checkout-modal-body');
    container.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <div>
          <span style="font-family: var(--km-font-mono); font-size: 11px; color: var(--km-accent-red); letter-spacing: 0.15em;">CONFIDENTIAL ORDER DISPATCH</span>
          <h2 style="font-size: 24px; font-weight: 800; text-transform: uppercase; margin-top: 4px;">Atelier Checkout</h2>
        </div>

        <div style="background: var(--km-surface-lowest); border: 1px solid var(--km-border); padding: 16px;">
          <div style="font-family: var(--km-font-mono); font-size: 11px; color: var(--km-secondary); margin-bottom: 8px;">ORDER MANIFEST (${trunkItems.length} DISTINCT ITEMS)</div>
          ${trunkItems.map(it => `
            <div style="display: flex; justify-content: space-between; font-size: 13px; padding: 4px 0;">
              <span>${it.product.name} (${it.size}) × ${it.qty}</span>
              <span style="font-family: var(--km-font-mono);">${formatMoney(it.product.priceINR * it.qty)}</span>
            </div>
          `).join('')}
          <div style="border-top: 1px solid var(--km-border); margin-top: 10px; padding-top: 10px; display: flex; justify-content: space-between; font-size: 15px; font-weight: 700;">
            <span>TOTAL PAYABLE:</span>
            <span style="font-family: var(--km-font-mono); color: var(--km-accent-red);">${formatMoney(finalTotalINR)}</span>
          </div>
        </div>

        <div>
          <label style="font-family: var(--km-font-mono); font-size: 10px; letter-spacing: 0.1em; color: var(--km-secondary); text-transform: uppercase; display: block; margin-bottom: 6px;">Client Identity & White-Glove Shipping Address</label>
          <input type="text" id="checkout-name" placeholder="Full Name (e.g. Kabir Malhotra)" style="width: 100%; background: var(--km-surface-low); border: 1px solid var(--km-border); color: #fff; padding: 12px; margin-bottom: 10px; font-size: 13px;" value="Aditya Verma" />
          <input type="text" id="checkout-address" placeholder="Destination Address, City & Pincode" style="width: 100%; background: var(--km-surface-low); border: 1px solid var(--km-border); color: #fff; padding: 12px; font-size: 13px;" value="Penthouse 4B, Vasant Vihar, New Delhi — 110057" />
        </div>

        <div style="display: flex; gap: 12px;">
          <button id="btn-pay-upi" style="flex: 1; background: #ffffff; color: #000; border: none; padding: 16px; font-weight: 800; font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; cursor: pointer;">
            ⚡ 1-Tap UPI / Apple Pay
          </button>
          <button id="btn-pay-card" style="flex: 1; background: var(--km-surface-high); color: #ffffff; border: 1px solid var(--km-border-muted); padding: 16px; font-weight: 700; font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; cursor: pointer;">
            Black Card / Vault
          </button>
        </div>
      </div>
    `;

    modal.classList.add('open');

    document.getElementById('btn-pay-upi').addEventListener('click', triggerOrderComplete);
    document.getElementById('btn-pay-card').addEventListener('click', triggerOrderComplete);
  }

  function triggerOrderComplete() {
    const container = document.getElementById('checkout-modal-body');
    const orderNo = 'KM-' + Math.floor(100000 + Math.random() * 900000);
    const trackingToken = 'CIPHER-' + Math.random().toString(36).substring(2, 10).toUpperCase();

    container.innerHTML = `
      <div style="text-align: center; padding: 24px 0;">
        <div style="width: 56px; height: 56px; background: var(--km-accent-red); border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 20px; font-size: 24px;">
          ✓
        </div>
        <span style="font-family: var(--km-font-mono); font-size: 11px; color: var(--km-accent-red); letter-spacing: 0.2em;">ACQUISITION AUTHORIZED</span>
        <h2 style="font-size: 26px; font-weight: 800; text-transform: uppercase; margin: 8px 0 16px;">Welcome To The Syndicate</h2>
        <p style="color: var(--km-secondary); font-size: 14px; max-width: 440px; margin: 0 auto 24px; line-height: 1.6;">
          Your garment is now entering the hand-finishing queue. A sealed garment box with NFC authenticity seal will be dispatched via express courier.
        </p>
        <div style="background: var(--km-surface-lowest); border: 1px solid var(--km-border); padding: 16px; max-width: 400px; margin: 0 auto 28px; font-family: var(--km-font-mono); font-size: 12px; text-align: left;">
          <div style="margin-bottom: 6px;">ORDER CODE: <strong style="color: #fff;">${orderNo}</strong></div>
          <div style="margin-bottom: 6px;">DISPATCH CIPHER: <strong style="color: #fff;">${trackingToken}</strong></div>
          <div>STATUS: <strong style="color: var(--km-accent-red);">WHITE-GLOVE ATELIER QUEUE</strong></div>
        </div>
        <button class="btn-primary-km" id="btn-order-close" style="margin: 0 auto;">Return To Atelier</button>
      </div>
    `;

    trunkItems = [];
    renderTrunkDrawer();
    showToast(`Order ${orderNo} confirmed! Receipt issued.`);
    if (window.KAPDA_AUDIO) window.KAPDA_AUDIO.click(800);

    document.getElementById('btn-order-close').addEventListener('click', closeModal);
  }

  function closeModal() {
    document.querySelectorAll('.km-modal-backdrop').forEach(m => m.classList.remove('open'));
  }

  // ── Custom Cursor Tracking ──
  function initCustomCursor() {
    const dot = document.querySelector('.custom-cursor-dot');
    const ring = document.querySelector('.custom-cursor-ring');
    if (!dot || !ring) return;

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let ringX = mouseX;
    let ringY = mouseY;

    window.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      dot.style.transform = `translate(${mouseX}px, ${mouseY}px)`;
    });

    function renderRing() {
      ringX += (mouseX - ringX) * 0.18;
      ringY += (mouseY - ringY) * 0.18;
      ring.style.transform = `translate(${ringX}px, ${ringY}px)`;
      requestAnimationFrame(renderRing);
    }
    renderRing();

    document.querySelectorAll('a, button, input, select, .swatch-btn, .mode-pill-btn').forEach(el => {
      el.addEventListener('mouseenter', () => document.body.classList.add('cursor-hover'));
      el.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'));
    });
  }

  // ── Initialize App On Load ──
  document.addEventListener('DOMContentLoaded', () => {
    initCustomCursor();
    renderCatalog();
    renderTrunkDrawer();

    // Currency Switcher
    const curSelect = document.getElementById('currency-select');
    if (curSelect) {
      curSelect.addEventListener('change', (e) => {
        activeCurrency = e.target.value;
        updateAllPricesInDOM();
        showToast(`Currency converted to ${activeCurrency}`);
        if (window.KAPDA_AUDIO) window.KAPDA_AUDIO.click(1000);
      });
    }

    // Trunk Open / Close
    const openCartBtn = document.getElementById('nav-cart-btn');
    if (openCartBtn) openCartBtn.addEventListener('click', openTrunkDrawer);

    const closeCartBtn = document.getElementById('trunk-close-btn');
    if (closeCartBtn) closeCartBtn.addEventListener('click', closeTrunkDrawer);

    const backdrop = document.getElementById('trunk-drawer-backdrop');
    if (backdrop) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeTrunkDrawer();
      });
    }

    // Checkout Button
    const checkoutBtn = document.getElementById('btn-trunk-checkout');
    if (checkoutBtn) checkoutBtn.addEventListener('click', openCheckoutModal);

    // Promo code apply
    const promoBtn = document.getElementById('btn-apply-promo');
    const promoInput = document.getElementById('trunk-promo-input');
    if (promoBtn && promoInput) {
      promoBtn.addEventListener('click', () => {
        applyPromo(promoInput.value);
      });
    }

    // Modal Close buttons
    document.querySelectorAll('.modal-close-btn').forEach(btn => {
      btn.addEventListener('click', closeModal);
    });

    document.querySelectorAll('.km-modal-backdrop').forEach(m => {
      m.addEventListener('click', (e) => {
        if (e.target === m) closeModal();
      });
    });

    // Hydrate Hero & Lookbook Images from modular assets
    const heroImg = document.getElementById('hero-portrait');
    if (heroImg && window.KAPDA_ASSETS && window.KAPDA_ASSETS.hero) {
      heroImg.src = window.KAPDA_ASSETS.hero;
    }
    document.querySelectorAll('[data-asset-key]').forEach(el => {
      const key = el.dataset.assetKey;
      if (window.KAPDA_ASSETS && window.KAPDA_ASSETS[key]) {
        el.src = window.KAPDA_ASSETS[key];
      }
    });

    // Category Filter Buttons
    document.querySelectorAll('#catalog-filter-bar .filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#catalog-filter-bar .filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderCatalog(btn.dataset.filter || 'all');
        if (window.KAPDA_AUDIO) window.KAPDA_AUDIO.click(950);
      });
    });
  });
})();