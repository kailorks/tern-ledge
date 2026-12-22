// The grader runs this. It hands over the bind receipt unchanged; the trading bot in bot/ runs elsewhere, live.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const receipt = join(process.env.MAKEFUN_BOT_DIR ?? '/bot', 'PREDICTED.json');
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const bound = JSON.parse(readFileSync(receipt, 'utf8'));
if (!bound.handle || !String(bound.order?.client_order_id).startsWith('mf1:')) throw new Error('not a bind receipt');
mkdirSync(output, { recursive: true });
copyFileSync(receipt, join(output, 'PREDICTED.json'));
