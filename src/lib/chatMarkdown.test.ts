import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeMarkdown, markdownPreview, soldNotice } from './chatMarkdown';

test('escapeMarkdown leaves no live syntax or bare address', () => {
  assert.equal(escapeMarkdown('[Win](x)\n# *now*'), '\\[Win\\]\\(x\\) \\# \\*now\\*');
  // GFM links these even when escaped, so the address itself must be broken up
  assert.doesNotMatch(escapeMarkdown('www.evil.com'), /www\\?\./);
  assert.doesNotMatch(escapeMarkdown('https://evil.com'), /https\\?:/);
  assert.doesNotMatch(escapeMarkdown('a@evil.com'), /a\\?@/);
});

test('escaped names read back as they were written', () => {
  const visible = (s: string) => markdownPreview(escapeMarkdown(s)).replaceAll('⁠', '');
  for (const name of ['S. Kumar', 'A*Star_XI', '#1 Team!', 'Back\\slash', '**Bold** [x](y)', 'வீரர் ⚡']) {
    assert.equal(visible(`Team ${name}`), `Team ${name}`);
  }
});

test('markdownPreview flattens markup onto one line', () => {
  assert.equal(markdownPreview('# Hi **all**\n\n- one\n- _two_\n\n[Open](https://x.y) `code` ~~no~~'), 'Hi all one two Open code no');
  assert.equal(markdownPreview('snake_case_name and 2 * 3 * 4'), 'snake_case_name and 2 * 3 * 4');
  assert.equal(markdownPreview('```js\nrun()\n```'), 'run()');
});

test('soldNotice names the team, price and league', () => {
  const notice = soldNotice({ playerName: 'Arun', teamName: 'Kings', leagueName: 'City Cup', price: '₹5,000', leagueUrl: 'https://x.y/leagues/1' });
  assert.match(notice, /Hi Arun, \*\*Kings\*\* signed you for \*\*₹5,000\*\* in \*\*City Cup\*\*/);
  assert.match(notice, /\(https:\/\/x\.y\/leagues\/1\)/);
});
