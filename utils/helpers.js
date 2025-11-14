// Helper utility functions
const crypto = require('crypto');

const helpers = {
  // Generate random string
  generateRandomString: (length = 32) => {
    return crypto.randomBytes(length).toString('hex');
  },
  
  // Hash string (for backup codes, etc.)
  hashString: (str) => {
    return crypto.createHash('sha256').update(str).digest('hex');
  },
  
  // Sanitize user input
  sanitizeInput: (input) => {
    if (typeof input !== 'string') return input;
    return input.trim().replace(/[<>]/g, '');
  },
  
  // Extract video ID from Instagram URL
  extractInstagramVideoId: (url) => {
    const match = url.match(/\/reel\/([^/?]+)/);
    return match ? match[1] : null;
  },
  
  // Format date for display
  formatDate: (date) => {
    return new Date(date).toISOString().split('T')[0];
  },
  
  // Calculate days between dates
  daysBetween: (date1, date2) => {
    const oneDay = 24 * 60 * 60 * 1000;
    return Math.round(Math.abs((new Date(date1) - new Date(date2)) / oneDay));
  },
  
  // Pagination helper
  getPagination: (page = 1, limit = 50) => {
    const offset = (page - 1) * limit;
    return { limit, offset };
  },
  
  // Success response format
  successResponse: (data, message = 'Success') => {
    return {
      success: true,
      message,
      data
    };
  },
  
  // Error response format
  errorResponse: (message, code = 500) => {
    return {
      success: false,
      message,
      code
    };
  }
};

module.exports = helpers;