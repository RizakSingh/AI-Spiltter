const asyncHandler = require('../utils/asyncHandler');
const { runAssistant } = require('../services/aiAssistantService');

// Chat history is kept client-side and resent each turn (capped at 20 prior
// messages by the validator) rather than persisted - this feature is about
// the tool-use loop, not chat storage infrastructure.
const sendMessage = asyncHandler(async (req, res) => {
  const { groupId } = req.params;
  const { message, history = [] } = req.body;

  const messages = [...history, { role: 'user', content: message }];
  const { reply, actions } = await runAssistant({ groupId, userId: req.user.id, history: messages });

  res.json({ success: true, data: { reply, actions } });
});

module.exports = { sendMessage };
