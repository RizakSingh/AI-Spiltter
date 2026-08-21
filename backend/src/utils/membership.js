// Shared membership check - `members` may be an array of raw ObjectIds
// (unpopulated) or populated User subdocuments; either way we compare by id.
// Centralized so the REST controllers, services, and the Socket.IO room
// gate all enforce group membership identically instead of five near-copies.
function isMember(members, userId) {
  return members.some((m) => (m._id || m).toString() === userId);
}

// Normalizes a members array (raw ObjectIds or populated subdocuments) to a
// plain list of id strings, for callers that need to check multiple ids.
function toIdList(members) {
  return members.map((m) => (m._id || m).toString());
}

module.exports = { isMember, toIdList };
