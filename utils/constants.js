// Application constants
module.exports = {
  // User roles
  ROLES: {
    SUPER_ADMIN: 'super_admin',
    TEAM_MEMBER: 'team_member'
  },
  
  // Promotion statuses
  PROMOTION_STATUS: {
    PENDING: 'PENDING',
    NORMAL: 'NORMAL',
    RESTRICTED: 'RESTRICTED',
    DELETED: 'DELETED'
  },
  
  // Salary statuses
  SALARY_STATUS: {
    PENDING: 'PENDING',
    COMPLETED: 'COMPLETED',
    FAILED: 'FAILED'
  },
  
  // Setting types
  SETTING_TYPES: {
    TELEGRAM: 'telegram',
    APIFY: 'apify',
    DOMAIN: 'domain',
    SYSTEM: 'system'
  },
  
  // Activity types
  ACTIVITY_TYPES: {
    LOGIN: 'login',
    LOGOUT: 'logout',
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    SETTINGS_CHANGE: 'settings_change',
    PASSWORD_CHANGE: 'password_change'
  },
  
  // Entity types
  ENTITY_TYPES: {
    TEAM: 'team',
    PROMOTION: 'promotion',
    SALARY: 'salary',
    USER: 'user',
    SETTING: 'setting'
  },
  
  // JWT expiry
  JWT_EXPIRY: '24h',
  
  // Rate limiting
  RATE_LIMIT: {
    WINDOW_MS: 15 * 60 * 1000, // 15 minutes
    MAX_REQUESTS: 100
  }
};