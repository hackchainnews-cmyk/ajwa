// src/_data/products.js
// Reads the single source of truth from content/products.json.
// 11ty makes this array available as `products` in every template.
// The same file is served at /products.json (via passthrough copy)
// so cart.js can fetch it at runtime without a rebuild.
const fs = require('fs');
const path = require('path');

module.exports = function () {
  const filePath = path.join(__dirname, '../../content/products.json');
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  // content/products.json is stored as {"products": [...]} so Decap CMS
  // can edit the list via a list widget on the `products` field.
  // We unwrap here so templates see a plain array.
  return Array.isArray(raw) ? raw : raw.products;
};
