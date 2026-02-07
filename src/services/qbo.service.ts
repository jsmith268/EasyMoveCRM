/**
 * QuickBooks Online (QBO) Service
 * 
 * This service handles interactions with QuickBooks Online API.
 * After ESS creates a customer and syncs it to QBO, we use this service to:
 * - Search for the customer in QBO
 * - Extract the QBO Customer ID
 * - Update the customer with HubSpot Contact ID (in custom fields)
 * 
 * QuickBooks Online API Basics:
 * - QBO uses OAuth 2.0 for authentication (more secure than API keys)
 * - You need to create an app in the Intuit Developer Portal
 * - The app gets OAuth credentials (Client ID, Client Secret)
 * - You authenticate to get an Access Token
 * - Access Tokens expire, so you may need to refresh them
 * 
 * Setting up QBO OAuth:
 * 1. Go to https://developer.intuit.com/
 * 2. Create a new app
 * 3. Get your Client ID and Client Secret
 * 4. Set up OAuth redirect URLs
 * 5. Authorize your app with your QBO company
 * 6. Get your Access Token and Realm ID (Company ID)
 * 7. Add these to your .env file
 * 
 * QBO Sandbox:
 * - Intuit provides a sandbox for testing
 * - Use sandbox credentials for testing
 * - Sandbox data is separate from production
 * - Recommended: Test in sandbox first!
 * 
 * QBO API Rate Limits:
 * - QBO has rate limits (typically 500 requests per minute)
 * - This service includes retry logic to handle rate limits
 * - We wait between retries to avoid hitting limits
 */

import axios, { AxiosInstance } from 'axios';
import { QBOCustomer } from '../types/customer.types';
import { config } from '../config/env.config';
import logger from '../utils/logger';

/**
 * Create an Axios instance for QBO API calls
 * 
 * Axios is a library for making HTTP requests.
 * We configure it with:
 * - Base URL for QBO API (v3 is the current version)
 * - Authorization header with access token
 * - Default headers that QBO expects
 * 
 * The base URL includes the Realm ID (Company ID) which identifies which QBO company to access.
 */
function createQBOClient(): AxiosInstance {
  // QBO API base URL format: https://sandbox-quickbooks.api.intuit.com/v3/company/{realmId}/
  // For production: https://quickbooks.api.intuit.com/v3/company/{realmId}/
  // We'll use production by default, but you can switch to sandbox for testing
  const baseURL = `https://quickbooks.api.intuit.com/v3/company/${config.qboRealmId}`;
  
  return axios.create({
    baseURL: baseURL,
    headers: {
      'Authorization': `Bearer ${config.qboAccessToken}`,
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    },
  });
}

/**
 * Search for a customer in QBO by email address
 * 
 * Email is usually the most reliable way to find a customer in QBO.
 * After ESS creates a customer and syncs it to QBO, we search for it by email.
 * 
 * QBO Query Language:
 * - QBO uses a SQL-like query language
 * - We use SELECT to get customer data
 * - We use WHERE to filter by email
 * - The query returns matching customers
 * 
 * @param email - The email address to search for
 * @returns The QBO customer if found, null if not found
 * 
 * Example usage:
 * const customer = await findCustomerByEmail('john@example.com');
 * if (customer) {
 *   console.log(`Found customer: ${customer.DisplayName}, ID: ${customer.Id}`);
 * }
 */
export async function findCustomerByEmail(email: string): Promise<QBOCustomer | null> {
  try {
    logger.info(`Searching QBO for customer with email: ${email}`);
    
    const client = createQBOClient();
    
    // QBO Query Language (SQL-like)
    // SELECT * FROM Customer - gets all customer fields
    // WHERE PrimaryEmailAddr = '{email}' - filters by email
    // STARTPOSITION 1 MAXRESULTS 1 - gets only the first result
    const query = `SELECT * FROM Customer WHERE PrimaryEmailAddr = '${email}' STARTPOSITION 1 MAXRESULTS 1`;
    
    // Make the API request
    // QBO uses GET requests with the query in the URL
    const response = await client.get('/query', {
      params: {
        query: query,
        minorversion: '65', // QBO API version (update if needed)
      },
    });
    
    // QBO returns data in QueryResponse.QueryResponse.Customer array
    const customers = response.data.QueryResponse?.Customer;
    
    if (!customers || customers.length === 0) {
      logger.info(`No QBO customer found with email: ${email}`);
      return null;
    }
    
    // QBO returns an array, but we only asked for 1 result, so take the first one
    const customer = customers[0];
    
    logger.info(`Found QBO customer: ${customer.DisplayName} (ID: ${customer.Id})`);
    
    return customer as QBOCustomer;
  } catch (error: any) {
    // Handle specific QBO error codes
    if (error.response) {
      const status = error.response.status;
      const errorData = error.response.data;
      
      if (status === 401) {
        logger.error('QBO authentication failed - check your access token');
        logger.error('You may need to refresh your access token');
      } else if (status === 400) {
        logger.error('QBO API error (bad request):', errorData);
      } else if (status === 429) {
        logger.error('QBO rate limit exceeded - too many requests');
        logger.error('Wait a bit and try again');
      } else {
        logger.error(`QBO API error (status ${status}):`, errorData);
      }
    } else {
      logger.error('Error searching QBO for customer:', error);
    }
    
    throw error;
  }
}

/**
 * Search for a customer in QBO by name
 * 
 * This is a fallback method if email search doesn't work.
 * Name search is less reliable because names might not match exactly.
 * 
 * @param firstName - Customer's first name
 * @param lastName - Customer's last name
 * @returns The QBO customer if found, null if not found
 * 
 * Example usage:
 * const customer = await findCustomerByName('John', 'Smith');
 */
export async function findCustomerByName(
  firstName: string,
  lastName: string
): Promise<QBOCustomer | null> {
  try {
    logger.info(`Searching QBO for customer: ${firstName} ${lastName}`);
    
    const client = createQBOClient();
    
    // Search by GivenName (first name) and FamilyName (last name)
    const query = `SELECT * FROM Customer WHERE GivenName = '${firstName}' AND FamilyName = '${lastName}' STARTPOSITION 1 MAXRESULTS 1`;
    
    const response = await client.get('/query', {
      params: {
        query: query,
        minorversion: '65',
      },
    });
    
    const customers = response.data.QueryResponse?.Customer;
    
    if (!customers || customers.length === 0) {
      logger.info(`No QBO customer found with name: ${firstName} ${lastName}`);
      return null;
    }
    
    const customer = customers[0];
    logger.info(`Found QBO customer: ${customer.DisplayName} (ID: ${customer.Id})`);
    
    return customer as QBOCustomer;
  } catch (error: any) {
    logger.error('Error searching QBO for customer by name:', error);
    throw error;
  }
}

/**
 * Wait for a customer to appear in QBO after ESS sync
 * 
 * After ESS creates a customer, it takes some time for ESS to sync to QBO.
 * This function polls QBO repeatedly, waiting for the customer to appear.
 * 
 * How it works:
 * 1. Wait for an initial delay (QBO_SYNC_WAIT_TIME seconds)
 * 2. Try to find the customer by email
 * 3. If not found, wait a bit and try again
 * 4. Repeat up to QBO_MAX_RETRIES times
 * 5. Return the customer if found, null if not found after all retries
 * 
 * @param email - The email address to search for
 * @param customerName - Customer name (for logging)
 * @returns The QBO customer if found, null if not found
 * 
 * Example usage:
 * const customer = await waitForCustomerInQBO('john@example.com', 'John Smith');
 * if (customer) {
 *   console.log(`Customer synced to QBO with ID: ${customer.Id}`);
 * }
 */
export async function waitForCustomerInQBO(
  email: string,
  customerName: string
): Promise<QBOCustomer | null> {
  logger.info(`Waiting for customer ${customerName} to sync to QBO...`);
  
  // Initial wait time (ESS needs time to sync)
  const initialWaitSeconds = config.qboSyncWaitTime;
  logger.info(`Waiting ${initialWaitSeconds} seconds for ESS to sync to QBO...`);
  await new Promise((resolve) => setTimeout(resolve, initialWaitSeconds * 1000));
  
  // Try to find the customer
  const maxRetries = config.qboMaxRetries;
  const retryDelaySeconds = 10; // Wait 10 seconds between retries
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    logger.info(`Attempt ${attempt}/${maxRetries}: Searching QBO for customer...`);
    
    try {
      const customer = await findCustomerByEmail(email);
      
      if (customer) {
        logger.info(`Customer found in QBO on attempt ${attempt}!`);
        return customer;
      }
      
      // Customer not found yet
      if (attempt < maxRetries) {
        logger.info(`Customer not found yet. Waiting ${retryDelaySeconds} seconds before retry...`);
        await new Promise((resolve) => setTimeout(resolve, retryDelaySeconds * 1000));
      }
    } catch (error: any) {
      // If it's a rate limit error, wait longer
      if (error.response?.status === 429) {
        logger.warn('Rate limit hit, waiting longer before retry...');
        await new Promise((resolve) => setTimeout(resolve, retryDelaySeconds * 2000));
      } else {
        // Other errors - log and continue retrying
        logger.warn(`Error on attempt ${attempt}:`, error.message);
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, retryDelaySeconds * 1000));
        }
      }
    }
  }
  
  // Customer not found after all retries
  logger.warn(`Customer ${customerName} not found in QBO after ${maxRetries} attempts`);
  logger.warn('This could mean:');
  logger.warn('1. ESS has not synced to QBO yet (wait longer)');
  logger.warn('2. Customer was created with a different email in QBO');
  logger.warn('3. There was an error syncing from ESS to QBO');
  
  return null;
}

/**
 * Update a QBO customer with HubSpot Contact ID
 * 
 * This adds the HubSpot Contact ID to the QBO customer's custom fields.
 * This creates a link between HubSpot and QBO so we can track customers across systems.
 * 
 * QBO Custom Fields:
 * - QBO Plus supports up to 3 custom fields per customer
 * - You need to create these fields in QBO first:
 *   1. Go to QBO Settings → Custom Fields
 *   2. Create a field called "ESS Customer ID"
 *   3. Create a field called "HubSpot Contact ID"
 * - The field names must match exactly what you use here
 * 
 * @param customerId - The QBO Customer ID
 * @param hubspotContactId - The HubSpot Contact ID to add
 * @returns true if update successful, false otherwise
 * 
 * Example usage:
 * await updateCustomerWithHubSpotId('145', '12345');
 */
export async function updateCustomerWithHubSpotId(
  customerId: string,
  hubspotContactId: string
): Promise<boolean> {
  try {
    logger.info(`Updating QBO customer ${customerId} with HubSpot Contact ID: ${hubspotContactId}`);
    
    const client = createQBOClient();
    
    // First, get the current customer data (we need the SyncToken for updates)
    const getResponse = await client.get(`/customer/${customerId}`, {
      params: {
        minorversion: '65',
      },
    });
    
    const customer = getResponse.data.QueryResponse.Customer[0];
    
    // Build the update payload
    // We need to include the SyncToken (for optimistic locking)
    // and add/update the custom field
    const updatePayload = {
      Id: customerId,
      SyncToken: customer.SyncToken, // Required for updates
      sparse: true, // Only update fields we specify
      CustomField: [
        {
          DefinitionId: '1', // You may need to get the actual DefinitionId from QBO
          Name: 'HubSpot Contact ID',
          StringValue: hubspotContactId,
        },
      ],
    };
    
    // Update the customer
    await client.post('/customer', updatePayload, {
      params: {
        minorversion: '65',
      },
    });
    
    logger.info(`Successfully updated QBO customer ${customerId} with HubSpot Contact ID`);
    return true;
  } catch (error: any) {
    logger.error(`Failed to update QBO customer ${customerId}:`, error);
    
    if (error.response) {
      logger.error('QBO API error:', error.response.data);
    }
    
    return false;
  }
}

/**
 * Get a customer by ID from QBO
 * 
 * This fetches a customer's full details using their QBO Customer ID.
 * 
 * @param customerId - The QBO Customer ID
 * @returns The QBO customer if found, null if not found
 */
export async function getCustomerById(customerId: string): Promise<QBOCustomer | null> {
  try {
    logger.debug(`Fetching QBO customer: ${customerId}`);
    
    const client = createQBOClient();
    
    const response = await client.get(`/customer/${customerId}`, {
      params: {
        minorversion: '65',
      },
    });
    
    const customers = response.data.QueryResponse?.Customer;
    
    if (!customers || customers.length === 0) {
      logger.debug(`QBO customer not found: ${customerId}`);
      return null;
    }
    
    return customers[0] as QBOCustomer;
  } catch (error: any) {
    if (error.response?.status === 404) {
      logger.debug(`QBO customer not found: ${customerId}`);
      return null;
    }
    
    logger.error(`Error fetching QBO customer ${customerId}:`, error);
    throw error;
  }
}
