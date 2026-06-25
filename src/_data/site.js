// src/_data/site.js
// Reads the single source of truth from content/site.json.
// 11ty makes this object available as `site` in every template.
// The same file is served at /site-config.json (via passthrough copy)
// so script.js can fetch delivery/WhatsApp config at runtime.
const fs = require('fs');
const path = require('path');

module.exports = function () {
  const filePath = path.join(__dirname, '../../content/site.json');
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
};
