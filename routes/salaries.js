const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// Placeholder routes for Phase 2
router.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Salary system - Coming in Phase 2',
    data: []
  });
});

module.exports = router;