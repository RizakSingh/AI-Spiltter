const { isMember } = require('../src/utils/membership');

// Mirrors the shape socket.js actually gates on: `Group.findById(groupId).select('members')`
// returns raw (unpopulated) ObjectIds, and the `group:join` handler only lets
// a socket join the room if the connected user is one of them.
const objectId = (hex) => ({ toString: () => hex });

function canJoinGroupRoom(group, userId) {
  return Boolean(group) && isMember(group.members, userId);
}

describe('Socket.IO group room gating', () => {
  const group = { members: [objectId('alice'), objectId('bob')] };

  test('a member of the group is allowed to join its room', () => {
    expect(canJoinGroupRoom(group, 'alice')).toBe(true);
  });

  test('a non-member is rejected from joining the room', () => {
    expect(canJoinGroupRoom(group, 'eve')).toBe(false);
  });

  test('a lookup for a group that does not exist is rejected, not thrown', () => {
    expect(canJoinGroupRoom(null, 'alice')).toBe(false);
  });
});
