// Input validation middleware
const validateLogin = (req, res, next) => {
  const { username, password } = req.body;
  
  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: 'Username and password are required'
    });
  }
  
  if (username.length < 3 || username.length > 50) {
    return res.status(400).json({
      success: false,
      message: 'Username must be between 3 and 50 characters'
    });
  }
  
  if (password.length < 6) {
    return res.status(400).json({
      success: false,
      message: 'Password must be at least 6 characters'
    });
  }
  
  next();
};

const validateTeamCreate = (req, res, next) => {
  const { team_uid, team_name } = req.body;
  
  if (!team_uid || !team_name) {
    return res.status(400).json({
      success: false,
      message: 'Team UID and name are required'
    });
  }
  
  if (!/^\d{3}$/.test(team_uid)) {
    return res.status(400).json({
      success: false,
      message: 'Team UID must be a 3-digit number'
    });
  }
  
  next();
};

module.exports = {
  validateLogin,
  validateTeamCreate
};