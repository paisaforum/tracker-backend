const express = require('express');
const router = express.Router();
const telegramService = require('../services/telegramService');
const logger = require('../utils/logger');

// Telegram webhook (no authentication - Telegram will call this)
router.post('/telegram', async (req, res) => {
  try {
    logger.info('Telegram webhook received');
    
    const update = req.body;
    
    // Process the update
    await telegramService.handleWebhook(update);
    
    // Always return 200 to Telegram
    res.sendStatus(200);
  } catch (error) {
    logger.error('Webhook error:', error);
    // Still return 200 to prevent Telegram retries
    res.sendStatus(200);
  }
});

module.exports = router;