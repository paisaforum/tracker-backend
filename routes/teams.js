const express = require('express');
const router = express.Router();
const teamController = require('../controllers/teamController');
const { authenticate } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/roleCheck');

// All routes require authentication and admin role
router.use(authenticate);
router.use(requireAdmin);

// Get all teams
router.get('/', teamController.getTeams);

// Get single team
router.get('/:id', teamController.getTeamById);

// Create team
router.post('/', teamController.createTeam);

// Update team
router.put('/:id', teamController.updateTeam);

// Delete team
router.delete('/:id', teamController.deleteTeam);

// Reset team password
router.post('/:id/reset-password', teamController.resetTeamPassword);

module.exports = router;