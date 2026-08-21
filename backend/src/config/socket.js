const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const Group = require('../models/Group');
const { isMember } = require('../utils/membership');
const logger = require('../utils/logger');

let io = null;

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: process.env.CLIENT_URL || '*', credentials: true },
  });

  // Same JWT the REST API uses - a socket is just another authenticated
  // client, not a separate trust boundary.
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) throw new Error('No token provided');
      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
      socket.userId = decoded.sub;
      next();
    } catch (err) {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('group:join', async (groupId, ack) => {
      try {
        const group = await Group.findById(groupId).select('members');
        if (!group || !isMember(group.members, socket.userId)) {
          return ack?.({ ok: false, error: 'Not a member of this group' });
        }

        socket.join(`group:${groupId}`);
        ack?.({ ok: true });
      } catch (err) {
        logger.error(`socket group:join failed: ${err.message}`);
        ack?.({ ok: false, error: 'Could not join group room' });
      }
    });

    socket.on('group:leave', (groupId) => {
      socket.leave(`group:${groupId}`);
    });
  });

  return io;
}

// Broadcasts a domain event to every client currently viewing a group -
// used after mutations regardless of whether they came from the REST API
// or the AI assistant's tool calls, so both paths stay in sync for free.
function emitToGroup(groupId, event, payload) {
  if (!io) return;
  io.to(`group:${groupId}`).emit(event, payload);
}

module.exports = { initSocket, emitToGroup };
