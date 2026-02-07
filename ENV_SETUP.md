# Environment Variables Setup

This file explains how to set up your `.env` file. 

**IMPORTANT:** Create a file named `.env` in the project root (not `.env.example`). The `.env` file is already in `.gitignore` so it won't be committed to Git.

## Required Environment Variables

Copy this template into your `.env` file and fill in your actual values:

```bash
# HubSpot Configuration
# Get your API key from: HubSpot Settings → Integrations → Private Apps
HUBSPOT_API_KEY=your_hubspot_api_key_here

# Airtable Configuration
# Get your API key from: https://airtable.com/create/tokens
# Get your Base ID from: https://airtable.com/api (select your base)
AIRTABLE_API_KEY=your_airtable_api_key_here
AIRTABLE_BASE_ID=your_airtable_base_id_here
AIRTABLE_TABLE_NAME=Customers

# QuickBooks Online Configuration
# Get these from: https://developer.intuit.com/app/developer/dashboard
QBO_CLIENT_ID=your_qbo_client_id_here
QBO_CLIENT_SECRET=your_qbo_client_secret_here
QBO_REALM_ID=your_qbo_company_id_here
QBO_ACCESS_TOKEN=your_qbo_access_token_here

# ESS Storage Software Configuration
ESS_LOGIN_URL=https://your-ess-software.com/login
ESS_USERNAME=your_ess_username
ESS_PASSWORD=your_ess_password
ESS_NEW_CUSTOMER_URL=https://your-ess-software.com/customers/new

# Application Configuration (optional - defaults shown)
HUBSPOT_POLL_INTERVAL=5
QBO_SYNC_WAIT_TIME=60
QBO_MAX_RETRIES=5
```

## How to Get Each Value

### HubSpot API Key
1. Go to HubSpot Settings → Integrations → Private Apps
2. Create a new private app
3. Enable the "contacts" scope
4. Copy the access token
5. Paste it as `HUBSPOT_API_KEY`

### Airtable API Key
1. Go to https://airtable.com/create/tokens
2. Create a new personal access token
3. Give it access to your base
4. Copy the token
5. Paste it as `AIRTABLE_API_KEY`

### Airtable Base ID
1. Go to https://airtable.com/api
2. Select your base
3. Copy the Base ID (looks like `appXXXXXXXXXXXXXX`)
4. Paste it as `AIRTABLE_BASE_ID`

### QuickBooks OAuth Credentials
1. Go to https://developer.intuit.com/
2. Create a new app
3. Get your Client ID and Client Secret
4. Authorize your app with your QBO company
5. Get your Access Token and Realm ID
6. Add them to the `.env` file

### ESS Credentials
- `ESS_LOGIN_URL`: The full URL of your ESS login page
- `ESS_USERNAME`: Your ESS login username
- `ESS_PASSWORD`: Your ESS login password
- `ESS_NEW_CUSTOMER_URL`: The full URL of the "New Customer" or "Add Customer" page

## Verification

After setting up your `.env` file, you can verify it's working by running:

```bash
npm run dev
```

If you see "Environment configuration loaded successfully", your `.env` file is set up correctly!
