/**
 * HubSpot Monitor Service
 * 
 * This service monitors HubSpot for new customer contacts.
 * It can work in two modes:
 * 
 * 1. POLLING MODE (default, recommended for beginners):
 *    - Checks HubSpot periodically (every 5-15 minutes)
 *    - Looks for contacts created since the last check
 *    - No webhook setup required
 *    - Simpler to set up and debug
 * 
 * 2. WEBHOOK MODE (advanced, real-time):
 *    - Receives instant notifications from HubSpot when contacts are created
 *    - Requires a public URL (your server must be accessible from the internet)
 *    - More complex setup (need ngrok or cloud hosting)
 *    - Faster response time
 * 
 * How Polling Works:
 * - Every X minutes (set in HUBSPOT_POLL_INTERVAL), we check HubSpot
 * - We look for contacts created in the last X minutes
 * - We filter contacts to only include those with name, email, and phone
 * - We check Airtable to avoid processing duplicates
 * - New contacts are passed to the orchestrator for processing
 * 
 * How Webhooks Work:
 * - HubSpot sends an HTTP POST request to your webhook URL
 * - The request contains information about the contact that was created/updated
 * - We validate the contact has required fields
 * - We check Airtable to avoid duplicates
 * - New contacts are passed to the orchestrator for processing
 * 
 * Which mode should you use?
 * - Start with POLLING (simpler, no public URL needed)
 * - Switch to WEBHOOK if you need real-time processing
 */

import {
  getRecentContacts,
  hasRequiredFields,
  formatFullName,
  getContactById,
} from './hubspot.service';
import { HubSpotContact } from '../types/customer.types';
import { findByHubSpotId } from './airtable.service';
import { config } from '../config/env.config';
import logger from '../utils/logger';

/**
 * Callback function type for when a new contact is found
 * 
 * This function will be called whenever we detect a new contact
 * that needs to be processed. The orchestrator will provide this function.
 * 
 * @param contact - The new contact that was found
 */
export type NewContactCallback = (contact: HubSpotContact) => Promise<void>;

/**
 * Store the callback function that handles new contacts
 * This is set by the orchestrator when it starts monitoring
 */
let newContactCallback: NewContactCallback | null = null;

/**
 * Store the last check time for polling
 * This tracks when we last checked HubSpot, so we only get new contacts
 */
let lastCheckTime: Date | null = null;

/**
 * Set the callback function for handling new contacts
 * 
 * The orchestrator calls this to tell us what to do when we find a new contact.
 * 
 * @param callback - Function to call when a new contact is found
 * 
 * Example usage:
 * setNewContactCallback(async (contact) => {
 *   await processNewContact(contact);
 * });
 */
export function setNewContactCallback(callback: NewContactCallback): void {
  newContactCallback = callback;
  logger.info('New contact callback registered');
}

/**
 * Check HubSpot for new contacts (Polling Mode)
 * 
 * This function:
 * 1. Calculates the time window to check (since last check, or last 15 minutes)
 * 2. Fetches contacts from HubSpot created in that window
 * 3. Filters contacts to only include those with required fields
 * 4. Checks Airtable to see if we've already processed them
 * 5. Calls the callback for any new contacts we haven't processed
 * 
 * This is called periodically by the main application (see index.ts)
 * 
 * @returns Number of new contacts found
 * 
 * Example usage:
 * const count = await checkForNewContacts();
 * console.log(`Found ${count} new contacts`);
 */
export async function checkForNewContacts(): Promise<number> {
  try {
    logger.info('Checking HubSpot for new contacts...');
    
    // Calculate the time window to check
    // If this is the first check, look back 15 minutes
    // Otherwise, look back since the last check
    const now = new Date();
    const checkWindowMinutes = config.hubspotPollInterval + 5; // Add buffer for safety
    
    let sinceTime: Date;
    if (lastCheckTime) {
      // Use the last check time
      sinceTime = lastCheckTime;
    } else {
      // First check - look back a bit further
      sinceTime = new Date(now.getTime() - checkWindowMinutes * 60 * 1000);
      logger.info(`First check - looking back ${checkWindowMinutes} minutes`);
    }
    
    // Update last check time to now (before we fetch, to avoid missing contacts)
    lastCheckTime = now;
    
    // Fetch contacts from HubSpot created since the check time
    const contacts = await getRecentContacts(sinceTime.toISOString());
    
    logger.info(`Found ${contacts.length} contact(s) in HubSpot since ${sinceTime.toISOString()}`);
    
    // Process each contact
    let newContactsCount = 0;
    for (const contact of contacts) {
      try {
        // Check if contact has required fields (name, email, phone)
        if (!hasRequiredFields(contact)) {
          logger.debug(`Skipping contact ${contact.id} - missing required fields`);
          continue;
        }
        
        // Check if we've already processed this contact
        const existing = await findByHubSpotId(contact.id);
        if (existing) {
          logger.debug(`Skipping contact ${contact.id} - already processed`);
          continue;
        }
        
        // This is a new contact we need to process!
        logger.info(`New contact found: ${formatFullName(contact)} (${contact.email})`);
        
        // Call the callback to process this contact
        if (newContactCallback) {
          await newContactCallback(contact);
          newContactsCount++;
        } else {
          logger.warn('No callback registered for new contacts!');
        }
      } catch (error: any) {
        // If processing one contact fails, log it but continue with others
        logger.error(`Error processing contact ${contact.id}:`, error);
      }
    }
    
    logger.info(`Processed ${newContactsCount} new contact(s)`);
    return newContactsCount;
  } catch (error: any) {
    logger.error('Error checking HubSpot for new contacts:', error);
    throw error;
  }
}

/**
 * Handle a webhook notification from HubSpot (Webhook Mode)
 * 
 * This function is called when HubSpot sends a webhook notification.
 * HubSpot sends webhooks when contacts are created or updated.
 * 
 * Webhook setup in HubSpot:
 * 1. Go to HubSpot Settings → Integrations → Private Apps
 * 2. Edit your private app
 * 3. Go to "Webhooks" tab
 * 4. Add a subscription for "contact.creation" and "contact.propertyChange"
 * 5. Set the webhook URL to your server endpoint (e.g., https://yourserver.com/webhook/hubspot)
 * 
 * Webhook payload structure:
 * {
 *   "eventId": "12345",
 *   "subscriptionId": "67890",
 *   "portalId": 123456,
 *   "occurredAt": 1234567890,
 *   "subscriptionType": "contact.creation",
 *   "attemptNumber": 1,
 *   "objectId": 12345, // This is the contact ID
 *   "properties": { ... }
 * }
 * 
 * @param webhookData - The webhook payload from HubSpot
 * @returns true if contact was processed, false if skipped
 * 
 * Example usage (in your webhook endpoint):
 * app.post('/webhook/hubspot', async (req, res) => {
 *   const processed = await handleHubSpotWebhook(req.body);
 *   res.status(200).json({ processed });
 * });
 */
export async function handleHubSpotWebhook(webhookData: any): Promise<boolean> {
  try {
    logger.info('Received HubSpot webhook:', webhookData.subscriptionType);
    
    // Extract the contact ID from the webhook
    const contactId = webhookData.objectId?.toString();
    if (!contactId) {
      logger.warn('Webhook missing contact ID');
      return false;
    }
    
    // Fetch the full contact details from HubSpot
    const contact = await getContactById(contactId);
    if (!contact) {
      logger.warn(`Contact ${contactId} not found in HubSpot`);
      return false;
    }
    
    // Check if contact has required fields
    if (!hasRequiredFields(contact)) {
      logger.debug(`Skipping contact ${contactId} - missing required fields`);
      return false;
    }
    
    // Check if we've already processed this contact
    const existing = await findByHubSpotId(contact.id);
    if (existing) {
      logger.debug(`Skipping contact ${contactId} - already processed`);
      return false;
    }
    
    // This is a new contact we need to process!
    logger.info(`New contact from webhook: ${formatFullName(contact)} (${contact.email})`);
    
    // Call the callback to process this contact
    if (newContactCallback) {
      await newContactCallback(contact);
      return true;
    } else {
      logger.warn('No callback registered for new contacts!');
      return false;
    }
  } catch (error: any) {
    logger.error('Error handling HubSpot webhook:', error);
    return false;
  }
}

/**
 * Start polling for new contacts
 * 
 * This sets up a timer that periodically checks HubSpot for new contacts.
 * The polling interval is set in the .env file (HUBSPOT_POLL_INTERVAL, in minutes).
 * 
 * This function runs continuously until stopPolling() is called.
 * 
 * Example usage:
 * startPolling();
 * // Later, to stop:
 * stopPolling();
 */
let pollingInterval: NodeJS.Timeout | null = null;

export function startPolling(): void {
  if (pollingInterval) {
    logger.warn('Polling is already running');
    return;
  }
  
  const intervalMs = config.hubspotPollInterval * 60 * 1000; // Convert minutes to milliseconds
  logger.info(`Starting HubSpot polling (every ${config.hubspotPollInterval} minutes)`);
  
  // Do an immediate check
  checkForNewContacts().catch((error) => {
    logger.error('Error in initial contact check:', error);
  });
  
  // Then set up the interval
  pollingInterval = setInterval(() => {
    checkForNewContacts().catch((error) => {
      logger.error('Error in polling check:', error);
    });
  }, intervalMs);
}

/**
 * Stop polling for new contacts
 * 
 * This stops the polling timer if it's running.
 */
export function stopPolling(): void {
  if (pollingInterval) {
    clearInterval(pollingInterval);
    pollingInterval = null;
    logger.info('Stopped HubSpot polling');
  }
}

/**
 * Reset the last check time
 * 
 * This is useful for testing or if you want to reprocess contacts.
 * After calling this, the next check will look back further in time.
 */
export function resetLastCheckTime(): void {
  lastCheckTime = null;
  logger.info('Reset last check time');
}
