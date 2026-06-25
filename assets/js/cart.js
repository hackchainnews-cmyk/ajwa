/* ================================================================
   AJWA ORGANICS — CART MODULE  (refactored for 11ty architecture)
   ------------------------------------------------------------
   What changed from the original:
     • PRODUCT_CATALOG constant removed. Product data now lives in
       content/products.json (single source of truth) and is served
       at /products.json for this module to fetch at runtime.
     • `catalogReady` Promise exported so checkout.js can await it
       before rendering cart lines (prevents a race where product
       names/icons aren't available yet on DOMContentLoaded).
     • All exported function signatures are identical to the original
       (getCart, addToCart, setItemQty, removeFromCart, clearCart,
       cartCount, cartSubtotal, getProductMeta, refreshCartBadges,
       initCartBadge, showCartToast) — no changes required in
       script.js or checkout.js call sites.

   Catalog shape:   [{ id, name, badge, badgeClass, icon, image?,
                       sizes: [{size, price, originalPrice?}], … }]
   Internal shape:  { [id]: { name, badge, badgeClass, icon, image,
                               sizes: { [sizeLabel]: price } } }
   ================================================================ */

const CART_KEY = 'ajwa_cart_v1';

/** Internal catalog — populated once by catalogReady, then used
 *  synchronously by every cart function. Never exported directly. */
const _catalog = {};

/**
 * Resolves once /products.json has been fetched and _catalog is
 * populated. Exported so checkout.js can `await catalogReady` before
 * its first `renderCart()` call, eliminating the race condition where
 * product names and icons aren't yet available on DOMContentLoaded.
 *
 * The fetch is kicked off immediately when this module is imported —
 * not lazily — so it's as warm as possible by first user interaction.
 */
export const catalogReady = fetch('/products.json')
  .then((r) => r.json())
  .then((data) => {
    data.forEach((p) => {
      _catalog[p.id] = {
        name:       p.name,
        badge:      p.badge,
        badgeClass: p.badgeClass,
        icon:       p.icon,
        image:      p.image || null,
        // Convert sizes array [{size, price}] → object {sizeLabel: price}
        // matching the shape the original PRODUCT_CATALOG used, so all
        // cart logic below requires zero changes.
        sizes: Object.fromEntries(p.sizes.map((s) => [s.size, s.price])),
      };
    });
  })
  .catch(() => {
    // Network failure — _catalog stays {}. Cart functions degrade
    // gracefully: addToCart no-ops, getProductMeta returns null.
    // The shopper can still refresh and try again.
    console.warn('[cart] Could not load /products.json — cart will not function until reload.');
  });

/* ============================================================
   READ / WRITE
============================================================ */

function readCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCart(items) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
  } catch {
    /* localStorage unavailable (privacy mode, quota) — cart won't
       persist across pages, but nothing throws. */
  }
  window.dispatchEvent(new CustomEvent('ajwa:cart-updated', { detail: { items } }));
  return items;
}

/** Returns the current cart as a plain array. */
export function getCart() {
  return readCart();
}

/* ============================================================
   MUTATIONS
============================================================ */

/**
 * Adds a product (by id + size) to the cart, or — if that exact
 * product+size is already in the cart — increases its quantity.
 * @param {string} pid  - matches a product id in content/products.json
 * @param {string} size - matches a size label in that product's sizes array
 * @param {number} [qty] - how many to add (default 1)
 */
export function addToCart(pid, size, qty = 1) {
  const product = _catalog[pid];
  if (!product) {
    // Catalog not yet loaded (race on very fast click) — wait and retry.
    catalogReady.then(() => addToCart(pid, size, qty));
    return getCart();
  }

  const resolvedSize = Object.prototype.hasOwnProperty.call(product.sizes, size)
    ? size
    : Object.keys(product.sizes)[0];
  const price = product.sizes[resolvedSize];
  const id = `${pid}__${resolvedSize}`;
  const addQty = Math.max(1, Math.min(20, Math.round(qty) || 1));

  const items = readCart();
  const existing = items.find((i) => i.id === id);
  if (existing) {
    existing.qty = Math.max(1, Math.min(20, existing.qty + addQty));
    existing.price = price;
  } else {
    items.push({ id, pid, size: resolvedSize, qty: addQty, price });
  }
  return writeCart(items);
}

/** Sets an exact quantity for a cart line; removes it if qty <= 0. */
export function setItemQty(id, qty) {
  const items = readCart();
  const idx = items.findIndex((i) => i.id === id);
  if (idx === -1) return items;

  if (qty <= 0) {
    items.splice(idx, 1);
  } else {
    items[idx].qty = Math.min(20, Math.round(qty));
  }
  return writeCart(items);
}

/** Removes a cart line entirely, regardless of its quantity. */
export function removeFromCart(id) {
  const items = readCart().filter((i) => i.id !== id);
  return writeCart(items);
}

/** Empties the cart (used after an order is confirmed). */
export function clearCart() {
  return writeCart([]);
}

/* ============================================================
   DERIVED VALUES
============================================================ */

export function cartCount(items = readCart()) {
  return items.reduce((sum, i) => sum + i.qty, 0);
}

export function cartSubtotal(items = readCart()) {
  return items.reduce((sum, i) => sum + i.price * i.qty, 0);
}

/** Looks up display data (name / badge / icon / image) for a cart
 *  line's product. Returns null if the catalog isn't loaded yet or
 *  if the pid doesn't match any product. */
export function getProductMeta(pid) {
  return _catalog[pid] || null;
}

/* ============================================================
   HEADER CART BADGE (shared across all pages)
============================================================ */

export function refreshCartBadges() {
  const count = cartCount();
  document.querySelectorAll('.cart-badge').forEach((badge) => {
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.hidden = count === 0;
  });
}

export function initCartBadge() {
  refreshCartBadges();
  window.addEventListener('ajwa:cart-updated', refreshCartBadges);
  window.addEventListener('storage', (e) => {
    if (e.key === CART_KEY) refreshCartBadges();
  });
}

/* ============================================================
   LIGHTWEIGHT TOAST
============================================================ */

let toastTimer = null;

export function showCartToast(message) {
  let toast = document.getElementById('site-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'site-toast';
    toast.className = 'site-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 2600);
}
