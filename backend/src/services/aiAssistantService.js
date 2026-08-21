/**
 * In-app AI financial assistant, backed by Claude tool use.
 *
 * The assistant never has privileged access: every tool it calls
 * (addExpense, recordPayment, getGroupSettlement) is the exact same service
 * function the REST controllers use, so it's bound by the same membership
 * and authorization checks a human hitting the API directly would face.
 * Ships as an optional feature - if ANTHROPIC_API_KEY isn't set, the chat
 * endpoint still responds, it just explains that the assistant is disabled.
 */
const Anthropic = require('@anthropic-ai/sdk');
const Group = require('../models/Group');
const Expense = require('../models/Expense');
const ApiError = require('../utils/apiError');
const { isMember } = require('../utils/membership');
const logger = require('../utils/logger');
const { addExpense } = require('./expenseService');
const { recordPayment } = require('./paymentService');
const { getGroupSettlement } = require('./financeService');

const MODEL = process.env.ANTHROPIC_CHAT_MODEL || 'claude-opus-5';
const MAX_TOOL_ITERATIONS = 4;
const NOT_CONFIGURED_REPLY = "The AI assistant isn't configured yet - ask an admin to set ANTHROPIC_API_KEY.";

let client = null;
function getClient() {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key || key === 'your_key_here') return null;
  if (!client) client = new Anthropic();
  return client;
}

const round2 = (n) => Math.round(n * 100) / 100;

function findMember(members, name) {
  if (!name) return null;
  const lower = name.trim().toLowerCase();
  const exact = members.filter((m) => m.name.toLowerCase() === lower);
  if (exact.length === 1) return exact[0];
  const partial = members.filter((m) => m.name.toLowerCase().includes(lower));
  return partial.length === 1 ? partial[0] : null;
}

const TOOLS = [
  {
    name: 'get_group_summary',
    description:
      "Get the group's members and the current settlement (who owes whom) computed from real data. " +
      'Always call this before stating any balance, debt, or amount - never rely on numbers from earlier in the conversation.',
    input_schema: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'list_recent_expenses',
    description: 'List recent expenses in the group, optionally filtered by category.',
    input_schema: {
      type: 'object',
      properties: {
        limit: { type: 'integer', description: 'Max expenses to return (default 10, max 25)' },
        category: {
          type: 'string',
          enum: ['food', 'travel', 'utilities', 'rent', 'entertainment', 'other'],
        },
      },
      required: [],
    },
  },
  {
    name: 'add_expense',
    description: 'Add a new expense to the group. Only call this when the user clearly asks to log/add an expense.',
    input_schema: {
      type: 'object',
      properties: {
        description: { type: 'string' },
        amount: { type: 'number' },
        category: {
          type: 'string',
          enum: ['food', 'travel', 'utilities', 'rent', 'entertainment', 'other'],
        },
        paidByName: { type: 'string', description: 'Name of who paid; defaults to the person chatting' },
        splitType: { type: 'string', enum: ['equal', 'percentage', 'exact'] },
        splits: {
          type: 'array',
          description: 'Only needed for percentage/exact splits. Omit for an equal split among all members.',
          items: {
            type: 'object',
            properties: {
              memberName: { type: 'string' },
              share: { type: 'number', description: 'Percentage (0-100) or exact amount, matching splitType' },
            },
            required: ['memberName', 'share'],
          },
        },
      },
      required: ['description', 'amount'],
    },
  },
  {
    name: 'record_payment',
    description:
      'Record that a real settle-up payment was made between two members (money changed hands outside the app). ' +
      'Only call this when the user explicitly says a payment happened.',
    input_schema: {
      type: 'object',
      properties: {
        fromName: { type: 'string', description: 'Who paid; defaults to the person chatting' },
        toName: { type: 'string', description: 'Who received the payment' },
        amount: { type: 'number' },
        note: { type: 'string' },
      },
      required: ['toName', 'amount'],
    },
  },
];

async function executeTool(name, input, ctx) {
  const { groupId, actingUserId, members } = ctx;

  if (name === 'get_group_summary') {
    const settlement = await getGroupSettlement(groupId);
    const nameById = new Map(members.map((m) => [m._id.toString(), m.name]));
    return {
      members: members.map((m) => ({
        name: m.name,
        netBalance: round2(settlement.balances[m._id.toString()] || 0),
      })),
      settlementTransactions: settlement.transactions.map((t) => ({
        from: nameById.get(t.from) || t.from,
        to: nameById.get(t.to) || t.to,
        amount: t.amount,
      })),
    };
  }

  if (name === 'list_recent_expenses') {
    const query = { group: groupId };
    if (input.category) query.category = input.category;

    const expenses = await Expense.find(query)
      .sort({ createdAt: -1 })
      .limit(Math.min(input.limit || 10, 25))
      .populate('paidBy', 'name');

    return expenses.map((e) => ({
      description: e.description,
      amount: e.amount,
      category: e.category,
      paidBy: e.paidBy?.name || 'unknown',
      date: e.createdAt.toISOString().slice(0, 10),
    }));
  }

  if (name === 'add_expense') {
    let paidByMember = null;
    if (input.paidByName) {
      paidByMember = findMember(members, input.paidByName);
      if (!paidByMember) return { error: `Could not find a member named "${input.paidByName}" in this group.` };
    }

    let splitType = 'equal';
    let splitAmong = members.map((m) => ({ user: m._id }));

    if (input.splits?.length) {
      splitType = input.splitType === 'exact' ? 'exact' : 'percentage';
      splitAmong = [];
      for (const s of input.splits) {
        const member = findMember(members, s.memberName);
        if (!member) return { error: `Could not find a member named "${s.memberName}" in this group.` };
        splitAmong.push({ user: member._id, share: s.share });
      }
    }

    try {
      const expense = await addExpense(groupId, actingUserId, {
        amount: input.amount,
        description: input.description,
        category: input.category || 'other',
        splitType,
        splitAmong,
        paidBy: paidByMember?._id,
      });
      return { success: true, expenseId: expense._id.toString(), amount: expense.amount, description: expense.description };
    } catch (err) {
      return { error: err.message };
    }
  }

  if (name === 'record_payment') {
    const toMember = findMember(members, input.toName);
    if (!toMember) return { error: `Could not find a member named "${input.toName}" in this group.` };

    let fromMember = null;
    if (input.fromName) {
      fromMember = findMember(members, input.fromName);
      if (!fromMember) return { error: `Could not find a member named "${input.fromName}" in this group.` };
    }

    try {
      const payment = await recordPayment(groupId, actingUserId, {
        from: fromMember?._id.toString(),
        to: toMember._id.toString(),
        amount: input.amount,
        note: input.note,
      });
      return { success: true, paymentId: payment._id.toString(), amount: payment.amount };
    } catch (err) {
      return { error: err.message };
    }
  }

  return { error: `Unknown tool ${name}` };
}

function systemPrompt(group, userName) {
  return [
    `You are the in-app financial assistant for the group "${group.name}" in a MERN expense-splitting app.`,
    `The person chatting with you right now is ${userName}.`,
    'You can answer questions about balances/expenses (get_group_summary, list_recent_expenses), add a new expense (add_expense), or record a real-world settle-up payment (record_payment).',
    'Rules:',
    '- ALWAYS call get_group_summary before stating any balance or amount - never guess or reuse a number from earlier in this conversation, it may be stale.',
    '- Only call add_expense or record_payment when the user clearly asks for that action. If any detail (amount, person, split) is ambiguous, ask a short clarifying question instead of guessing.',
    "- Every tool enforces this app's real permission rules (e.g. a payment can only be recorded between the person chatting and one other member) - if a tool returns an error, explain it in plain language instead of retrying blindly.",
    '- Keep replies short and conversational. Use ₹ for amounts.',
  ].join('\n');
}

async function runAssistant({ groupId, userId, history }) {
  // Membership is checked before touching the AI client at all, so
  // authorization behaves identically whether or not the assistant is configured.
  const group = await Group.findById(groupId).populate('members', 'name email');
  if (!group) throw new ApiError(404, 'Group not found');

  if (!isMember(group.members, userId)) throw new ApiError(403, 'You are not a member of this group');

  const anthropic = getClient();
  if (!anthropic) {
    return { reply: NOT_CONFIGURED_REPLY, actions: [] };
  }

  const userName = group.members.find((m) => m._id.toString() === userId)?.name || 'a member';
  const ctx = { groupId, actingUserId: userId, members: group.members };
  const messages = [...history];
  const actions = [];

  for (let i = 0; i < MAX_TOOL_ITERATIONS; i++) {
    let response;
    try {
      response = await anthropic.messages.create({
        model: MODEL,
        max_tokens: 1024,
        system: systemPrompt(group, userName),
        tools: TOOLS,
        messages,
      });
    } catch (err) {
      // Claude API errors (bad key, rate limit, outage) shouldn't 500 the
      // request - degrade to a friendly message, same as the OCR feature.
      logger.error(`AI assistant request failed: ${err.message}`);
      const friendly =
        err instanceof Anthropic.AuthenticationError
          ? NOT_CONFIGURED_REPLY
          : err instanceof Anthropic.RateLimitError
            ? "The AI assistant is getting a lot of requests right now - try again in a moment."
            : "The AI assistant hit an error and couldn't respond - please try again.";
      return { reply: friendly, actions };
    }

    const toolUseBlocks = response.content.filter((b) => b.type === 'tool_use');
    const textBlocks = response.content.filter((b) => b.type === 'text');

    if (response.stop_reason !== 'tool_use' || toolUseBlocks.length === 0) {
      return { reply: textBlocks.map((b) => b.text).join('\n').trim() || '...', actions };
    }

    messages.push({ role: 'assistant', content: response.content });

    const toolResults = [];
    for (const block of toolUseBlocks) {
      const result = await executeTool(block.name, block.input, ctx);
      if ((block.name === 'add_expense' || block.name === 'record_payment') && result?.success) {
        actions.push({ type: block.name, ...result });
      }
      toolResults.push({
        type: 'tool_result',
        tool_use_id: block.id,
        content: JSON.stringify(result),
        is_error: Boolean(result?.error),
      });
    }
    messages.push({ role: 'user', content: toolResults });
  }

  return { reply: "I couldn't finish that in time - could you rephrase or simplify the request?", actions };
}

module.exports = { runAssistant };
