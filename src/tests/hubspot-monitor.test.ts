/**
 * HubSpot Monitor Service Tests
 * 
 * This test file tests the HubSpot monitoring service.
 * 
 * What it tests:
 * - Can we check for new contacts via polling?
 * - Do we filter contacts correctly (only those with required fields)?
 * - Do we skip contacts we've already processed?
 * - Do we handle webhooks correctly?
 * - Does the callback get called for new contacts?
 * 
 * How to run:
 * - Run all tests: npm test
 * - Run just this file: npm test hubspot-monitor
 * - Run in watch mode: npm test:watch
 */

import {
  checkForNewContacts,
  handleHubSpotWebhook,
  setNewContactCallback,
  resetLastCheckTime,
} from '../services/hubspot-monitor.service';
import {
  getRecentContacts,
  hasRequiredFields,
} from '../services/hubspot.service';
import { findByHubSpotId } from '../services/airtable.service';
import {
  mockHubSpotContactComplete,
  mockHubSpotContactNoPhone,
} from './mock-data';

// Mock the HubSpot service
jest.mock('../services/hubspot.service', () => ({
  getRecentContacts: jest.fn(),
  hasRequiredFields: jest.fn((contact) => {
    // Mock: contact is valid if it has email and phone
    return !!(contact.email && contact.phone);
  }),
  formatFullName: jest.fn((contact) => {
    const parts = [];
    if (contact.firstname) parts.push(contact.firstname);
    if (contact.lastname) parts.push(contact.lastname);
    return parts.join(' ') || 'Unknown';
  }),
  getContactById: jest.fn(),
}));

// Mock the Airtable service
jest.mock('../services/airtable.service', () => ({
  findByHubSpotId: jest.fn(),
}));

describe('HubSpot Monitor Service', () => {
  let mockCallback: jest.Mock;

  beforeEach(() => {
    // Reset mocks before each test
    jest.clearAllMocks();
    resetLastCheckTime();
    
    // Create a mock callback function
    mockCallback = jest.fn().mockResolvedValue(undefined);
    setNewContactCallback(mockCallback);
  });

  describe('checkForNewContacts', () => {
    /**
     * Test: Does it find and process new contacts?
     * 
     * When we check for new contacts, it should:
     * 1. Fetch recent contacts from HubSpot
     * 2. Filter to only valid contacts (with name, email, phone)
     * 3. Check Airtable to see if we've processed them
     * 4. Call the callback for new contacts
     */
    it('should find and process new valid contacts', async () => {
      // Mock: HubSpot returns a new contact
      (getRecentContacts as jest.Mock).mockResolvedValue([
        mockHubSpotContactComplete,
      ]);

      // Mock: Airtable says we haven't processed this contact yet
      (findByHubSpotId as jest.Mock).mockResolvedValue(null);

      // Check for new contacts
      const count = await checkForNewContacts();

      // Verify: We found 1 new contact
      expect(count).toBe(1);
      
      // Verify: Callback was called with the contact
      expect(mockCallback).toHaveBeenCalledTimes(1);
      expect(mockCallback).toHaveBeenCalledWith(mockHubSpotContactComplete);
    });

    /**
     * Test: Does it skip contacts without required fields?
     * 
     * Contacts without name, email, or phone should be skipped.
     */
    it('should skip contacts without required fields', async () => {
      // Mock: HubSpot returns a contact without phone
      (getRecentContacts as jest.Mock).mockResolvedValue([
        mockHubSpotContactNoPhone,
      ]);

      // Check for new contacts
      const count = await checkForNewContacts();

      // Verify: No contacts processed (skipped due to missing phone)
      expect(count).toBe(0);
      expect(mockCallback).not.toHaveBeenCalled();
    });

    /**
     * Test: Does it skip contacts we've already processed?
     * 
     * If a contact already exists in Airtable, we should skip it.
     */
    it('should skip contacts already processed', async () => {
      // Mock: HubSpot returns a contact
      (getRecentContacts as jest.Mock).mockResolvedValue([
        mockHubSpotContactComplete,
      ]);

      // Mock: Airtable says we've already processed this contact
      (findByHubSpotId as jest.Mock).mockResolvedValue({
        id: 'rec123',
        hubspot_contact_id: '12345',
        status: 'Complete',
      });

      // Check for new contacts
      const count = await checkForNewContacts();

      // Verify: No new contacts (already processed)
      expect(count).toBe(0);
      expect(mockCallback).not.toHaveBeenCalled();
    });

    /**
     * Test: Does it handle multiple contacts correctly?
     * 
     * When there are multiple new contacts, it should process all valid ones.
     */
    it('should process multiple new contacts', async () => {
      const contact1 = { ...mockHubSpotContactComplete, id: '1', email: 'test1@example.com' };
      const contact2 = { ...mockHubSpotContactComplete, id: '2', email: 'test2@example.com' };
      const contact3 = mockHubSpotContactNoPhone; // Invalid - should be skipped

      // Mock: HubSpot returns multiple contacts
      (getRecentContacts as jest.Mock).mockResolvedValue([
        contact1,
        contact2,
        contact3,
      ]);

      // Mock: None have been processed yet
      (findByHubSpotId as jest.Mock).mockResolvedValue(null);

      // Check for new contacts
      const count = await checkForNewContacts();

      // Verify: 2 contacts processed (contact3 skipped due to missing phone)
      expect(count).toBe(2);
      expect(mockCallback).toHaveBeenCalledTimes(2);
    });
  });

  describe('handleHubSpotWebhook', () => {
    /**
     * Test: Does it handle webhook notifications correctly?
     * 
     * When HubSpot sends a webhook, we should:
     * 1. Extract the contact ID
     * 2. Fetch the contact from HubSpot
     * 3. Validate it has required fields
     * 4. Check if we've processed it
     * 5. Call the callback if it's new
     */
    it('should process a valid webhook notification', async () => {
      const { getContactById } = require('../services/hubspot.service');
      
      // Mock webhook data
      const webhookData = {
        objectId: '12345',
        subscriptionType: 'contact.creation',
      };

      // Mock: Fetch contact from HubSpot
      (getContactById as jest.Mock).mockResolvedValue(mockHubSpotContactComplete);

      // Mock: We haven't processed this contact
      (findByHubSpotId as jest.Mock).mockResolvedValue(null);

      // Handle the webhook
      const processed = await handleHubSpotWebhook(webhookData);

      // Verify: Webhook was processed
      expect(processed).toBe(true);
      expect(mockCallback).toHaveBeenCalledWith(mockHubSpotContactComplete);
    });

    /**
     * Test: Does it skip webhooks for contacts we've already processed?
     */
    it('should skip webhook if contact already processed', async () => {
      const { getContactById } = require('../services/hubspot.service');
      
      const webhookData = {
        objectId: '12345',
        subscriptionType: 'contact.creation',
      };

      (getContactById as jest.Mock).mockResolvedValue(mockHubSpotContactComplete);
      (findByHubSpotId as jest.Mock).mockResolvedValue({
        id: 'rec123',
        status: 'Complete',
      });

      const processed = await handleHubSpotWebhook(webhookData);

      // Verify: Webhook was not processed (already done)
      expect(processed).toBe(false);
      expect(mockCallback).not.toHaveBeenCalled();
    });
  });
});
