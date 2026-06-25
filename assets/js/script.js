/* ================================================================
   AJWA ORGANICS — SITE SCRIPT  (refactored for 11ty architecture)
   ------------------------------------------------------------
   What changed from the original:
     • SITE_CONFIG no longer hardcoded. A safe default object is
       created first (so checkout.js imports work immediately), then
       /site-config.json is fetched and merged into that same object
       in-place via Object.assign. Because checkout.js holds a
       reference to the object rather than a snapshot of its values,
       the updated fields (whatsappNumber, freeDeliveryThreshold,
       deliveryFee) are visible to checkout.js the next time any
       function reads them — which is always on user interaction,
       well after the sub-100ms fetch has completed.
     • All other logic, exports, and function signatures are identical
       to the original.
   ================================================================ */

import { addToCart, showCartToast, initCartBadge } from './cart.js';

/**
 * Site-wide config — safe defaults, then overwritten from
 * /site-config.json which is generated at build time from
 * content/site.json (the single source of truth).
 *
 * Exported as a mutable object so that checkout.js, which imports
 * this reference, automatically sees the updated values once the
 * fetch resolves — no extra plumbing required.
 */
export const SITE_CONFIG = {
  whatsappNumber: '923093093535',
  freeDeliveryThreshold: 2000,
  deliveryFee: 150,
};

// Fetch the live values from the build output and merge them into
// the exported object in place. Any call to SITE_CONFIG.* that
// happens after the fetch resolves (i.e. any user interaction)
// will see the correct CMS-managed values.
fetch('/site-config.json')
  .then((r) => r.json())
  .then((data) => Object.assign(SITE_CONFIG, data))
  .catch(() => {
    // Keep the safe defaults on network failure.
    console.warn('[script] Could not load /site-config.json — using build-time defaults.');
  });

/**
 * Builds a wa.me deep link pre-filled with an order message.
 * @param {string} product - Product name, e.g. "Raw Wildflower Honey".
 * @param {string} [size]  - Selected size/variant, e.g. "500g".
 * @returns {string} Full WhatsApp click-to-chat URL.
 */
function buildWhatsAppLink(product, size) {
  const text = `Hi, I'd like to order ${product}${size ? ` (${size})` : ''}.`;
  return `https://wa.me/${SITE_CONFIG.whatsappNumber}?text=${encodeURIComponent(text)}`;
}

/**
 * Builds a link to checkout.html with a product pre-loaded into the
 * order summary via query params. Kept available for future use (e.g.
 * marketing email deep-links) — not currently called by Buy Now.
 */
function buildCheckoutLink(pid, size, qty = 1) {
  const params = new URLSearchParams({ product: pid, size, qty: String(qty) });
  return `checkout.html?${params.toString()}`;
}

/* ============================================================
   PAGE BEHAVIOURS  (unchanged from original)
============================================================ */

function initHeaderScroll() {
  const header = document.getElementById('site-header');
  if (!header) return;
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
  document.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function initMobileNav() {
  const header    = document.getElementById('site-header');
  const navToggle = document.getElementById('nav-toggle');
  const mobileNav = document.getElementById('mobile-nav');
  if (!header || !navToggle || !mobileNav) return;

  const placeMobileNav = () => {
    mobileNav.style.top = `${header.getBoundingClientRect().bottom}px`;
  };
  const closeMobileNav = () => {
    mobileNav.classList.remove('is-open');
    document.body.classList.remove('nav-open');
    navToggle.setAttribute('aria-expanded', 'false');
  };

  navToggle.addEventListener('click', () => {
    placeMobileNav();
    const isOpen = mobileNav.classList.toggle('is-open');
    document.body.classList.toggle('nav-open', isOpen);
    navToggle.setAttribute('aria-expanded', String(isOpen));
  });
  window.addEventListener('resize', () => {
    if (mobileNav.classList.contains('is-open')) placeMobileNav();
  });
  mobileNav.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMobileNav));
}

function initProductCards() {
  document.querySelectorAll('.product-card').forEach((card) => {
    const pid         = card.getAttribute('data-pid');
    const productName = card.getAttribute('data-product') || pid;
    const priceEl     = card.querySelector('.price-value');
    const originalEl  = card.querySelector('.price-original');
    const buyBtn      = card.querySelector('.buy-now-btn');
    const addBtn      = card.querySelector('.add-to-cart-btn');
    const pills       = card.querySelectorAll('.size-pill');
    if (!priceEl || !pills.length) return;

    let activeSize = null;

    const applySize = (pill) => {
      pills.forEach((p) => p.setAttribute('aria-pressed', 'false'));
      pill.setAttribute('aria-pressed', 'true');

      const size     = pill.getAttribute('data-size');
      const price    = pill.getAttribute('data-price');
      const original = pill.getAttribute('data-original');
      activeSize = size;

      priceEl.textContent = `Rs. ${price}`;

      if (originalEl) {
        if (original) {
          originalEl.textContent = `Rs. ${original}`;
          originalEl.hidden = false;
          priceEl.classList.add('is-sale');
        } else {
          originalEl.hidden = true;
          priceEl.classList.remove('is-sale');
        }
      }
    };

    pills.forEach((pill) => pill.addEventListener('click', () => applySize(pill)));

    const initialPill = card.querySelector('.size-pill[aria-pressed="true"]') || pills[0];
    applySize(initialPill);

    addBtn?.addEventListener('click', () => {
      if (!pid || !activeSize) return;
      addToCart(pid, activeSize, 1);
      showCartToast(`Added ${productName} (${activeSize}) to your cart`);
      addBtn.classList.add('is-added');
      setTimeout(() => addBtn.classList.remove('is-added'), 900);
    });

    buyBtn?.addEventListener('click', (event) => {
      if (!pid || !activeSize) return;
      event.preventDefault();
      addToCart(pid, activeSize, 1);
      window.location.href = 'checkout.html';
    });
  });
}

function initCatalogFilters() {
  const filterBar = document.querySelector('.catalog-filters');
  const cards     = document.querySelectorAll('.product-grid .product-card');
  if (!filterBar || !cards.length) return;

  const buttons = filterBar.querySelectorAll('.catalog-filter');
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.getAttribute('data-filter');
      buttons.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      cards.forEach((card) => {
        const show = filter === 'all' || card.getAttribute('data-category') === filter;
        card.style.display = show ? '' : 'none';
      });
    });
  });
}

function initScrollReveal() {
  const reveals = document.querySelectorAll('.reveal');
  if (!reveals.length) return;

  if (!('IntersectionObserver' in window)) {
    reveals.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15, rootMargin: '0px 0px -40px 0px' }
  );
  reveals.forEach((el) => observer.observe(el));
}

function initFooterYear() {
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
}

function init() {
  initHeaderScroll();
  initMobileNav();
  initProductCards();
  initCatalogFilters();
  initScrollReveal();
  initFooterYear();
  initCartBadge();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

export { SITE_CONFIG, buildWhatsAppLink, buildCheckoutLink };
