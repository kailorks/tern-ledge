// Best bid and ask for one coin from Kraken's public ticker. predicted.gg fills against this same book.
export async function quote(symbol, get = fetch) {
  const pair = symbol.replace('-', '');
  const res = await get(`https://api.kraken.com/0/public/Depth?pair=${pair}&count=5`, { signal: AbortSignal.timeout(8000) });
  const doc = await res.json();
  if (doc.error?.length) throw new Error(`Kraken: ${doc.error.join(', ')}`);
  const side = (rows) => ({ price: Number(rows[0][0]), size: Number(rows[0][1]) });
  const [book] = Object.values(doc.result);
  return { bid: side(book.bids), ask: side(book.asks) };
}
