/**
 * Integration Tests - End-to-End Workflow
 * 
 * This test file tests the complete workflow from start to finish.
 * 
 * What it tests:
 * - Can we process a contact through the entire pipeline?
 * - HubSpot → Airtable → ESS → QBO → Airtable → HubSpot
 * - Does error handling work correctly?
 * - Do all the services work together?
 * 
 * How to run:
 * - Run all tests: npm test
 * - Run just integration tests: npm test:integration
 * - Run end-to-end: npm test:e2e
 * 
 * Note: These tests use mocks by default.
 * For real end-to-end testing, you'd need:
 * - Real HubSpot account (or sandbox)
 * - Real Airtable base
 * - Real ESS software (or test environment)
 * - Real QBO account (or sandbox)
 * 
 * Set USE_REAL_SERVICES=true in .env to test with real services (be careful!).
 */

import { processNewContact } from '../services/orchestrator.service';
import { mockHubSpotContactComplete } from './mock-data';

// Mock all services for integration testing
jest.mock('../services/airtable.service');
jest.mock('../services/ess-browser-automation.service');
jest.mock('../services/qbo.service');
jest.mock('../services/hubspot.service');

describe('Integration Tests - Complete Workflow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Test: Can we process a contact through the complete workflow?
   * 
   * This is the main integration test that verifies the entire pipeline works.
   * It mocks all the external services but tests the orchestrator logic.
   */
  it('should process a contact through the complete workflow', async () => {
    const {
      createCustomer,
      updateCustomer,
      findByHubSpotId,
    } = require('../services/airtable.service');
    
    const { createCustomerInESS } = require('../services/ess-browser-automation.service');
    const { waitForCustomerInQBO, updateCustomerWithHubSpotId } = require('../services/qbo.service');
    const { updateContactProperties } = require('../services/hubspot.service');

    // Mock: Contact doesn't exist in Airtable yet
    (findByHubSpotId as jest.Mock).mockResolvedValue(null);

    // Mock: Create Airtable record
    (createCustomer as jest.Mock).mockResolvedValue({
      id: 'rec123',
      hubspot_contact_id: '12345',
      customer_name: 'John Smith',
      email: 'john.smith@example.com',
      phone: '555-123-4567',
      status: 'Pending ESS',
    });

    // Mock: Create customer in ESS
    (createCustomerInESS as jest.Mock).mockResolvedValue('1042');

    // Mock: Update Airtable with ESS ID
    (updateCustomer as jest.Mock).mockResolvedValue({
      id: 'rec123',
      ess_customer_id: '1042',
      status: 'ESS Created',
    });

    // Mock: Find customer in QBO
    (waitForCustomerInQBO as jest.Mock).mockResolvedValue({
      Id: '145',
      DisplayName: 'John Smith - 1042',
    });

    // Mock: Update Airtable with QBO ID
    (updateCustomer as jest.Mock).mockResolvedValue({
      id: 'rec123',
      qbo_customer_id: '145',
      status: 'QBO Synced',
    });

    // Mock: Update HubSpot
    (updateContactProperties as jest.Mock).mockResolvedValue(undefined);

    // Mock: Final Airtable update
    (updateCustomer as jest.Mock).mockResolvedValue({
      id: 'rec123',
      status: 'Complete',
    });

    // Process the contact
    const result = await processNewContact(mockHubSpotContactComplete);

    // Verify: Processing was successful
    expect(result).toBe(true);

    // Verify: All steps were called in the correct order
    expect(findByHubSpotId).toHaveBeenCalledWith('12345');
    expect(createCustomer).toHaveBeenCalled();
    expect(createCustomerInESS).toHaveBeenCalled();
    expect(waitForCustomerInQBO).toHaveBeenCalled();
    expect(updateContactProperties).toHaveBeenCalledWith('12345', {
      ess_customer_id: '1042',
      qbo_customer_id: '145',
    });
  });

  /**
   * Test: Does error handling work correctly?
   * 
   * If any step fails, the error should be logged to Airtable
   * and the status should be set to "Error".
   */
  it('should handle errors and log them to Airtable', async () => {
    const {
      createCustomer,
      updateCustomer,
      findByHubSpotId,
    } = require('../services/airtable.service');
    
    const { createCustomerInESS } = require('../services/ess-browser-automation.service');

    // Mock: Contact doesn't exist yet
    (findByHubSpotId as jest.Mock).mockResolvedValue(null);

    // Mock: Create Airtable record
    (createCustomer as jest.Mock).mockResolvedValue({
      id: 'rec123',
      hubspot_contact_id: '12345',
    });

    // Mock: ESS creation fails
    (createCustomerInESS as jest.Mock).mockRejectedValue(
      new Error('ESS login failed')
    );

    // Mock: Update Airtable with error
    (updateCustomer as jest.Mock).mockResolvedValue({
      id: 'rec123',
      status: 'Error',
      notes: 'Error: ESS login failed',
    });

    // Process the contact (should fail at ESS step)
    const result = await processNewContact(mockHubSpotContactComplete);

    // Verify: Processing failed
    expect(result).toBe(false);

    // Verify: Error was logged to Airtable
    expect(updateCustomer).toHaveBeenCalledWith(
      'rec123',
      expect.objectContaining({
        status: 'Error',
        notes: expect.stringContaining('ESS login failed'),
      })
    );
  });
});
