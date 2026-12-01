import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// The screens' nginx block is pasted onto the VM by hand; what a screen asks
// AMS must be proxied there, or it gets the page's index.html instead.
const conf = readFileSync(new URL('../../../df26/deploy/nginx-screens.conf', import.meta.url), 'utf8');
const block = (path: string) => conf.match(new RegExp(`location\\s+${path.replace(/[/.]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1] ?? '';

describe('the screens\' nginx block', () => {
  it('passes a session\'s deck to AMS (the slides, plan 3)', () => {
    expect(block('/api/ams/decks/')).toContain('proxy_pass http://127.0.0.1:4314');
  });
  it('still passes the first paint and the socket', () => {
    expect(block('= /api/ams/screen/state')).toContain('proxy_pass http://127.0.0.1:4314');
    expect(block('/api/ams/socket.io/')).toContain('proxy_pass http://127.0.0.1:4314');
  });
});

// The console's address: the Stage screen's Fetch the decks may take a minute or two on the day.
const api = readFileSync(new URL('../../../df26/deploy/nginx-api-ams.conf', import.meta.url), 'utf8');
const apiBlock = (path: string) => api.match(new RegExp(`location\\s+${path.replace(/[/.=]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1] ?? '';

describe('the console API\'s nginx block', () => {
  it('gives the deck fetch longer than the other routes\' thirty seconds', () => {
    const b = apiBlock('= /api/ams/stage/decks/fetch');
    expect(b).toContain('proxy_pass http://127.0.0.1:4314');
    expect(Number(/proxy_read_timeout (\d+)s/.exec(b)?.[1] ?? 0)).toBeGreaterThanOrEqual(150);
  });
});
