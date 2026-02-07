/**
 * Logger Utility
 * 
 * This file provides logging functionality throughout the application.
 * We use Winston, a popular logging library for Node.js.
 * 
 * Why logging is important:
 * - Helps debug issues when something goes wrong
 * - Tracks what the automation is doing
 * - Creates a record of all operations
 * 
 * Log levels (from most to least important):
 * - error: Something went wrong that needs attention
 * - warn: Something unexpected happened but it's not critical
 * - info: Normal operation information (e.g., "Processing customer X")
 * - debug: Detailed information for debugging (usually only in development)
 */

import winston from 'winston';

/**
 * Configure the logger
 * 
 * This sets up:
 * - Where logs are written (console for now, can add file logging later)
 * - What format the logs use (timestamp + level + message)
 * - What level of logs to show (info and above in production, debug in development)
 */
const logger = winston.createLogger({
  // Set the minimum log level
  // In production, use 'info' to hide debug messages
  // In development, use 'debug' to see everything
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  
  // Define the format of log messages
  format: winston.format.combine(
    // Add timestamp to each log
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    // Add color to console output (makes it easier to read)
    winston.format.colorize(),
    // Format: [timestamp] [level] message
    winston.format.printf(({ timestamp, level, message, ...metadata }) => {
      let msg = `${timestamp} [${level}]: ${message}`;
      // If there's additional data, add it to the log
      if (Object.keys(metadata).length > 0) {
        msg += ` ${JSON.stringify(metadata)}`;
      }
      return msg;
    })
  ),
  
  // Define where logs are written
  transports: [
    // Write to console (terminal)
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
    // You can add file logging here later:
    // new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    // new winston.transports.File({ filename: 'logs/combined.log' })
  ],
});

/**
 * Export the logger so other files can use it
 * 
 * Usage in other files:
 * import logger from './utils/logger';
 * logger.info('This is an info message');
 * logger.error('This is an error message');
 */
export default logger;
