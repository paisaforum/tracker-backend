const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');
const { authenticate } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// Dashboard statistics
router.get('/dashboard', analyticsController.getDashboardStats);

// Team-specific analytics
router.get('/team/:teamUid', analyticsController.getTeamAnalytics);

// Staff performance
router.get('/staff/:teamUid', analyticsController.getStaffPerformance);

// Blogger performance
router.get('/blogger/:teamUid', analyticsController.getBloggerPerformance);

// Charts data
router.get('/charts/:teamUid', analyticsController.getChartsData);

module.exports = router;