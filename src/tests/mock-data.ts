/**
 * Mock Data for Testing
 * 
 * This file contains sample data that we use in our tests.
 * Instead of making real API calls to HubSpot, Airtable, QBO, etc.,
 * we use this mock data to test our code.
 * 
 * Why use mock data?
 * - Faster tests (no network calls)
 * - No cost (don't use API quotas)
 * - Reliable (always get the same data)
 * - Can test error scenarios easily
 * 
 * What's in this file:
 * - Sample HubSpot contacts (what HubSpot API returns)
 * - Sample Airtable records (what Airtable API returns)
 * - Sample QBO customers (what QBO API returns)
 * - Sample ESS customer data (what we send to ESS)
 * 
 * You can modify these to match your actual data structures.
 */

import { HubSpotContact } from '../types/customer.types';
import { AirtableCustomer } from '../types/customer.types';
import { QBOCustomer } from '../types/customer.types';
import { ESSCustomerData } from '../types/customer.types';

/**
 * Sample HubSpot Contact - Complete with all fields
 * 
 * This represents what we get from HubSpot's API when we fetch a contact.
 * Use this in tests that need a complete, valid contact.
 */
export const mockHubSpotContactComplete: HubSpotContact = {
  id: '12345',
  firstname: 'John',
  lastname: 'Smith',
  email: 'john.smith@example.com',
  phone: '555-123-4567',
  createdAt: '2025-01-15T10:00:00Z',
  updatedAt: '2025-01-15T10:00:00Z',
  ess_customer_id: undefined, // Not set yet
  qbo_customer_id: undefined, // Not set yet
};

/**
 * Sample HubSpot Contact - Missing phone (invalid)
 * 
 * Use this to test validation - contacts without phone should be skipped.
 */
export const mockHubSpotContactNoPhone: HubSpotContact = {
  id: '12346',
  firstname: 'Jane',
  lastname: 'Doe',
  email: 'jane.doe@example.com',
  phone: undefined, // Missing phone - should be rejected
  createdAt: '2025-01-15T10:05:00Z',
  updatedAt: '2025-01-15T10:05:00Z',
};

/**
 * Sample HubSpot Contact - Missing email (invalid)
 * 
 * Use this to test validation - contacts without email should be skipped.
 */
export const mockHubSpotContactNoEmail: HubSpotContact = {
  id: '12347',
  firstname: 'Bob',
  lastname: 'Johnson',
  email: undefined, // Missing email - should be rejected
  phone: '555-987-6543',
  createdAt: '2025-01-15T10:10:00Z',
  updatedAt: '2025-01-15T10:10:00Z',
};

/**
 * Sample HubSpot Contact - Only first name (valid)
 * 
 * Some contacts might only have a first name, which is okay.
 */
export const mockHubSpotContactFirstNameOnly: HubSpotContact = {
  id: '12348',
  firstname: 'Alice',
  lastname: undefined,
  email: 'alice@example.com',
  phone: '555-111-2222',
  createdAt: '2025-01-15T10:15:00Z',
  updatedAt: '2025-01-15T10:15:00Z',
};

/**
 * Array of multiple HubSpot contacts for testing
 */
export const mockHubSpotContacts: HubSpotContact[] = [
  mockHubSpotContactComplete,
  mockHubSpotContactNoPhone,
  mockHubSpotContactNoEmail,
  mockHubSpotContactFirstNameOnly,
];

/**
 * Sample Airtable Customer Record - Pending ESS
 * 
 * This represents a customer record in Airtable that's waiting to be created in ESS.
 */
export const mockAirtableCustomerPending: AirtableCustomer = {
  id: 'rec1234567890',
  hubspot_contact_id: '12345',
  customer_name: 'John Smith',
  email: 'john.smith@example.com',
  phone: '555-123-4567',
  ess_customer_id: undefined,
  qbo_customer_id: undefined,
  status: 'Pending ESS',
  created_at: '2025-01-15T10:20:00Z',
  last_updated: '2025-01-15T10:20:00Z',
};

/**
 * Sample Airtable Customer Record - ESS Created
 * 
 * This represents a customer that's been created in ESS but not yet found in QBO.
 */
export const mockAirtableCustomerESSCreated: AirtableCustomer = {
  id: 'rec1234567891',
  hubspot_contact_id: '12345',
  customer_name: 'John Smith',
  email: 'john.smith@example.com',
  phone: '555-123-4567',
  ess_customer_id: '1042', // ESS Customer ID
  qbo_customer_id: undefined,
  status: 'ESS Created',
  created_at: '2025-01-15T10:20:00Z',
  last_updated: '2025-01-15T10:25:00Z',
};

/**
 * Sample Airtable Customer Record - Complete
 * 
 * This represents a customer that's been fully processed through all systems.
 */
export const mockAirtableCustomerComplete: AirtableCustomer = {
  id: 'rec1234567892',
  hubspot_contact_id: '12345',
  customer_name: 'John Smith',
  email: 'john.smith@example.com',
  phone: '555-123-4567',
  ess_customer_id: '1042',
  qbo_customer_id: '145', // QBO Customer ID
  status: 'Complete',
  created_at: '2025-01-15T10:20:00Z',
  last_updated: '2025-01-15T10:35:00Z',
};

/**
 * Sample Airtable Customer Record - Error
 * 
 * This represents a customer that failed processing (check notes for error details).
 */
export const mockAirtableCustomerError: AirtableCustomer = {
  id: 'rec1234567893',
  hubspot_contact_id: '12346',
  customer_name: 'Jane Doe',
  email: 'jane.doe@example.com',
  phone: '555-987-6543',
  ess_customer_id: undefined,
  qbo_customer_id: undefined,
  status: 'Error',
  created_at: '2025-01-15T10:20:00Z',
  last_updated: '2025-01-15T10:21:00Z',
  notes: 'Error: Failed to create customer in ESS - Login failed',
};

/**
 * Sample QBO Customer
 * 
 * This represents what we get from QBO's API when we search for a customer.
 * QBO uses a different structure than HubSpot or Airtable.
 */
export const mockQBOCustomer: QBOCustomer = {
  Id: '145',
  DisplayName: 'John Smith - 1042', // ESS ID is embedded in display name
  GivenName: 'John',
  FamilyName: 'Smith',
  PrimaryEmailAddr: {
    Address: 'john.smith@example.com',
  },
  PrimaryPhone: {
    FreeFormNumber: '555-123-4567',
  },
  CustomField: [
    {
      DefinitionId: '1',
      Name: 'ESS Customer ID',
      StringValue: '1042',
    },
    {
      DefinitionId: '2',
      Name: 'HubSpot Contact ID',
      StringValue: '12345',
    },
  ],
};

/**
 * Sample ESS Customer Data
 * 
 * This is the data we send to ESS when creating a new customer.
 * It's simpler than the other formats - just name, email, and phone.
 */
export const mockESSCustomerData: ESSCustomerData = {
  name: 'John Smith',
  email: 'john.smith@example.com',
  phone: '555-123-4567',
};

/**
 * Generate a random HubSpot contact for testing
 * 
 * Useful when you need multiple unique contacts in tests.
 * 
 * @param index - Optional index to make the contact unique
 * @returns A new HubSpot contact with unique data
 */
export function generateMockHubSpotContact(index: number = 0): HubSpotContact {
  return {
    id: `1234${index}`,
    firstname: `Test${index}`,
    lastname: `User${index}`,
    email: `test${index}@example.com`,
    phone: `555-000-${String(index).padStart(4, '0')}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Generate a random Airtable customer for testing
 * 
 * @param index - Optional index to make the customer unique
 * @returns A new Airtable customer with unique data
 */
export function generateMockAirtableCustomer(index: number = 0): AirtableCustomer {
  return {
    id: `rec${index}`,
    hubspot_contact_id: `1234${index}`,
    customer_name: `Test User ${index}`,
    email: `test${index}@example.com`,
    phone: `555-000-${String(index).padStart(4, '0')}`,
    status: 'Pending ESS',
    created_at: new Date().toISOString(),
    last_updated: new Date().toISOString(),
  };
}
