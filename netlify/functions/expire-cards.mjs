import { cards } from '../cards.mjs';

export const config = { schedule: '17 * * * *' };

export default async function expireCards() {
  const store = cards();
  const now = Date.now();
  let failures = 0;
  // List keys only. Never download greetings or photos for expiry processing.
  for await (const { blobs } of store.list({ paginate: true })) {
    const due = blobs.filter(({ key }) => {
      const match = /^(\d{13})-[a-f0-9]{32}$/.exec(key);
      return match && Number(match[1]) <= now;
    });
    for (let i = 0; i < due.length; i += 8) {
      const batch = await Promise.allSettled(due.slice(i, i + 8).map(({ key }) => store.delete(key)));
      failures += batch.filter(item => item.status === 'rejected').length;
    }
  }
  // Failed deletes remain discoverable on the next hourly run.
  if (failures) throw new Error('Card cleanup failed for ' + failures + ' objects');
}
