const axios = require('axios');
const db = require('../config/database');
const logger = require('../utils/logger');

class TelegramService {
  constructor() {
    this.botToken = null;
    this.chatId = null;
    this.initialized = false;
  }

  // Initialize service with settings from database
  async initialize() {
    try {
      const result = await db.query(
        `SELECT setting_key, setting_value 
         FROM app_settings 
         WHERE setting_type = 'telegram'`
      );

      const settings = {};
      result.rows.forEach(row => {
        settings[row.setting_key] = row.setting_value;
      });

      this.botToken = settings.telegram_bot_token || process.env.TELEGRAM_BOT_TOKEN;
      this.chatId = settings.telegram_chat_id || process.env.TELEGRAM_CHAT_ID;

      if (!this.botToken || !this.chatId) {
        logger.warn('Telegram not configured. Bot token or chat ID missing.');
        return false;
      }

      this.initialized = true;
      logger.info('Telegram service initialized');
      return true;

    } catch (error) {
      logger.error('Telegram initialization error:', error);
      return false;
    }
  }

  // Handle incoming webhook from Telegram
  async handleWebhook(update) {
    try {
      if (!this.initialized) {
        await this.initialize();
      }

      if (!update.message || !update.message.text) {
        return;
      }

      const message = update.message;
      const chatId = message.chat.id.toString();
      const messageId = message.message_id;
      const text = message.text.trim();

      // Only process messages from target chat
      if (chatId !== this.chatId) {
        logger.debug('Message from non-target chat, ignoring');
        return;
      }

      // Check if it's a promotion message
      const hasTeamUID = text.includes('Team UID') || text.includes('TeamUID');
      const hasVideoLink = text.includes('Video Link') || text.includes('Reel Link');

      if (hasTeamUID && hasVideoLink) {
        await this.handlePromotionMessage(text, messageId, chatId);
      }

    } catch (error) {
      logger.error('Webhook handler error:', error);
    }
  }

  // Parse and save promotion message
  async handlePromotionMessage(text, messageId, chatId) {
    try {
      const parsed = this.parsePromotionMessage(text);

      if (!parsed.videoLink) {
        await this.sendMessage(
          chatId,
          '❌ *Missing Video Link!*\n\nPlease check the format and try again.',
          messageId
        );
        return;
      }

      if (!parsed.teamUID) {
        await this.sendMessage(
          chatId,
          '❌ *Missing Team UID!*\n\nPlease check the format and try again.',
          messageId
        );
        return;
      }

      // Save to database
      const result = await db.query(
        `INSERT INTO promotions 
        (team_uid, staff_uid, blogger_uid, video_no, homepage_link, video_link, 
         telegram_link, amount, telegram_message_id, tags, status)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'PENDING')
        RETURNING id`,
        [
          parsed.teamUID,
          parsed.staffUID,
          parsed.bloggerUID,
          parsed.videoNo,
          parsed.homepageLink,
          parsed.videoLink,
          parsed.telegramLink,
          parsed.amount,
          messageId,
          parsed.tags
        ]
      );

      logger.info(`Promotion saved: ID ${result.rows[0].id}`);

      // Send confirmation
      await this.sendMessage(
        chatId,
        '✅ *Added Successfully!*\n\nPromotion has been logged to the system.',
        messageId
      );

    } catch (error) {
      logger.error('Handle promotion message error:', error);
      
      await this.sendMessage(
        chatId,
        '❌ *Error saving promotion!*\n\nPlease contact administrator.',
        messageId
      );
    }
  }

  // Parse promotion message (same logic as Google Apps Script)
  parsePromotionMessage(text) {
    return {
      teamUID: this.extractByLettersProximity(text, ['team', 'uid']),
      staffUID: this.extractByLettersProximity(text, ['staff', 'uid']),
      bloggerUID: this.extractByLettersProximity(text, ['blogger', 'uid']),
      videoNo: this.extractByLettersProximity(text, ['video', 'no']),
      homepageLink: this.extractURLByLettersProximity(text, ['homepage', 'link']) ||
        this.extractURLByLettersProximity(text, ['home', 'page']),
      videoLink: this.extractURLByLettersProximity(text, ['video', 'link']) ||
        this.extractURLByLettersProximity(text, ['reel', 'link']),
      telegramLink: this.extractURLByLettersProximity(text, ['telegram', 'link']) ||
        this.extractURLByLettersProximity(text, ['tg', 'link']),
      amount: this.extractByLettersProximity(text, ['amount']),
      tags: this.extractTags(text)
    };
  }

  // Extract value by keyword proximity
  extractByLettersProximity(text, keywords) {
    const lowerText = text.toLowerCase();

    for (let start = 0; start < text.length; start++) {
      const positions = [];
      let searchStart = start;
      let allFound = true;

      for (const keyword of keywords) {
        const foundPos = this.findLettersOnly(lowerText, keyword, searchStart);

        if (foundPos === -1) {
          allFound = false;
          break;
        }

        if (positions.length > 0 && foundPos - positions[positions.length - 1] > 30) {
          allFound = false;
          break;
        }

        positions.push(foundPos);
        searchStart = foundPos + keyword.length;
      }

      if (allFound && positions.length > 0) {
        const lastPos = positions[positions.length - 1] + keywords[keywords.length - 1].length;
        const afterKeywords = text.substring(lastPos);
        const numberMatch = afterKeywords.match(/[:\s\W]*(\d+)/);

        if (numberMatch) {
          return numberMatch[1];
        }
      }
    }

    return '';
  }

  // Extract URL by keyword proximity
  extractURLByLettersProximity(text, keywords) {
    const lowerText = text.toLowerCase();

    for (let start = 0; start < text.length; start++) {
      const positions = [];
      let searchStart = start;
      let allFound = true;

      for (const keyword of keywords) {
        const foundPos = this.findLettersOnly(lowerText, keyword, searchStart);

        if (foundPos === -1) {
          allFound = false;
          break;
        }

        if (positions.length > 0 && foundPos - positions[positions.length - 1] > 30) {
          allFound = false;
          break;
        }

        positions.push(foundPos);
        searchStart = foundPos + keyword.length;
      }

      if (allFound && positions.length > 0) {
        const lastPos = positions[positions.length - 1] + keywords[keywords.length - 1].length;
        const afterKeywords = text.substring(lastPos);
        const urlMatch = afterKeywords.match(/[:\s\W]*(https?:\/\/[^\s]+)/);

        if (urlMatch) {
          return urlMatch[1];
        }
      }
    }

    return '';
  }

  // Find letters only
  findLettersOnly(text, keyword, startPos) {
    const keywordLetters = keyword.toLowerCase().replace(/[^a-z]/g, '');
    let textLetters = '';
    const originalPos = [];

    for (let i = startPos; i < text.length; i++) {
      const char = text[i].toLowerCase();
      if (/[a-z]/.test(char)) {
        textLetters += char;
        originalPos.push(i);
      }

      if (textLetters.length >= keywordLetters.length + 20) {
        break;
      }
    }

    const index = textLetters.indexOf(keywordLetters);

    if (index === -1) return -1;

    return originalPos[index] || startPos;
  }

  // Extract tags
  extractTags(text) {
    const tagMatches = text.match(/@\w+/g);
    return tagMatches ? tagMatches.join(', ') : '';
  }

  // Send message to Telegram
  async sendMessage(chatId, text, replyToMessageId = null) {
    try {
      if (!this.initialized) {
        await this.initialize();
      }

      if (!this.botToken) {
        logger.warn('Cannot send message: Telegram not configured');
        return false;
      }

      const url = `https://api.telegram.org/bot${this.botToken}/sendMessage`;
      
      const payload = {
        chat_id: chatId,
        text: text,
        parse_mode: 'Markdown'
      };

      if (replyToMessageId) {
        payload.reply_to_message_id = replyToMessageId;
      }

      await axios.post(url, payload);
      return true;

    } catch (error) {
      logger.error('Send message error:', error.response?.data || error.message);
      return false;
    }
  }

  // Set webhook
  async setWebhook(webhookUrl) {
    try {
      if (!this.initialized) {
        await this.initialize();
      }

      const url = `https://api.telegram.org/bot${this.botToken}/setWebhook`;
      
      const response = await axios.post(url, {
        url: webhookUrl
      });

      if (response.data.ok) {
        logger.info('Webhook set successfully:', webhookUrl);
        return true;
      } else {
        logger.error('Failed to set webhook:', response.data.description);
        return false;
      }

    } catch (error) {
      logger.error('Set webhook error:', error);
      return false;
    }
  }

  // Get webhook info
  async getWebhookInfo() {
    try {
      if (!this.initialized) {
        await this.initialize();
      }

      const url = `https://api.telegram.org/bot${this.botToken}/getWebhookInfo`;
      
      const response = await axios.get(url);

      if (response.data.ok) {
        return response.data.result;
      } else {
        return null;
      }

    } catch (error) {
      logger.error('Get webhook info error:', error);
      return null;
    }
  }
}

// Export singleton instance
module.exports = new TelegramService();