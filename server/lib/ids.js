'use strict';
// Id generator shared by sessions, drafts and other stored records.
const crypto = require('crypto');

function newId(prefix) {
  return `${prefix}_${crypto.randomBytes(12).toString('hex')}`;
}

module.exports = { newId };
