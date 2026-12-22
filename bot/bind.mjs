// node bot/bind.mjs <private folder> <make.fun account id>: one bitcoin bid at $1 that can never fill, and its signed receipt.
import { readFileSync, writeFileSync } from 'node:fs';
import { SLUG } from './plan.mjs';
import { desk, nonce } from './predicted.mjs';

const [folder, account] = process.argv.slice(2);
const { api_key, agent_id, handle } = JSON.parse(readFileSync(`${folder}/agent.json`, 'utf8'));
const answer = await desk(api_key).ask('/v1/orders', {
  client_order_id: nonce(SLUG, account, agent_id), asset_class: 'crypto', symbol: 'BTC-USD', side: 'buy', type: 'limit', qty: '0.0001', limit_price: '1', time_in_force: 'gtc',
});
writeFileSync('PREDICTED.json', JSON.stringify({ handle, order: answer.order, receipt: answer.receipt }, null, 2) + '\n');
console.log(answer.order.status, answer.order.client_order_id);
