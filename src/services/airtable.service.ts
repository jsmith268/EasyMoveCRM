/**
 * Airtable Service
 * 
 * This service handles all interactions with Airtable, our master database.
 * Airtable stores customer records and tracks the sync status between HubSpot, ESS, and QBO.
 * 
 * What this service does:
 * - Creates new customer records in Airtable
 * - Updates existing records (e.g., when ESS ID or QBO ID is found)
 * - Searches for existing records to avoid duplicates
 * - Manages the sync status of each customer
 * 
 * How Airtable works:
 * - Airtable is like a spreadsheet with an API
 * - Each "base" contains "tables" (like sheets in Excel)
 * - Each row in a table is a "record"
 * - Each column is a "field"
 * 
 * Before using this service:
 * 1. Create an Airtable base
 * 2. Create a table called "Customers" (or whatever you set in AIRTABLE_TABLE_NAME)
 * 3. Add the required fields (see the AirtableCustomer interface in types/customer.types.ts)
 * 4. Get your API key from https://airtable.com/create/tokens
 * 5. Get your Base ID from https://airtable.com/api (select your base)
 */

import Airtable from 'airtable';
import { AirtableCustomer } from '../types/customer.types';
import { config } from '../config/env.config';
import logger from '../utils/logger';

/**
 * Initialize Airtable connection
 * 
 * This creates a connection to your Airtable base using your API key.
 * The API key is read from the .env file (AIRTABLE_API_KEY).
 */
const base = new Airtable({
  apiKey: config.airtableApiKey,
}).base(config.airtableBaseId);

/**
 * Get the Airtable table we're working with
 * 
 * The table name is set in the .env file (AIRTABLE_TABLE_NAME).
 * Default is "Customers" but you can change it if needed.
 */
const table = base(config.airtableTableName);

/**
 * Create a new customer record in Airtable
 * 
 * This is called when we first detect a new customer from HubSpot.
 * The record starts with status "Pending ESS" and will be updated
 * as the customer moves through the sync process.
 * 
 * @param customerData - The customer data to create (from HubSpot)
 * @returns The created Airtable record with its ID
 * 
 * Example usage:
 * const record = await createCustomer({
 *   hubspot_contact_id: '12345',
 *   customer_name: 'John Smith',
 *   email: 'john@example.com',
 *   phone: '555-123-4567',
 *   status: 'Pending ESS',
 *   created_at: new Date().toISOString(),
 *   last_updated: new Date().toISOString()
 * });
 */
export async function createCustomer(
  customerData: Omit<AirtableCustomer, 'id'>
): Promise<AirtableCustomer> {
  try {
    logger.info(`Creating Airtable record for customer: ${customerData.customer_name}`);
    
    // Airtable expects field names to match exactly what's in your table
    // Make sure your Airtable table has these exact field names:
    // - hubspot_contact_id
    // - customer_name
    // - email
    // - phone
    // - ess_customer_id (optional, will be empty initially)
    // - qbo_customer_id (optional, will be empty initially)
    // - status
    // - created_at
    // - last_updated
    // - notes (optional)
    
    const fields: Record<string, any> = {
      hubspot_contact_id: customerData.hubspot_contact_id,
      customer_name: customerData.customer_name,
      email: customerData.email,
      phone: customerData.phone,
      status: customerData.status,
      created_at: customerData.created_at,
      last_updated: customerData.last_updated,
    };
    
    // Only add optional fields if they have values
    if (customerData.ess_customer_id) {
      fields.ess_customer_id = customerData.ess_customer_id;
    }
    if (customerData.qbo_customer_id) {
      fields.qbo_customer_id = customerData.qbo_customer_id;
    }
    if (customerData.notes) {
      fields.notes = customerData.notes;
    }
    
    // Create the record in Airtable
    // Airtable returns the created record with an ID
    const record = await table.create(fields);
    
    logger.info(`Successfully created Airtable record with ID: ${record.id}`);
    
    // Convert Airtable record format to our AirtableCustomer format
    return {
      id: record.id,
      hubspot_contact_id: record.fields.hubspot_contact_id as string,
      customer_name: record.fields.customer_name as string,
      email: record.fields.email as string,
      phone: record.fields.phone as string,
      ess_customer_id: record.fields.ess_customer_id as string | undefined,
      qbo_customer_id: record.fields.qbo_customer_id as string | undefined,
      status: record.fields.status as AirtableCustomer['status'],
      created_at: record.fields.created_at as string,
      last_updated: record.fields.last_updated as string,
      notes: record.fields.notes as string | undefined,
    };
  } catch (error: any) {
    logger.error(`Failed to create Airtable record for ${customerData.customer_name}:`, error);
    
    // Airtable API errors are usually descriptive
    if (error.error) {
      logger.error(`Airtable error: ${error.error}`);
    }
    
    throw error;
  }
}

/**
 * Update an existing customer record in Airtable
 * 
 * This is called when we need to update a record, for example:
 * - When we get the ESS customer ID after creating the customer in ESS
 * - When we get the QBO customer ID after ESS syncs to QBO
 * - When we need to update the status
 * - When we need to add error notes
 * 
 * @param recordId - The Airtable record ID (from the 'id' field)
 * @param updates - The fields to update (only include fields that changed)
 * @returns The updated Airtable record
 * 
 * Example usage:
 * await updateCustomer('rec123456', {
 *   ess_customer_id: '1042',
 *   status: 'ESS Created',
 *   last_updated: new Date().toISOString()
 * });
 */
export async function updateCustomer(
  recordId: string,
  updates: Partial<AirtableCustomer>
): Promise<AirtableCustomer> {
  try {
    logger.info(`Updating Airtable record ${recordId}`);
    
    // Build the fields object with only the fields we want to update
    const fields: Record<string, any> = {};
    
    // Only include fields that are being updated
    if (updates.ess_customer_id !== undefined) {
      fields.ess_customer_id = updates.ess_customer_id;
    }
    if (updates.qbo_customer_id !== undefined) {
      fields.qbo_customer_id = updates.qbo_customer_id;
    }
    if (updates.status !== undefined) {
      fields.status = updates.status;
    }
    if (updates.notes !== undefined) {
      fields.notes = updates.notes;
    }
    
    // Always update the last_updated timestamp
    fields.last_updated = new Date().toISOString();
    
    // Update the record in Airtable
    const record = await table.update(recordId, fields);
    
    logger.info(`Successfully updated Airtable record ${recordId}`);
    
    // Convert back to our format
    return {
      id: record.id,
      hubspot_contact_id: record.fields.hubspot_contact_id as string,
      customer_name: record.fields.customer_name as string,
      email: record.fields.email as string,
      phone: record.fields.phone as string,
      ess_customer_id: record.fields.ess_customer_id as string | undefined,
      qbo_customer_id: record.fields.qbo_customer_id as string | undefined,
      status: record.fields.status as AirtableCustomer['status'],
      created_at: record.fields.created_at as string,
      last_updated: record.fields.last_updated as string,
      notes: record.fields.notes as string | undefined,
    };
  } catch (error: any) {
    logger.error(`Failed to update Airtable record ${recordId}:`, error);
    
    if (error.error) {
      logger.error(`Airtable error: ${error.error}`);
    }
    
    throw error;
  }
}

/**
 * Find a customer record by HubSpot Contact ID
 * 
 * This is used to check if we've already processed a HubSpot contact.
 * We don't want to create duplicate records in Airtable.
 * 
 * @param hubspotContactId - The HubSpot Contact ID to search for
 * @returns The Airtable record if found, null if not found
 * 
 * Example usage:
 * const existing = await findByHubSpotId('12345');
 * if (existing) {
 *   console.log('Customer already exists in Airtable');
 * }
 */
export async function findByHubSpotId(
  hubspotContactId: string
): Promise<AirtableCustomer | null> {
  try {
    logger.debug(`Searching Airtable for HubSpot Contact ID: ${hubspotContactId}`);
    
    // Airtable's select method lets us filter records
    // We're looking for records where hubspot_contact_id matches
    const records = await table
      .select({
        filterByFormula: `{hubspot_contact_id} = "${hubspotContactId}"`,
        maxRecords: 1, // We only need one record
      })
      .firstPage();
    
    if (records.length === 0) {
      logger.debug(`No Airtable record found for HubSpot Contact ID: ${hubspotContactId}`);
      return null;
    }
    
    // Convert the first matching record to our format
    const record = records[0];
    return {
      id: record.id,
      hubspot_contact_id: record.fields.hubspot_contact_id as string,
      customer_name: record.fields.customer_name as string,
      email: record.fields.email as string,
      phone: record.fields.phone as string,
      ess_customer_id: record.fields.ess_customer_id as string | undefined,
      qbo_customer_id: record.fields.qbo_customer_id as string | undefined,
      status: record.fields.status as AirtableCustomer['status'],
      created_at: record.fields.created_at as string,
      last_updated: record.fields.last_updated as string,
      notes: record.fields.notes as string | undefined,
    };
  } catch (error: any) {
    logger.error(`Failed to search Airtable for HubSpot Contact ID ${hubspotContactId}:`, error);
    throw error;
  }
}

/**
 * Find a customer record by email address
 * 
 * This is used to check for duplicates or find existing customers.
 * Email is usually unique, so it's a good way to identify customers.
 * 
 * @param email - The email address to search for
 * @returns The Airtable record if found, null if not found
 * 
 * Example usage:
 * const existing = await findByEmail('john@example.com');
 * if (existing) {
 *   console.log('Customer with this email already exists');
 * }
 */
export async function findByEmail(email: string): Promise<AirtableCustomer | null> {
  try {
    logger.debug(`Searching Airtable for email: ${email}`);
    
    // Search for records where email matches (case-insensitive)
    const records = await table
      .select({
        filterByFormula: `LOWER({email}) = LOWER("${email.toLowerCase()}")`,
        maxRecords: 1,
      })
      .firstPage();
    
    if (records.length === 0) {
      logger.debug(`No Airtable record found for email: ${email}`);
      return null;
    }
    
    const record = records[0];
    return {
      id: record.id,
      hubspot_contact_id: record.fields.hubspot_contact_id as string,
      customer_name: record.fields.customer_name as string,
      email: record.fields.email as string,
      phone: record.fields.phone as string,
      ess_customer_id: record.fields.ess_customer_id as string | undefined,
      qbo_customer_id: record.fields.qbo_customer_id as string | undefined,
      status: record.fields.status as AirtableCustomer['status'],
      created_at: record.fields.created_at as string,
      last_updated: record.fields.last_updated as string,
      notes: record.fields.notes as string | undefined,
    };
  } catch (error: any) {
    logger.error(`Failed to search Airtable for email ${email}:`, error);
    throw error;
  }
}

/**
 * Get all customers with a specific status
 * 
 * This is useful for:
 * - Finding customers that need processing (status = "Pending ESS")
 * - Finding customers that failed (status = "Error")
 * - Generating reports
 * 
 * @param status - The status to filter by
 * @returns Array of customer records with that status
 * 
 * Example usage:
 * const pending = await findByStatus('Pending ESS');
 * console.log(`Found ${pending.length} customers waiting for ESS creation`);
 */
export async function findByStatus(
  status: AirtableCustomer['status']
): Promise<AirtableCustomer[]> {
  try {
    logger.debug(`Searching Airtable for customers with status: ${status}`);
    
    const records = await table
      .select({
        filterByFormula: `{status} = "${status}"`,
      })
      .all();
    
    // Convert all records to our format
    return records.map((record) => ({
      id: record.id,
      hubspot_contact_id: record.fields.hubspot_contact_id as string,
      customer_name: record.fields.customer_name as string,
      email: record.fields.email as string,
      phone: record.fields.phone as string,
      ess_customer_id: record.fields.ess_customer_id as string | undefined,
      qbo_customer_id: record.fields.qbo_customer_id as string | undefined,
      status: record.fields.status as AirtableCustomer['status'],
      created_at: record.fields.created_at as string,
      last_updated: record.fields.last_updated as string,
      notes: record.fields.notes as string | undefined,
    }));
  } catch (error: any) {
    logger.error(`Failed to search Airtable for status ${status}:`, error);
    throw error;
  }
}
