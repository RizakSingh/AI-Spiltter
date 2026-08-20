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

module.exports = { extractReceiptData };
