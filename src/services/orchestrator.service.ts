/**
 * Orchestrator Service
 * 
 * This is the "conductor" of the entire automation.
 * It coordinates all the other services in the correct order to complete the workflow.
 * 
 * The Complete Workflow:
 * 
 * 1. HubSpot Monitor detects a new contact
 *    ↓
 * 2. Validate contact has required fields (name, email, phone)
 *    ↓
 * 3. Check Airtable to see if we've already processed this contact
 *    ↓
 * 4. Create record in Airtable with status "Pending ESS"
 *    ↓
 * 5. Run ESS browser automation to create customer in ESS
 *    ↓
 * 6. Extract ESS Customer ID
 *    ↓
 * 7. Update Airtable with ESS ID, status "ESS Created"
 *    ↓
 * 8. Wait for ESS to sync to QBO (ESS automatically syncs to QBO)
 *    ↓
 * 9. Search QBO for the customer by email
 *    ↓
 * 10. Extract QBO Customer ID
 *     ↓
 * 11. Update Airtable with QBO ID, status "Complete"
 *     ↓
 * 12. Update HubSpot contact with ESS ID and QBO ID in custom properties
 * 
 * Error Handling:
 * - If any step fails, we log the error to Airtable's notes field
 * - We update the status to "Error" so you can see what failed
 * - The automation continues processing other contacts even if one fails
 * 
 * Status Tracking:
 * - "Pending ESS" - Contact found, waiting to create in ESS
 * - "ESS Created" - Customer created in ESS, waiting for QBO sync
 * - "QBO Synced" - Customer found in QBO, IDs being updated
 * - "Complete" - All systems synced, all IDs recorded
 * - "Error" - Something went wrong (check notes field for details)
 */

import { HubSpotContact } from '../types/customer.types';
import { formatFullName } from './hubspot.service';
import {
  createCustomer as createAirtableCustomer,
  updateCustomer as updateAirtableCustomer,
  findByHubSpotId,
} from './airtable.service';
import { createCustomerInESS } from './ess-browser-automation.service';
import {
  waitForCustomerInQBO,
  updateCustomerWithHubSpotId,
} from './qbo.service';
import { updateContactProperties } from './hubspot.service';
import logger from '../utils/logger';

/**
 * Process a new contact from HubSpot through the complete workflow
 * 
 * This is the main function that processes a single contact.
 * It's called by the HubSpot Monitor when a new contact is detected.
 * 
 * @param contact - The HubSpot contact to process
 * @returns true if processing completed successfully, false if there was an error
 * 
 * Example usage:
 * const success = await processNewContact(hubspotContact);
 * if (success) {
 *   console.log('Contact processed successfully!');
 * }
 */
export async function processNewContact(contact: HubSpotContact): Promise<boolean> {
  const customerName = formatFullName(contact);
  const customerEmail = contact.email || 'unknown';
  
  logger.info(`========================================`);
  logger.info(`Processing new contact: ${customerName} (${customerEmail})`);
  logger.info(`HubSpot Contact ID: ${contact.id}`);
  logger.info(`========================================`);
  
  let airtableRecordId: string | undefined;
  
  try {
    // Step 1: Check if we've already processed this contact
    logger.info('Step 1: Checking if contact already exists in Airtable...');
    const existing = await findByHubSpotId(contact.id);
    
    if (existing) {
      logger.info(`Contact already exists in Airtable (status: ${existing.status})`);
      
      // If it's already complete, skip it
      if (existing.status === 'Complete') {
        logger.info('Contact already fully processed, skipping...');
        return true;
      }
      
      // If it's in progress, we might want to retry or skip
      // For now, we'll skip to avoid duplicates
      logger.info('Contact is in progress, skipping to avoid duplicate processing...');
      return true;
    }
    
    // Step 2: Create record in Airtable with status "Pending ESS"
    logger.info('Step 2: Creating record in Airtable...');
    const airtableRecord = await createAirtableCustomer({
      hubspot_contact_id: contact.id,
      customer_name: customerName,
      email: customerEmail,
      phone: contact.phone || '',
      status: 'Pending ESS',
      created_at: new Date().toISOString(),
      last_updated: new Date().toISOString(),
    });
    
    airtableRecordId = airtableRecord.id;
    logger.info(`Airtable record created with ID: ${airtableRecordId}`);
    
    // Step 3: Create customer in ESS
    logger.info('Step 3: Creating customer in ESS...');
    const essCustomerId = await createCustomerInESS({
      name: customerName,
      email: customerEmail,
      phone: contact.phone || '',
    });
    
    if (!essCustomerId) {
      throw new Error('Failed to create customer in ESS');
    }
    
    logger.info(`Customer created in ESS with ID: ${essCustomerId}`);
    
    // Step 4: Update Airtable with ESS ID, status "ESS Created"
    logger.info('Step 4: Updating Airtable with ESS Customer ID...');
    await updateAirtableCustomer(airtableRecordId, {
      ess_customer_id: essCustomerId,
      status: 'ESS Created',
    });
    logger.info('Airtable updated with ESS Customer ID');
    
    // Step 5: Wait for ESS to sync to QBO and find the customer
    logger.info('Step 5: Waiting for customer to sync to QBO...');
    const qboCustomer = await waitForCustomerInQBO(customerEmail, customerName);
    
    if (!qboCustomer) {
      throw new Error('Customer not found in QBO after waiting');
    }
    
    const qboCustomerId = qboCustomer.Id;
    logger.info(`Customer found in QBO with ID: ${qboCustomerId}`);
    
    // Step 6: Update Airtable with QBO ID, status "QBO Synced"
    logger.info('Step 6: Updating Airtable with QBO Customer ID...');
    await updateAirtableCustomer(airtableRecordId, {
      qbo_customer_id: qboCustomerId,
      status: 'QBO Synced',
    });
    logger.info('Airtable updated with QBO Customer ID');
    
    // Step 7: Update HubSpot contact with ESS ID and QBO ID
    logger.info('Step 7: Updating HubSpot contact with ESS and QBO IDs...');
    await updateContactProperties(contact.id, {
      ess_customer_id: essCustomerId,
      qbo_customer_id: qboCustomerId,
    });
    logger.info('HubSpot contact updated');
    
    // Step 8: Mark as complete in Airtable
    logger.info('Step 8: Marking process as complete...');
    await updateAirtableCustomer(airtableRecordId, {
      status: 'Complete',
    });
    
    logger.info(`========================================`);
    logger.info(`✅ Successfully processed contact: ${customerName}`);
    logger.info(`   HubSpot ID: ${contact.id}`);
    logger.info(`   ESS ID: ${essCustomerId}`);
    logger.info(`   QBO ID: ${qboCustomerId}`);
    logger.info(`========================================`);
    
    return true;
  } catch (error: any) {
    logger.error(`========================================`);
    logger.error(`❌ Error processing contact: ${customerName}`);
    logger.error(`   Error: ${error.message}`);
    logger.error(`========================================`);
    
    // Update Airtable with error status and error message
    if (airtableRecordId) {
      try {
        await updateAirtableCustomer(airtableRecordId, {
          status: 'Error',
          notes: `Error: ${error.message}\nStack: ${error.stack || 'No stack trace'}`,
        });
        logger.info('Error logged to Airtable');
      } catch (updateError) {
        logger.error('Failed to update Airtable with error status:', updateError);
      }
    }
    
    return false;
  }
}

/**
 * Retry processing a contact that previously failed
 * 
 * This is useful if a contact failed due to a temporary error
 * (e.g., network issue, QBO not synced yet).
 * 
 * @param hubspotContactId - The HubSpot Contact ID to retry
 * @returns true if retry successful, false otherwise
 */
export async function retryFailedContact(hubspotContactId: string): Promise<boolean> {
  try {
    logger.info(`Retrying processing for contact: ${hubspotContactId}`);
    
    // Get the contact from Airtable
    const airtableRecord = await findByHubSpotId(hubspotContactId);
    if (!airtableRecord) {
      logger.error(`Contact ${hubspotContactId} not found in Airtable`);
      return false;
    }
    
    // Reconstruct the HubSpot contact object
    // Note: We'd need to fetch from HubSpot if we need full details
    // For now, we'll use what we have in Airtable
    const contact: HubSpotContact = {
      id: airtableRecord.hubspot_contact_id,
      firstname: airtableRecord.customer_name.split(' ')[0],
      lastname: airtableRecord.customer_name.split(' ').slice(1).join(' '),
      email: airtableRecord.email,
      phone: airtableRecord.phone,
      createdAt: airtableRecord.created_at,
      updatedAt: airtableRecord.last_updated,
      ess_customer_id: airtableRecord.ess_customer_id,
      qbo_customer_id: airtableRecord.qbo_customer_id,
    };
    
    // Process the contact again
    return await processNewContact(contact);
  } catch (error: any) {
    logger.error(`Error retrying contact ${hubspotContactId}:`, error);
    return false;
  }
}

/**
 * Get processing statistics
 * 
 * This returns counts of contacts in each status.
 * Useful for monitoring and reporting.
 * 
 * @returns Object with counts for each status
 */
export async function getProcessingStats(): Promise<{
  pending: number;
  essCreated: number;
  qboSynced: number;
  complete: number;
  error: number;
  total: number;
}> {
  const { findByStatus } = await import('./airtable.service');
  
  const [pending, essCreated, qboSynced, complete, error] = await Promise.all([
    findByStatus('Pending ESS'),
    findByStatus('ESS Created'),
    findByStatus('QBO Synced'),
    findByStatus('Complete'),
    findByStatus('Error'),
  ]);
  
  return {
    pending: pending.length,
    essCreated: essCreated.length,
    qboSynced: qboSynced.length,
    complete: complete.length,
    error: error.length,
    total: pending.length + essCreated.length + qboSynced.length + complete.length + error.length,
  };
}
