const { ROLES } = require('../utils/constants');

// Check if user is admin
const requireAdmin = (req, res, next) => {
  if (req.user.role !== ROLES.SUPER_ADMIN) {
    return res.status(403).json({
      success: false,
      message: 'Admin access required'
    });
  }
  next();
};

// Check if user has access to specific team data
const checkTeamAccess = async (req, res, next) => {
  try {
    // Admin can access everything
    if (req.user.role === ROLES.SUPER_ADMIN) {
      return next();
    }
    
    // Team members can only access their own team's data
    const requestedTeamUid = req.params.teamUid || req.body.team_uid || req.query.team_uid;
    
    if (requestedTeamUid && requestedTeamUid !== req.user.team_uid) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this team data'
      });
    }
    
    next();
  } catch (error) {
    console.error('Team access check error:', error);
    res.status(500).json({
      success: false,
      message: 'Access check error'
    });
  }
};

module.exports = {
  requireAdmin,
  checkTeamAccess
};