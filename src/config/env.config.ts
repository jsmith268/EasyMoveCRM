/**
 * Environment Configuration
 * 
 * This file loads and validates all environment variables from the .env file.
 * 
 * Why this is important:
 * - Keeps all configuration in one place
 * - Validates that required settings are present
 * - Provides helpful error messages if something is missing
 * - Makes it easy to see what configuration is needed
 * 
 * Environment variables are loaded from the .env file in the project root.
 * Never commit the .env file - it contains sensitive credentials!
 */

import dotenv from 'dotenv';
import logger from '../utils/logger';

// Load environment variables from .env file
// This reads the .env file and makes the variables available via process.env
dotenv.config();

/**
 * Interface for environment configuration
 * 
 * This defines what environment variables we expect.
 * TypeScript will help us catch errors if we try to use a variable that doesn't exist.
 */
interface EnvConfig {
  // HubSpot configuration
  hubspotApiKey: string;
  
  // Airtable configuration
  airtableApiKey: string;
  airtableBaseId: string;
  airtableTableName: string;
  
  // QuickBooks Online configuration
  qboClientId: string;
  qboClientSecret: string;
  qboRealmId: string;
  qboAccessToken: string;
  qboRefreshToken?: string;
  
  // ESS Storage Software configuration
  essLoginUrl: string;
  essUsername: string;
  essPassword: string;
  essNewCustomerUrl: string;
  
  // Application configuration (with defaults)
  hubspotPollInterval: number;
  qboSyncWaitTime: number;
  qboMaxRetries: number;
}

/**
 * Validate that a required environment variable exists
 * 
 * @param key - The name of the environment variable
 * @param value - The value from process.env
 * @returns The value if it exists, throws error if missing
 */
function requireEnv(key: string, value: string | undefined): string {
  if (!value) {
    logger.error(`Missing required environment variable: ${key}`);
    logger.error(`Please check your .env file and make sure ${key} is set.`);
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

/**
 * Get an optional environment variable with a default value
 * 
 * @param key - The name of the environment variable
 * @param defaultValue - The default value to use if not set
 * @returns The environment variable value or the default
 */
function getEnvWithDefault(key: string, defaultValue: string): string {
  return process.env[key] || defaultValue;
}

/**
 * Get a numeric environment variable with a default value
 * 
 * @param key - The name of the environment variable
 * @param defaultValue - The default numeric value to use if not set
 * @returns The numeric value
 */
function getNumericEnv(key: string, defaultValue: number): number {
  const value = process.env[key];
  if (!value) {
    return defaultValue;
  }
  const numValue = parseInt(value, 10);
  if (isNaN(numValue)) {
    logger.warn(`Invalid numeric value for ${key}, using default: ${defaultValue}`);
    return defaultValue;
  }
  return numValue;
}

/**
 * Load and validate all environment variables
 * 
 * This function:
 * 1. Reads all required variables from process.env
 * 2. Validates they exist (throws error if missing)
 * 3. Sets default values for optional variables
 * 4. Returns a typed configuration object
 */
function loadConfig(): EnvConfig {
  logger.info('Loading environment configuration...');
  
  try {
    const config: EnvConfig = {
      // HubSpot - required
      hubspotApiKey: requireEnv('HUBSPOT_API_KEY', process.env.HUBSPOT_API_KEY),
      
      // Airtable - required
      airtableApiKey: requireEnv('AIRTABLE_API_KEY', process.env.AIRTABLE_API_KEY),
      airtableBaseId: requireEnv('AIRTABLE_BASE_ID', process.env.AIRTABLE_BASE_ID),
      airtableTableName: requireEnv('AIRTABLE_TABLE_NAME', process.env.AIRTABLE_TABLE_NAME),
      
      // QuickBooks Online - required
      qboClientId: requireEnv('QBO_CLIENT_ID', process.env.QBO_CLIENT_ID),
      qboClientSecret: requireEnv('QBO_CLIENT_SECRET', process.env.QBO_CLIENT_SECRET),
      qboRealmId: requireEnv('QBO_REALM_ID', process.env.QBO_REALM_ID),
      qboAccessToken: requireEnv('QBO_ACCESS_TOKEN', process.env.QBO_ACCESS_TOKEN),
      qboRefreshToken: process.env.QBO_REFRESH_TOKEN, // Optional
      
      // ESS Storage Software - required
      essLoginUrl: requireEnv('ESS_LOGIN_URL', process.env.ESS_LOGIN_URL),
      essUsername: requireEnv('ESS_USERNAME', process.env.ESS_USERNAME),
      essPassword: requireEnv('ESS_PASSWORD', process.env.ESS_PASSWORD),
      essNewCustomerUrl: requireEnv('ESS_NEW_CUSTOMER_URL', process.env.ESS_NEW_CUSTOMER_URL),
      
      // Application settings - with defaults
      hubspotPollInterval: getNumericEnv('HUBSPOT_POLL_INTERVAL', 5), // Default: 5 minutes
      qboSyncWaitTime: getNumericEnv('QBO_SYNC_WAIT_TIME', 60), // Default: 60 seconds
      qboMaxRetries: getNumericEnv('QBO_MAX_RETRIES', 5), // Default: 5 retries
    };
    
    logger.info('Environment configuration loaded successfully');
    return config;
  } catch (error) {
    logger.error('Failed to load environment configuration');
    logger.error('Please check your .env file and ensure all required variables are set');
    throw error;
  }
}

// Load and export the configuration
// This runs when the file is imported, so config is available immediately
export const config = loadConfig();

// Also export individual values for convenience
export default config;
