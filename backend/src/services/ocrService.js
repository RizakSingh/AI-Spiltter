/**
 * Receipt OCR / auto-categorization via Claude's vision capability.
 * Ships as an optional feature - if ANTHROPIC_API_KEY isn't set, the
 * upload endpoint still works, it just skips auto-extraction.
 */
const logger = require('../utils/logger');

async function extractReceiptData(imageBase64, mimeType) {
  if (!process.env.ANTHROPIC_API_KEY) {
    logger.warn('ANTHROPIC_API_KEY not set - skipping receipt OCR');
    return null;
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 300,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: { type: 'base64', media_type: mimeType, data: imageBase64 },
              },
              {
                type: 'text',
                text:
                  'Extract the total amount and a one-word category ' +
                  '(food, travel, utilities, rent, entertainment, or other) ' +
                  'from this receipt. Respond ONLY with JSON: {"amount": number, "category": string}',
              },
            ],
          },
        ],
      }),
    });

    const data = await response.json();
    const textBlock = data.content?.find((block) => block.type === 'text');
    if (!textBlock) return null;

    const cleaned = textBlock.text.replace(/```json|```/g, '').trim();
    return JSON.parse(cleaned);
  } catch (err) {
    logger.error(`OCR extraction failed: ${err.message}`);
    return null;
  }
}

/**
 * Itemized extraction - pulls every line item + price off the receipt
 * instead of just a total, so the frontend can let each member tap which
 * items they had ("who ordered what") and get an exact split computed from
 * real line items rather than an equal/manual guess.
 */
async function extractReceiptItems(imageBase64, mimeType) {
  if (!process.env.ANTHROPIC_API_KEY) {
    logger.warn('ANTHROPIC_API_KEY not set - skipping itemized receipt extraction');
    return null;
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1024,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: { type: 'base64', media_type: mimeType, data: imageBase64 },
              },
              {
                type: 'text',
                text:
                  'Read every line item off this receipt. Respond ONLY with JSON in this exact shape: ' +
                  '{"items": [{"name": string, "price": number, "quantity": number}], ' +
                  '"tax": number, "serviceCharge": number, "total": number}. ' +
                  'price is the line total for that item (already multiplied by quantity if the receipt shows it that way - just give me one price per line). ' +
                  'Use 0 for tax/serviceCharge if none is shown. Do not include the total as a line item.',
              },
            ],
          },
        ],
      }),
    });

    const data = await response.json();
    const textBlock = data.content?.find((block) => block.type === 'text');
    if (!textBlock) return null;

    const cleaned = textBlock.text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    if (!Array.isArray(parsed.items) || parsed.items.length === 0) return null;
    return parsed;
  } catch (err) {
    logger.error(`Itemized receipt extraction failed: ${err.message}`);
    return null;
  }
}

module.exports = { extractReceiptData, extractReceiptItems };
