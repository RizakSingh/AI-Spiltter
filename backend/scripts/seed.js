/**
 * Seeds the running app with realistic demo data (users, groups, expenses,
 * a settle-up payment) over the real HTTP API - so it exercises the exact
 * same validation/authorization paths a real client would.
 *
 * Usage: BASE_URL=http://localhost:5000/api node scripts/seed.js
 * (BASE_URL defaults to http://localhost:5000/api)
 */
const BASE_URL = process.env.BASE_URL || 'http://localhost:5000/api';
const PASSWORD = 'password123';

async function req(method, path, body, token) {
  const res = await fetch(BASE_URL + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${data.message || 'unknown error'}`);
  return data;
}

async function ensureUser(name, email) {
  const signup = await fetch(BASE_URL + '/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password: PASSWORD }),
  });
  if (signup.ok) return (await signup.json()).data;

  // Already seeded before - log in instead.
  const login = await req('POST', '/auth/login', { email, password: PASSWORD });
  return login.data;
}

async function main() {
  console.log(`Seeding ${BASE_URL} ...\n`);

  const people = [
    { name: 'Alice Sharma', email: 'alice@demo.dev', upiId: 'alice@okhdfcbank' },
    { name: 'Bob Verma', email: 'bob@demo.dev', upiId: 'bob@okicici' },
    { name: 'Priya Iyer', email: 'priya@demo.dev', upiId: '' },
    { name: 'Rahul Mehta', email: 'rahul@demo.dev', upiId: 'rahul@okaxis' },
  ];

  const users = {};
  for (const p of people) {
    const data = await ensureUser(p.name, p.email);
    users[p.name] = { ...data, token: data.accessToken };
    if (p.upiId) {
      await req('PATCH', '/auth/profile', { upiId: p.upiId }, data.accessToken);
    }
    console.log(`User ready: ${p.name} <${p.email}> / ${PASSWORD}`);
  }

  const alice = users['Alice Sharma'];
  const bob = users['Bob Verma'];
  const priya = users['Priya Iyer'];
  const rahul = users['Rahul Mehta'];

  // --- Group 1: Goa Trip 2026 (all four) ---
  const trip = (await req('POST', '/groups', { name: 'Goa Trip 2026', description: 'Beach trip with the gang' }, alice.token)).data;
  for (const member of [bob, priya, rahul]) {
    await req('POST', '/groups/join', { inviteCode: trip.inviteCode }, member.token);
  }
  console.log(`\nGroup "Goa Trip 2026" created - invite code: ${trip.inviteCode}`);

  const tripMembers = [alice, bob, priya, rahul];
  const tripIds = tripMembers.map((m) => m.user.id);

  await req('POST', '/expenses', {
    groupId: trip._id, amount: 12000, description: 'Flight tickets', category: 'travel', splitType: 'equal',
    splitAmong: tripIds.map((user) => ({ user })),
  }, alice.token);

  await req('POST', '/expenses', {
    groupId: trip._id, amount: 8000, description: 'Beach resort (2 nights)', category: 'rent', splitType: 'percentage',
    splitAmong: [
      { user: alice.user.id, share: 30 },
      { user: bob.user.id, share: 30 },
      { user: priya.user.id, share: 20 },
      { user: rahul.user.id, share: 20 },
    ],
  }, bob.token);

  await req('POST', '/expenses', {
    groupId: trip._id, amount: 2400, description: 'Seafood dinner', category: 'food', splitType: 'equal',
    splitAmong: tripIds.map((user) => ({ user })),
  }, priya.token);

  await req('POST', '/expenses', {
    groupId: trip._id, amount: 600, description: 'Airport cab', category: 'travel', splitType: 'equal',
    splitAmong: tripIds.map((user) => ({ user })),
  }, rahul.token);

  await req('POST', '/payments', { groupId: trip._id, to: alice.user.id, amount: 1000, note: 'partial settle-up' }, rahul.token);
  console.log('Added 4 expenses + 1 settle-up payment to Goa Trip 2026');

  // --- Group 2: Flatmates (Alice, Bob, Priya) ---
  const flat = (await req('POST', '/groups', { name: 'Flatmates', description: 'Monthly shared bills' }, alice.token)).data;
  for (const member of [bob, priya]) {
    await req('POST', '/groups/join', { inviteCode: flat.inviteCode }, member.token);
  }
  console.log(`\nGroup "Flatmates" created - invite code: ${flat.inviteCode}`);

  await req('POST', '/expenses', {
    groupId: flat._id, amount: 15000, description: 'Monthly rent', category: 'rent', splitType: 'exact',
    splitAmong: [
      { user: alice.user.id, share: 5000 },
      { user: bob.user.id, share: 5000 },
      { user: priya.user.id, share: 5000 },
    ],
  }, alice.token);

  await req('POST', '/expenses', {
    groupId: flat._id, amount: 1200, description: 'Wifi bill', category: 'utilities', splitType: 'equal',
    splitAmong: [alice, bob, priya].map((m) => ({ user: m.user.id })),
  }, bob.token);

  await req('POST', '/expenses', {
    groupId: flat._id, amount: 950, description: 'Groceries', category: 'food', splitType: 'equal',
    splitAmong: [alice, bob, priya].map((m) => ({ user: m.user.id })),
  }, priya.token);

  console.log('Added 3 expenses to Flatmates');

  console.log('\n--- Done! Log in as any of these ---');
  for (const p of people) console.log(`  ${p.email} / ${PASSWORD}`);
}

main().catch((err) => {
  console.error('\nSeed failed:', err.message);
  process.exit(1);
});
