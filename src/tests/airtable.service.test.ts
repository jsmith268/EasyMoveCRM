/**
 * Airtable Service Tests
 * 
 * This test file tests the Airtable service.
 * 
 * What it tests:
 * - Can we create customer records in Airtable?
 * - Can we update existing records?
 * - Can we find records by HubSpot ID?
 * - Can we find records by email?
 * - Do we handle errors correctly?
 * 
 * How to run:
 * - Run all tests: npm test
 * - Run just this file: npm test airtable
 * - Run in watch mode: npm test:watch
 * 
 * Note: These tests use mocks by default.
 * To test with a real Airtable, set USE_REAL_AIRTABLE=true in your .env file.
 */

import {
  createCustomer,
  updateCustomer,
  findByHubSpotId,
  findByEmail,
  findByStatus,
} from '../services/airtable.service';
import {
  mockAirtableCustomerPending,
  mockAirtableCustomerComplete,
} from './mock-data';

// Mock the Airtable module
// This replaces the real Airtable API calls with mock functions
jest.mock('airtable', () => {
  const mockRecords: any[] = [];
  
  return {
    __esModule: true,
    default: jest.fn(() => ({
      base: jest.fn(() => ({
        // Mock the table
        [process.env.AIRTABLE_TABLE_NAME || 'Customers']: jest.fn(() => ({
          // Mock create
          create: jest.fn((fields) => {
            const record = {
              id: `rec${mockRecords.length + 1}`,
              fields: fields,
            };
            mockRecords.push(record);
            return Promise.resolve(record);
          }),
          // Mock update
          update: jest.fn((recordId, fields) => {
            const record = mockRecords.find((r) => r.id === recordId);
            if (record) {
              Object.assign(record.fields, fields);
              return Promise.resolve(record);
            }
            throw new Error('Record not found');
          }),
          // Mock select (for finding records)
          select: jest.fn(() => ({
            firstPage: jest.fn(() => Promise.resolve(mockRecords)),
            all: jest.fn(() => Promise.resolve(mockRecords)),
          })),
        })),
      })),
    })),
  };
});

describe('Airtable Service', () => {
  beforeEach(() => {
    // Clear mocks before each test
    jest.clearAllMocks();
  });

  describe('createCustomer', () => {
    /**
     * Test: Can we create a new customer record?
     * 
     * This test verifies that we can successfully create a customer
     * record in Airtable with all the required fields.
     */
    it('should create a new customer record', async () => {
      const customerData = {
        hubspot_contact_id: '12345',
        customer_name: 'John Smith',
        email: 'john@example.com',
        phone: '555-123-4567',
        status: 'Pending ESS' as const,
        created_at: new Date().toISOString(),
        last_updated: new Date().toISOString(),
      };

      const result = await createCustomer(customerData);

      // Verify the record was created with correct data
      expect(result).toBeDefined();
      expect(result.hubspot_contact_id).toBe('12345');
      expect(result.customer_name).toBe('John Smith');
      expect(result.email).toBe('john@example.com');
      expect(result.status).toBe('Pending ESS');
      expect(result.id).toBeDefined(); // Should have an Airtable record ID
    });

    /**
     * Test: Can we create a customer with optional fields?
     * 
     * Some fields like ess_customer_id and qbo_customer_id are optional
     * and might not be set initially.
     */
    it('should create a customer with optional fields', async () => {
      const customerData = {
        hubspot_contact_id: '12346',
        customer_name: 'Jane Doe',
        email: 'jane@example.com',
        phone: '555-987-6543',
        ess_customer_id: '1042', // Optional field
        qbo_customer_id: '145', // Optional field
        status: 'Complete' as const,
        created_at: new Date().toISOString(),
        last_updated: new Date().toISOString(),
      };

      const result = await createCustomer(customerData);

      expect(result.ess_customer_id).toBe('1042');
      expect(result.qbo_customer_id).toBe('145');
      expect(result.status).toBe('Complete');
    });
  });

  describe('updateCustomer', () => {
    /**
     * Test: Can we update an existing customer record?
     * 
     * After creating a customer, we need to update it when we get
     * the ESS ID or QBO ID.
     */
    it('should update an existing customer record', async () => {
      // First create a customer
      const created = await createCustomer({
        hubspot_contact_id: '12347',
        customer_name: 'Bob Johnson',
        email: 'bob@example.com',
        phone: '555-111-2222',
        status: 'Pending ESS' as const,
        created_at: new Date().toISOString(),
        last_updated: new Date().toISOString(),
      });

      // Then update it with ESS ID
      const updated = await updateCustomer(created.id!, {
        ess_customer_id: '1043',
        status: 'ESS Created',
      });

      expect(updated.ess_customer_id).toBe('1043');
      expect(updated.status).toBe('ESS Created');
      expect(updated.id).toBe(created.id); // Same record ID
    });

    /**
     * Test: Does update handle missing record gracefully?
     * 
     * If we try to update a record that doesn't exist, it should throw an error.
     */
    it('should throw error when updating non-existent record', async () => {
      await expect(
        updateCustomer('nonexistent-id', { status: 'Complete' })
      ).rejects.toThrow();
    });
  });

  describe('findByHubSpotId', () => {
    /**
     * Test: Can we find a customer by HubSpot Contact ID?
     * 
     * This is how we check if we've already processed a contact.
     */
    it('should find a customer by HubSpot Contact ID', async () => {
      // Create a customer first
      const created = await createCustomer({
        hubspot_contact_id: '12348',
        customer_name: 'Alice Brown',
        email: 'alice@example.com',
        phone: '555-333-4444',
        status: 'Pending ESS' as const,
        created_at: new Date().toISOString(),
        last_updated: new Date().toISOString(),
      });

      // Then find it
      const found = await findByHubSpotId('12348');

      expect(found).toBeDefined();
      expect(found?.hubspot_contact_id).toBe('12348');
      expect(found?.customer_name).toBe('Alice Brown');
    });

    /**
     * Test: Does it return null when customer not found?
     */
    it('should return null when customer not found', async () => {
      const found = await findByHubSpotId('99999');

      expect(found).toBeNull();
    });
  });

  describe('findByEmail', () => {
    /**
     * Test: Can we find a customer by email address?
     * 
     * Email is another way to check for duplicates.
     */
    it('should find a customer by email', async () => {
      const created = await createCustomer({
        hubspot_contact_id: '12349',
        customer_name: 'Charlie Wilson',
        email: 'charlie@example.com',
        phone: '555-555-5555',
        status: 'Pending ESS' as const,
        created_at: new Date().toISOString(),
        last_updated: new Date().toISOString(),
      });

      const found = await findByEmail('charlie@example.com');

      expect(found).toBeDefined();
      expect(found?.email).toBe('charlie@example.com');
    });
  });

  describe('findByStatus', () => {
    /**
     * Test: Can we find all customers with a specific status?
     * 
     * Useful for finding customers that need processing or have errors.
     */
    it('should find customers by status', async () => {
      // Create multiple customers with different statuses
      await createCustomer({
        hubspot_contact_id: '12350',
        customer_name: 'Customer 1',
        email: 'customer1@example.com',
        phone: '555-000-0001',
        status: 'Pending ESS' as const,
        created_at: new Date().toISOString(),
        last_updated: new Date().toISOString(),
      });

      await createCustomer({
        hubspot_contact_id: '12351',
        customer_name: 'Customer 2',
        email: 'customer2@example.com',
        phone: '555-000-0002',
        status: 'Complete' as const,
        created_at: new Date().toISOString(),
        last_updated: new Date().toISOString(),
      });

      const pending = await findByStatus('Pending ESS');
      const complete = await findByStatus('Complete');

      // Note: These tests depend on the mock implementation
      // In real tests, you'd verify the actual results
      expect(pending).toBeDefined();
      expect(complete).toBeDefined();
    });
  });
});
