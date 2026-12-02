// Генерируем статический каталог из того же JSON, который читает Go API.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const services = JSON.parse(fs.readFileSync(path.join(root, 'services.json'), 'utf8'));
const target = path.join(root, 'js/data.js');
const current = fs.readFileSync(target, 'utf8');
const helpers = current.slice(current.indexOf('const products = serviceProducts;'));
fs.writeFileSync(
  target,
  "'use strict';\n// Generated from services.json: npm run data:generate\nconst serviceProducts = " +
    JSON.stringify(services, null, 2) +
    ';\n' +
    helpers,
);
