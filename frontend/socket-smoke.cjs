const { io } = require('socket.io-client');

const BASE = 'http://localhost:5050';
const rand = Math.random().toString(36).slice(2, 8);

async function req(method, path, body, token) {
  const res = await fetch(BASE + '/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg);
  console.log('OK -', msg);
}

async function main() {
  const a = await req('POST', '/auth/signup', { name: 'SockAlice', email: `sa-${rand}@test.com`, password: 'password123' });
  const aToken = a.data.data.accessToken;
  const b = await req('POST', '/auth/signup', { name: 'SockBob', email: `sb-${rand}@test.com`, password: 'password123' });
  const bToken = b.data.data.accessToken;

  const group = await req('POST', '/groups', { name: 'Socket Test Group' }, aToken);
  const groupId = group.data.data._id;

  const socketA = io(BASE, { auth: { token: aToken } });
  const socketB = io(BASE, { auth: { token: bToken } }); // Bob is NOT a member of the group

  await new Promise((resolve, reject) => {
    socketA.on('connect', resolve);
    socketA.on('connect_error', (e) => reject(new Error('socketA connect_error: ' + e.message)));
  });
  assert(true, 'socketA connected with valid JWT');

  // Bad token should be rejected
  const socketBad = io(BASE, { auth: { token: 'not-a-real-token' } });
  await new Promise((resolve) => {
    socketBad.on('connect_error', () => resolve());
    socketBad.on('connect', () => resolve());
  });
  assert(socketBad.connected !== true, 'socket with invalid token is rejected');
  socketBad.close();

  // Alice (member) joins the group room successfully
  const joinAck = await new Promise((resolve) => socketA.emit('group:join', groupId, resolve));
  assert(joinAck.ok === true, 'member can join group room: ' + JSON.stringify(joinAck));

  // Bob (not a member) is rejected from the room
  await new Promise((resolve, reject) => {
    socketB.on('connect', resolve);
    socketB.on('connect_error', (e) => reject(new Error('socketB connect_error: ' + e.message)));
  });
  const joinAckB = await new Promise((resolve) => socketB.emit('group:join', groupId, resolve));
  assert(joinAckB.ok === false, 'non-member is rejected from group room: ' + JSON.stringify(joinAckB));

  // Now verify a real-time broadcast: Alice adds an expense over REST,
  // socketA (joined to the room) should receive an 'expense:created' event.
  const eventPromise = new Promise((resolve) => socketA.once('expense:created', resolve));
  const expenseRes = await req('POST', '/expenses', {
    groupId, amount: 50, description: 'Live update test', category: 'other', splitType: 'equal',
    splitAmong: [{ user: a.data.data.user.id }],
  }, aToken);
  assert(expenseRes.status === 201, 'expense created via REST');

  const event = await Promise.race([
    eventPromise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timed out waiting for expense:created event')), 5000)),
  ]);
  assert(event.description === 'Live update test', 'received real-time expense:created event over the socket');

  socketA.close();
  socketB.close();
  console.log('\nALL SOCKET SMOKE TESTS PASSED');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
