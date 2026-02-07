/**
 * Customer Type Definitions
 * 
 * This file defines the data structures (types) used throughout the application.
 * TypeScript uses these to ensure we're using the right data format everywhere.
 * 
 * Think of these as "templates" that describe what customer data should look like.
 */

/**
 * Represents a customer contact from HubSpot
 * 
 * This matches the structure of data we get from HubSpot's API.
 * HubSpot returns contacts with properties like firstname, lastname, email, etc.
 */
export interface HubSpotContact {
  /** The unique ID HubSpot assigns to this contact */
  id: string;
  /** Contact's first name */
  firstname?: string;
  /** Contact's last name */
  lastname?: string;
  /** Contact's email address (required for our automation) */
  email?: string;
  /** Contact's phone number (required for our automation) */
  phone?: string;
  /** When this contact was created in HubSpot */
  createdAt: string;
  /** When this contact was last updated in HubSpot */
  updatedAt: string;
  /** Custom property: ESS Customer ID (populated after ESS creation) */
  ess_customer_id?: string;
  /** Custom property: QBO Customer ID (populated after QBO sync) */
  qbo_customer_id?: string;
}

/**
 * Represents a customer record in Airtable
 * 
 * This matches the structure of our Airtable table.
 * Each field name matches a column in the Airtable "Customers" table.
 */
export interface AirtableCustomer {
  /** Airtable's unique record ID */
  id?: string;
  /** HubSpot Contact ID - links back to HubSpot */
  hubspot_contact_id: string;
  /** Full customer name (first + last name combined) */
  customer_name: string;
  /** Customer's email address */
  email: string;
  /** Customer's phone number */
  phone: string;
  /** ESS Customer ID - populated after creating customer in ESS */
  ess_customer_id?: string;
  /** QBO Customer ID - populated after ESS syncs to QBO */
  qbo_customer_id?: string;
  /** Current status of the sync process */
  status: 'Pending ESS' | 'ESS Created' | 'QBO Synced' | 'Complete' | 'Error';
  /** When this record was created */
  created_at: string;
  /** When this record was last updated */
  last_updated: string;
  /** Notes field for error messages or additional info */
  notes?: string;
}

/**
 * Represents a customer in QuickBooks Online
 * 
 * This matches the structure of customer data from QBO's API.
 */
export interface QBOCustomer {
  /** QBO's unique customer ID */
  Id: string;
  /** Customer's display name in QBO */
  DisplayName: string;
  /** Customer's first name */
  GivenName?: string;
  /** Customer's last name */
  FamilyName?: string;
  /** Customer's email address */
  PrimaryEmailAddr?: {
    Address: string;
  };
  /** Customer's phone number */
  PrimaryPhone?: {
    FreeFormNumber: string;
  };
  /** Custom field: ESS Customer ID */
  CustomField?: Array<{
    DefinitionId: string;
    Name: string;
    StringValue?: string;
  }>;
}

/**
 * Represents customer data needed to create a new customer in ESS
 * 
 * This is the minimal data we need to fill out the ESS new customer form.
 */
export interface ESSCustomerData {
  /** Full customer name */
  name: string;
  /** Customer's email address */
  email: string;
  /** Customer's phone number */
  phone: string;
}

/**
 * Represents the complete customer data flow through the system
 * 
 * This combines all the IDs from different systems so we can track
 * a customer across HubSpot, Airtable, ESS, and QBO.
 */
export interface CustomerRecord {
  /** HubSpot Contact ID */
  hubspotContactId: string;
  /** ESS Customer ID */
  essCustomerId?: string;
  /** QBO Customer ID */
  qboCustomerId?: string;
  /** Customer's full name */
  name: string;
  /** Customer's email */
  email: string;
  /** Customer's phone */
  phone: string;
  /** Current sync status */
  status: AirtableCustomer['status'];
}
