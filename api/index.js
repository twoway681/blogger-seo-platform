'use strict';
// Vercel serverless entry: the whole Express app served from one function.
const { createApp } = require('../server/index.js');
module.exports = createApp();
