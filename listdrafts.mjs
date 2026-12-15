import { list } from '@vercel/blob';

const token = process.env.DRAFTS_BLOB_READ_WRITE_TOKEN;
const all = [];
let cursor;
do {
  const page = await list({ token, cursor, limit: 200 });
  all.push(...page.blobs);
  cursor = page.hasMore ? page.cursor : undefined;
} while (cursor);
console.log('draft blobs:', all.length);
for (const b of all.slice(0, 40)) console.log(' ', b.pathname, b.size, b.uploadedAt);
