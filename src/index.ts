/**
 * Main Application Entry Point
 * 
 * This is the file that starts the entire automation.
 * When you run the application, this file is executed first.
 * 
 * How to run:
 * - Development: npm run dev (uses ts-node to run TypeScript directly)
 * - Production: npm run build (compiles to JavaScript) then npm start
 * 
 * What this file does:
 * 1. Loads environment variables from .env file
 * 2. Initializes logging
 * 3. Sets up the HubSpot monitor (polling mode)
 * 4. Registers the callback to process new contacts
 * 5. Starts the polling loop
 * 6. Handles graceful shutdown (Ctrl+C)
 * 
 * Modes of Operation:
 * 
 * POLLING MODE (default):
 * - Checks HubSpot periodically for new contacts
 * - Interval is set in .env file (HUBSPOT_POLL_INTERVAL, in minutes)
 * - No webhook setup required
 * - Recommended for beginners
 * 
 * WEBHOOK MODE (advanced):
 * - Requires a web server to receive webhooks from HubSpot
 * - Not implemented in this basic version
 * - Can be added later if needed
 * 
 * MANUAL MODE:
 * - Run the orchestrator once for a specific contact
 * - Useful for testing or processing a single contact
 */

import dotenv from 'dotenv';
import logger from './utils/logger';
import {
  setNewContactCallback,
  startPolling,
  stopPolling,
} from './services/hubspot-monitor.service';
import { processNewContact } from './services/orchestrator.service';
import { config } from './config/env.config';

// Load environment variables
dotenv.config();

/**
 * Main application function
 * 
 * This sets up everything and starts the automation loop.
 */
async function main() {
  try {
    logger.info('========================================');
    logger.info('EasyMove CRM Integration Starting...');
    logger.info('========================================');
    
    // Log configuration (without sensitive data)
    logger.info('Configuration loaded:');
    logger.info(`- HubSpot Poll Interval: ${config.hubspotPollInterval} minutes`);
    logger.info(`- QBO Sync Wait Time: ${config.qboSyncWaitTime} seconds`);
    logger.info(`- QBO Max Retries: ${config.qboMaxRetries}`);
    logger.info(`- Airtable Base: ${config.airtableBaseId}`);
    logger.info(`- Airtable Table: ${config.airtableTableName}`);
    
    // Register the callback function
    // This tells the HubSpot monitor what to do when it finds a new contact
    logger.info('Registering new contact callback...');
    setNewContactCallback(async (contact) => {
      // When a new contact is found, process it through the complete workflow
      await processNewContact(contact);
    });
    
    // Start polling for new contacts
    logger.info('Starting HubSpot polling...');
    logger.info(`Will check for new contacts every ${config.hubspotPollInterval} minutes`);
    startPolling();
    
    logger.info('========================================');
    logger.info('✅ Automation is now running!');
    logger.info('Press Ctrl+C to stop');
    logger.info('========================================');
    
    // Keep the application running
    // The polling happens in the background via setInterval
    // We just need to keep the Node.js process alive
  } catch (error: any) {
    logger.error('Failed to start application:', error);
    process.exit(1);
  }
}

/**
 * Handle graceful shutdown
 * 
 * When the user presses Ctrl+C or the process is terminated,
 * we want to:
 * 1. Stop polling
 * 2. Close the browser (if ESS automation is running)
 * 3. Log a message
 * 4. Exit cleanly
 */
async function shutdown() {
  logger.info('');
  logger.info('========================================');
  logger.info('Shutting down...');
  logger.info('========================================');
  
  try {
    // Stop polling
    stopPolling();
    
    // Close browser if ESS automation service has it open
    const { closeBrowser } = await import('./services/ess-browser-automation.service');
    await closeBrowser();
    
    logger.info('Shutdown complete');
    process.exit(0);
  } catch (error: any) {
    logger.error('Error during shutdown:', error);
    process.exit(1);
  }
}

// Register shutdown handlers
// These are called when the process receives a termination signal
process.on('SIGINT', shutdown); // Ctrl+C
process.on('SIGTERM', shutdown); // Termination signal (e.g., from process manager)

// Handle uncaught errors
// If an error occurs that we didn't catch, log it and exit
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception:', error);
  shutdown();
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled rejection at:', promise, 'reason:', reason);
  shutdown();
});

// Start the application
main();
