// Run in the browser console on a league's Teams screen as an organizer.
(async () => {
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const waitFor = async (read) => {
    for (let i = 0; i < 100; i++) {
      const value = read();
      if (value) return value;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw new Error('Team card check timed out');
  };
  const card = document.querySelector('[data-team-card]');
  const menu = card?.querySelector('button[aria-label^="Actions for"]');
  assert(card && menu, 'Open Teams as an organizer with at least one team');
  const start = location.pathname;
  const dialog = () => document.querySelector('[role="dialog"]');
  menu.click();
  const edit = await waitFor(() => Array.from(document.querySelectorAll('[role="menuitem"]'))
    .find(item => item.textContent.trim() === 'Edit team'));
  edit.click();
  await waitFor(dialog);
  assert(location.pathname === start, 'Edit must not open the team details');
  Array.from(dialog().querySelectorAll('button')).find(button => button.textContent.trim() === 'Cancel').click();
  await waitFor(() => !dialog());
  // The team's link is stretched over the card, so a click on its numbers lands on it
  const purse = Array.from(card.querySelectorAll('span')).find(span => span.textContent === 'Spent');
  purse.scrollIntoView({ block: 'center', behavior: 'instant' });
  const box = purse.getBoundingClientRect();
  const target = document.elementFromPoint(box.left + 5, box.top + 5)?.closest('a');
  assert(target, 'The whole card must open the team details');
  target.click();
  await waitFor(() => location.pathname.startsWith(`${start}/`));
  console.log('Team card navigation check passed');
})();
