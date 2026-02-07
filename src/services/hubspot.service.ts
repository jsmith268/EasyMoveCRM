/**
 * HubSpot Service - Core API Operations
 * 
 * This service handles basic HubSpot API operations like:
 * - Fetching contacts from HubSpot
 * - Updating contact properties (like ESS ID and QBO ID)
 * - Getting contact details
 * 
 * This service is used by the HubSpot Monitor Service (hubspot-monitor.service.ts)
 * which handles the polling and webhook logic.
 * 
 * HubSpot API Basics:
 * - HubSpot uses REST APIs (HTTP requests)
 * - You need an API key (private app access token)
 * - The API key must have the "contacts" scope enabled
 * - HubSpot Starter plan includes full API access
 * 
 * Getting your API key:
 * 1. Go to HubSpot Settings → Integrations → Private Apps
 * 2. Create a new private app
 * 3. Enable the "contacts" scope
 * 4. Copy the access token
 * 5. Add it to your .env file as HUBSPOT_API_KEY
 */

import { Client } from '@hubspot/api-client';
import { HubSpotContact } from '../types/customer.types';
import { config } from '../config/env.config';
import logger from '../utils/logger';

/**
 * Initialize HubSpot API client
 * 
 * This creates a connection to HubSpot using your API key.
 * The API key is read from the .env file (HUBSPOT_API_KEY).
 */
const hubspotClient = new Client({
  accessToken: config.hubspotApiKey,
});

/**
 * Fetch a contact by ID from HubSpot
 * 
 * This gets the full details of a contact using their HubSpot Contact ID.
 * 
 * @param contactId - The HubSpot Contact ID
 * @returns The contact data, or null if not found
 * 
 * Example usage:
 * const contact = await getContactById('12345');
 * if (contact) {
 *   console.log(`Found contact: ${contact.firstname} ${contact.lastname}`);
 * }
 */
export async function getContactById(contactId: string): Promise<HubSpotContact | null> {
  try {
    logger.debug(`Fetching HubSpot contact: ${contactId}`);
    
    // HubSpot API call to get a contact by ID
    // We request specific properties to get the data we need
    const apiResponse = await hubspotClient.crm.contacts.basicApi.getById(
      contactId,
      [
        'firstname',
        'lastname',
        'email',
        'phone',
        'ess_customer_id', // Custom property
        'qbo_customer_id', // Custom property
      ]
    );
    
    // Convert HubSpot's format to our format
    const contact: HubSpotContact = {
      id: apiResponse.id,
      firstname: apiResponse.properties.firstname || undefined,
      lastname: apiResponse.properties.lastname || undefined,
      email: apiResponse.properties.email || undefined,
      phone: apiResponse.properties.phone || undefined,
      createdAt: apiResponse.createdAt || new Date().toISOString(),
      updatedAt: apiResponse.updatedAt || new Date().toISOString(),
      ess_customer_id: apiResponse.properties.ess_customer_id || undefined,
      qbo_customer_id: apiResponse.properties.qbo_customer_id || undefined,
    };
    
    logger.debug(`Successfully fetched HubSpot contact: ${contactId}`);
    return contact;
  } catch (error: any) {
    // HubSpot returns 404 if contact not found
    if (error.code === 404) {
      logger.debug(`HubSpot contact not found: ${contactId}`);
      return null;
    }
    
    logger.error(`Failed to fetch HubSpot contact ${contactId}:`, error);
    throw error;
  }
}

/**
 * Search for contacts by email address
 * 
 * This is useful for finding existing contacts when we have an email.
 * Email is usually unique, so it's a good way to identify contacts.
 * 
 * @param email - The email address to search for
 * @returns Array of matching contacts (usually just one)
 * 
 * Example usage:
 * const contacts = await searchContactsByEmail('john@example.com');
 * if (contacts.length > 0) {
 *   console.log('Found existing contact');
 * }
 */
export async function searchContactsByEmail(email: string): Promise<HubSpotContact[]> {
  try {
    logger.debug(`Searching HubSpot for email: ${email}`);
    
    // HubSpot's search API lets us search by email
    const searchRequest = {
      filterGroups: [
        {
          filters: [
            {
              propertyName: 'email',
              operator: 'EQ' as const,
              value: email,
            },
          ],
        },
      ],
      properties: ['firstname', 'lastname', 'email', 'phone', 'ess_customer_id', 'qbo_customer_id'],
      limit: 10, // Maximum number of results
    };
    
    const apiResponse = await hubspotClient.crm.contacts.searchApi.doSearch(searchRequest);
    
    // Convert HubSpot's format to our format
    const contacts: HubSpotContact[] = apiResponse.results.map((result: any) => ({
      id: result.id,
      firstname: result.properties.firstname || undefined,
      lastname: result.properties.lastname || undefined,
      email: result.properties.email || undefined,
      phone: result.properties.phone || undefined,
      createdAt: result.createdAt || new Date().toISOString(),
      updatedAt: result.updatedAt || new Date().toISOString(),
      ess_customer_id: result.properties.ess_customer_id || undefined,
      qbo_customer_id: result.properties.qbo_customer_id || undefined,
    }));
    
    logger.debug(`Found ${contacts.length} HubSpot contact(s) with email: ${email}`);
    return contacts;
  } catch (error: any) {
    logger.error(`Failed to search HubSpot for email ${email}:`, error);
    throw error;
  }
}

/**
 * Get recently created contacts from HubSpot
 * 
 * This fetches contacts that were created within a specific time window.
 * Used by the polling mechanism to find new contacts.
 * 
 * @param since - ISO timestamp string (e.g., "2025-01-01T00:00:00Z")
 *                Only contacts created after this time will be returned
 * @param limit - Maximum number of contacts to return (default: 100)
 * @returns Array of contacts created since the specified time
 * 
 * Example usage:
 * const recentContacts = await getRecentContacts('2025-01-15T00:00:00Z');
 * console.log(`Found ${recentContacts.length} new contacts`);
 */
export async function getRecentContacts(
  since: string,
  limit: number = 100
): Promise<HubSpotContact[]> {
  try {
    logger.debug(`Fetching HubSpot contacts created since: ${since}`);
    
    // HubSpot's search API with a date filter
    const searchRequest = {
      filterGroups: [
        {
          filters: [
            {
              propertyName: 'createdate',
              operator: 'GTE' as const, // Greater than or equal to
              value: new Date(since).getTime().toString(), // HubSpot expects timestamp in milliseconds
            },
          ],
        },
      ],
      properties: ['firstname', 'lastname', 'email', 'phone', 'ess_customer_id', 'qbo_customer_id'],
      limit: limit,
      sorts: [
        {
          propertyName: 'createdate',
          direction: 'DESCENDING' as const, // Most recent first
        },
      ],
    };
    
    const apiResponse = await hubspotClient.crm.contacts.searchApi.doSearch(searchRequest);
    
    // Convert to our format
    const contacts: HubSpotContact[] = apiResponse.results.map((result: any) => ({
      id: result.id,
      firstname: result.properties.firstname || undefined,
      lastname: result.properties.lastname || undefined,
      email: result.properties.email || undefined,
      phone: result.properties.phone || undefined,
      createdAt: result.createdAt || new Date().toISOString(),
      updatedAt: result.updatedAt || new Date().toISOString(),
      ess_customer_id: result.properties.ess_customer_id || undefined,
      qbo_customer_id: result.properties.qbo_customer_id || undefined,
    }));
    
    logger.info(`Found ${contacts.length} HubSpot contact(s) created since ${since}`);
    return contacts;
  } catch (error: any) {
    logger.error(`Failed to fetch recent HubSpot contacts:`, error);
    throw error;
  }
}

/**
 * Update a contact's custom properties in HubSpot
 * 
 * This is used to update the ESS Customer ID and QBO Customer ID
 * in HubSpot after we've created/synced the customer in those systems.
 * 
 * @param contactId - The HubSpot Contact ID to update
 * @param properties - Object with property names and values to update
 * 
 * Example usage:
 * await updateContactProperties('12345', {
 *   ess_customer_id: '1042',
 *   qbo_customer_id: '145'
 * });
 */
export async function updateContactProperties(
  contactId: string,
  properties: {
    ess_customer_id?: string;
    qbo_customer_id?: string;
  }
): Promise<void> {
  try {
    logger.info(`Updating HubSpot contact ${contactId} with properties:`, properties);
    
    // Build the properties object for HubSpot
    const hubspotProperties: Record<string, string> = {};
    
    if (properties.ess_customer_id !== undefined) {
      hubspotProperties.ess_customer_id = properties.ess_customer_id;
    }
    if (properties.qbo_customer_id !== undefined) {
      hubspotProperties.qbo_customer_id = properties.qbo_customer_id;
    }
    
    // Update the contact
    await hubspotClient.crm.contacts.basicApi.update(contactId, {
      properties: hubspotProperties,
    });
    
    logger.info(`Successfully updated HubSpot contact ${contactId}`);
  } catch (error: any) {
    logger.error(`Failed to update HubSpot contact ${contactId}:`, error);
    throw error;
  }
}

/**
 * Check if a contact has all required fields
 * 
 * For our automation to work, a contact must have:
 * - firstname OR lastname (at least one name field)
 * - email
 * - phone
 * 
 * This function validates that a contact has these fields before processing.
 * 
 * @param contact - The contact to validate
 * @returns true if contact has all required fields, false otherwise
 * 
 * Example usage:
 * if (hasRequiredFields(contact)) {
 *   // Process this contact
 * } else {
 *   // Skip this contact, log why
 * }
 */
export function hasRequiredFields(contact: HubSpotContact): boolean {
  // Must have at least firstname or lastname
  const hasName = !!(contact.firstname || contact.lastname);
  
  // Must have email
  const hasEmail = !!contact.email;
  
  // Must have phone
  const hasPhone = !!contact.phone;
  
  const isValid = hasName && hasEmail && hasPhone;
  
  if (!isValid) {
    logger.debug(`Contact ${contact.id} missing required fields:`, {
      hasName,
      hasEmail,
      hasPhone,
    });
  }
  
  return isValid;
}

/**
 * Format a contact's full name
 * 
 * Combines firstname and lastname into a single full name string.
 * Handles cases where one or both names might be missing.
 * 
 * @param contact - The contact to format
 * @returns The full name string
 * 
 * Example usage:
 * const fullName = formatFullName(contact);
 * // Returns: "John Smith" or "John" or "Smith" or "Unknown"
 */
export function formatFullName(contact: HubSpotContact): string {
  const parts: string[] = [];
  
  if (contact.firstname) {
    parts.push(contact.firstname);
  }
  if (contact.lastname) {
    parts.push(contact.lastname);
  }
  
  // If we have at least one name, return it
  // Otherwise return "Unknown" as a fallback
  return parts.length > 0 ? parts.join(' ') : 'Unknown';
}
