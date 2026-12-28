// Vercel Blob over HTTP, for the game's answers. Everything is in the file name, so one list request reads up to 1,000 games.
const API = 'https://vercel.com/api/blob';

export const hasStore = (env = process.env) => Boolean(env.BLOB_READ_WRITE_TOKEN);

async function ask(query, options = {}) {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  const res = await fetch(`${API}/?${new URLSearchParams(query)}`, {
    ...options,
    headers: { authorization: `Bearer ${token}`, 'x-api-version': '12', 'x-vercel-blob-store-id': token.split('_')[3], ...options.headers },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`The store returned ${res.status}`);
  return res.json();
}

export const store = {
  // Saving the same name again changes nothing, so a retry is safe.
  save: (pathname) => ask({ pathname }, { method: 'PUT', body: '1', headers: { 'x-vercel-blob-access': 'private', 'x-add-random-suffix': '0', 'x-allow-overwrite': '1', 'x-content-type': 'text/plain' } }),
  async list(prefix) {
    const files = [];
    let page = {};
    do {
      page = await ask({ prefix, limit: 1000, ...(page.cursor && { cursor: page.cursor }) });
      files.push(...page.blobs);
    } while (page.hasMore);
    return files; // [{ pathname, uploadedAt }]
  },
};
