# EasyMove CRM Integration

## What This Project Does

This automation connects three systems together:

1. **HubSpot CRM** - Where new customer contacts are created
2. **ESS Storage Software** - Your storage management system
3. **QuickBooks Online** - Your accounting software
4. **Airtable** - The master database that tracks everything

**The Complete Flow:**

```
New Contact in HubSpot
    ↓
Saved to Airtable (Master Database)
    ↓
Automatically Created in ESS Storage Software
    ↓
ESS Syncs to QuickBooks Online (automatic)
    ↓
We Find the Customer in QuickBooks
    ↓
All IDs Synced Back to Airtable and HubSpot
```

**Result:** When a new customer is added to HubSpot, they're automatically created in ESS, synced to QuickBooks, and all the system IDs are linked together so you can track customers across all three systems.

---

## Prerequisites

Before you start, you need:

1. **Node.js** (version 18 or higher)
   - Download from: https://nodejs.org/
   - Verify installation: Open terminal and run `node --version`

2. **Accounts and Access:**
   - HubSpot Starter account (or higher)
   - Airtable account (free tier works)
   - QuickBooks Online account
   - ESS Storage Software login credentials

3. **API Keys and Credentials:**
   - HubSpot Private App API Key
   - Airtable Personal Access Token
   - QuickBooks OAuth credentials (Client ID, Client Secret, Access Token)
   - ESS login URL, username, and password

---

## Installation Steps

### Step 1: Clone or Download This Project

If you have this project in a folder, navigate to it in your terminal:

```bash
cd EasyMoveCRM
```

### Step 2: Install Dependencies

This project uses several libraries (packages) that need to be installed. Run:

```bash
npm install
```

This will download all the required packages. It might take a minute or two.

### Step 3: Set Up Environment Variables

1. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```

2. Open the `.env` file in a text editor

3. Fill in all your credentials (see Configuration section below)

**⚠️ IMPORTANT:** Never share your `.env` file or commit it to Git. It contains sensitive credentials!

### Step 4: Set Up Airtable

1. Create a new Airtable base (or use an existing one)
2. Create a table called "Customers" (or whatever you set in `AIRTABLE_TABLE_NAME`)
3. Add these fields (columns) to your table:
   - `hubspot_contact_id` (Single line text)
   - `customer_name` (Single line text)
   - `email` (Email)
   - `phone` (Phone number)
   - `ess_customer_id` (Single line text)
   - `qbo_customer_id` (Single line text)
   - `status` (Single select) - Options: "Pending ESS", "ESS Created", "QBO Synced", "Complete", "Error"
   - `created_at` (Date)
   - `last_updated` (Date)
   - `notes` (Long text)

4. Get your Base ID:
   - Go to https://airtable.com/api
   - Select your base
   - Copy the Base ID (looks like `appXXXXXXXXXXXXXX`)

### Step 5: Set Up HubSpot

1. Go to HubSpot Settings → Integrations → Private Apps
2. Create a new private app
3. Enable the "contacts" scope
4. Copy the access token
5. Add it to your `.env` file as `HUBSPOT_API_KEY`

### Step 6: Set Up QuickBooks Online

1. Go to https://developer.intuit.com/
2. Create a new app
3. Get your Client ID and Client Secret
4. Authorize your app with your QBO company
5. Get your Access Token and Realm ID (Company ID)
6. Add these to your `.env` file

### Step 7: Configure ESS Software Selectors

1. Open `src/services/ess-browser-automation.service.ts`
2. Find the "CUSTOMIZATION SECTION" at the top
3. Update all the CSS selectors to match your ESS software (see ESS Configuration section below)

---

## Configuration

### Environment Variables (.env file)

Here's what each variable does:

#### HubSpot Configuration
- `HUBSPOT_API_KEY` - Your HubSpot private app access token

#### Airtable Configuration
- `AIRTABLE_API_KEY` - Your Airtable personal access token (get from https://airtable.com/create/tokens)
- `AIRTABLE_BASE_ID` - Your Airtable base ID (get from https://airtable.com/api)
- `AIRTABLE_TABLE_NAME` - The name of your table (default: "Customers")

#### QuickBooks Online Configuration
- `QBO_CLIENT_ID` - Your QBO app Client ID
- `QBO_CLIENT_SECRET` - Your QBO app Client Secret
- `QBO_REALM_ID` - Your QBO company ID
- `QBO_ACCESS_TOKEN` - Your QBO access token

#### ESS Storage Software Configuration
- `ESS_LOGIN_URL` - The URL of your ESS login page (e.g., "https://your-ess-software.com/login")
- `ESS_USERNAME` - Your ESS login username
- `ESS_PASSWORD` - Your ESS login password
- `ESS_NEW_CUSTOMER_URL` - The URL of the "New Customer" page (e.g., "https://your-ess-software.com/customers/new")

#### Application Settings
- `HUBSPOT_POLL_INTERVAL` - How often to check HubSpot for new contacts (in minutes, default: 5)
- `QBO_SYNC_WAIT_TIME` - How long to wait for ESS to sync to QBO (in seconds, default: 60)
- `QBO_MAX_RETRIES` - How many times to retry finding customer in QBO (default: 5)

---

## File Structure Explained

This section explains what each file does and when you might need to edit it.

### Main Application Files

#### `src/index.ts`
**What it does:** This is the main entry point. When you run the application, this file starts everything.

**When it runs:** When you execute `npm start` or `npm run dev`

**When to edit:** Usually you don't need to edit this. It sets up the polling and starts the automation.

#### `src/services/orchestrator.service.ts`
**What it does:** This is the "conductor" that coordinates all the other services. It processes contacts through the complete workflow.

**When it runs:** Called automatically when a new contact is found

**When to edit:** If you need to change the workflow steps or add new processing logic

### Service Files (The Core Logic)

#### `src/services/hubspot-monitor.service.ts`
**What it does:** Monitors HubSpot for new contacts. Can work in polling mode (checks periodically) or webhook mode (receives real-time notifications).

**When it runs:** Continuously (checks every X minutes as set in `HUBSPOT_POLL_INTERVAL`)

**When to edit:**
- To change polling frequency (edit the interval)
- To switch between polling and webhook mode
- To change how contacts are filtered

**Key functions:**
- `checkForNewContacts()` - Checks HubSpot for new contacts (polling mode)
- `handleHubSpotWebhook()` - Handles webhook notifications (webhook mode)
- `startPolling()` - Starts the polling loop
- `stopPolling()` - Stops the polling loop

#### `src/services/hubspot.service.ts`
**What it does:** Core HubSpot API operations - fetching contacts, updating properties, etc.

**When it runs:** Called by the monitor service and orchestrator

**When to edit:** Usually you don't need to edit this. It handles the HubSpot API calls.

#### `src/services/ess-browser-automation.service.ts`
**What it does:** Automates your ESS storage software using Playwright (browser automation). Logs in and creates customers automatically.

**When it runs:** Called by the orchestrator when a new contact needs to be created in ESS

**When to edit:** **YOU MUST EDIT THIS FILE!** You need to update the CSS selectors to match your ESS software (see ESS Configuration section below).

**Key functions:**
- `createCustomerInESS()` - Main function that creates a customer
- `testESSLogin()` - Test function to verify login works

#### `src/services/airtable.service.ts`
**What it does:** Handles all Airtable operations - creating records, updating records, searching for records.

**When it runs:** Called throughout the workflow to save and retrieve customer data

**When to edit:** If your Airtable table structure is different, you might need to update field names

**Key functions:**
- `createCustomer()` - Creates a new customer record
- `updateCustomer()` - Updates an existing record
- `findByHubSpotId()` - Finds a record by HubSpot Contact ID
- `findByEmail()` - Finds a record by email address

#### `src/services/qbo.service.ts`
**What it does:** Handles QuickBooks Online API operations - searching for customers, updating custom fields.

**When it runs:** Called by the orchestrator after ESS syncs to QBO

**When to edit:** Usually you don't need to edit this. It handles the QBO API calls.

**Key functions:**
- `findCustomerByEmail()` - Searches QBO for a customer by email
- `waitForCustomerInQBO()` - Waits for a customer to appear in QBO (polls repeatedly)
- `updateCustomerWithHubSpotId()` - Updates QBO customer with HubSpot Contact ID

### Supporting Files

#### `src/types/customer.types.ts`
**What it does:** Defines the data structures (types) used throughout the application. TypeScript uses these to ensure data is in the correct format.

**When to edit:** If you need to add new fields to customer data

#### `src/utils/logger.ts`
**What it does:** Provides logging functionality. All log messages go through this.

**When to edit:** If you want to change how logs are formatted or where they're saved

#### `src/config/env.config.ts`
**What it does:** Loads and validates environment variables from the `.env` file.

**When to edit:** If you need to add new environment variables

### Test Files

#### `src/tests/`
**What it does:** Contains all test files that verify the code works correctly.

**When to run:** Run `npm test` to run all tests

**When to edit:** When you want to add new tests or modify existing ones

---

## ESS Configuration (IMPORTANT!)

The ESS browser automation needs to know where elements are on your ESS software's web pages. You need to find CSS selectors for:

1. Login page username field
2. Login page password field
3. Login button
4. New customer page name field
5. New customer page email field
6. New customer page phone field
7. Submit/save button
8. Success indicator (how to know customer was created)

### How to Find CSS Selectors

1. **Open your ESS software in a browser**
2. **Navigate to the login page**
3. **Right-click on the username field**
4. **Select "Inspect" or "Inspect Element"**
5. **In the developer tools, you'll see the HTML code**
6. **Right-click on the HTML element**
7. **Select "Copy" → "Copy selector"**
8. **Paste that selector into the code**

### Example

If your username field HTML looks like this:
```html
<input type="text" name="username" id="user_login">
```

The selector might be:
- `#user_login` (using the ID)
- `input[name="username"]` (using the name attribute)
- `input[type="text"]` (using the type, but this is less specific)

### Updating the Selectors

1. Open `src/services/ess-browser-automation.service.ts`
2. Find the "CUSTOMIZATION SECTION" at the top (around line 50)
3. Update each constant with your selectors:
   ```typescript
   const LOGIN_USERNAME_SELECTOR = 'input[name="username"]'; // UPDATE THIS!
   const LOGIN_PASSWORD_SELECTOR = 'input[name="password"]'; // UPDATE THIS!
   // ... etc
   ```

### Testing Your Selectors

After updating selectors, you can test them:

```bash
npm run dev
```

Then in the code, you can call:
```typescript
await testESSLogin();
```

This will open a browser and test the login. Set `headless: false` in the code to see the browser.

---

## Running the Application

### Development Mode (with auto-reload)

```bash
npm run dev
```

This runs the application and automatically restarts when you make changes.

### Production Mode

1. Build the TypeScript code:
   ```bash
   npm run build
   ```

2. Run the compiled code:
   ```bash
   npm start
   ```

### Running as a Service (24/7)

To keep the application running all the time, you can use:

**Option 1: PM2 (Recommended)**
```bash
npm install -g pm2
pm2 start dist/index.js --name easymove-crm
pm2 save
pm2 startup
```

**Option 2: systemd (Linux)**
Create a service file at `/etc/systemd/system/easymove-crm.service`

**Option 3: Screen/Tmux**
```bash
screen -S easymove
npm start
# Press Ctrl+A then D to detach
```

---

## Testing

### Running Tests

**Run all tests:**
```bash
npm test
```

**Run tests in watch mode (auto-rerun on file changes):**
```bash
npm test:watch
```

**Run tests with coverage report:**
```bash
npm test:coverage
```

**Run only unit tests (individual components):**
```bash
npm test:unit
```

**Run only integration tests (end-to-end):**
```bash
npm test:integration
```

**Run tests for a specific service:**
```bash
npm test:hubspot    # HubSpot tests
npm test:airtable   # Airtable tests
npm test:ess        # ESS automation tests
npm test:qbo        # QBO tests
npm test:e2e        # Full end-to-end test
```

### Understanding Test Results

When tests run, you'll see:
- ✅ Green checkmarks = Test passed
- ❌ Red X = Test failed
- Yellow warnings = Tests that need attention

### Adding New Tests

1. Create a new file in `src/tests/` ending in `.test.ts`
2. Import the function you want to test
3. Write test cases using `describe()` and `it()`
4. Run `npm test` to see if your tests pass

Example:
```typescript
import { myFunction } from '../services/my-service';

describe('My Service', () => {
  it('should do something', () => {
    const result = myFunction();
    expect(result).toBe('expected value');
  });
});
```

---

## Troubleshooting

### Common Issues

#### "Missing required environment variable"
**Problem:** A required variable is missing from your `.env` file.

**Solution:** Check your `.env` file and make sure all required variables are set.

#### "Failed to login to ESS"
**Problem:** The ESS login is failing.

**Solutions:**
1. Check your ESS username and password in `.env`
2. Verify the login URL is correct
3. Update the CSS selectors in `ess-browser-automation.service.ts`
4. Test login manually in a browser first
5. Check if ESS has 2FA enabled (might need manual intervention)

#### "Customer not found in QBO"
**Problem:** After creating in ESS, the customer isn't found in QBO.

**Solutions:**
1. Wait longer - ESS might take time to sync (increase `QBO_SYNC_WAIT_TIME`)
2. Check if ESS actually synced to QBO (check QBO manually)
3. Verify the email matches exactly in both systems
4. Check QBO API credentials are correct

#### "Airtable API error"
**Problem:** Can't create or update records in Airtable.

**Solutions:**
1. Verify your Airtable API key is correct
2. Check your Base ID is correct
3. Verify table name matches exactly (case-sensitive)
4. Make sure all required fields exist in your Airtable table

#### "HubSpot API error: 401"
**Problem:** HubSpot authentication failed.

**Solutions:**
1. Check your HubSpot API key is correct
2. Verify the API key has the "contacts" scope enabled
3. Make sure you're using a Private App access token (not OAuth token)

### Getting Help

1. **Check the logs:** The application logs everything. Look for error messages.
2. **Check Airtable:** The `notes` field in Airtable often contains error details.
3. **Test individual components:** Use the test functions to isolate the problem.
4. **Check browser screenshots:** If ESS automation fails, check the `screenshots/` folder.

---

## Customization Guide

### Changing HubSpot Polling Frequency

Edit `.env` file:
```
HUBSPOT_POLL_INTERVAL=10  # Check every 10 minutes instead of 5
```

### Modifying Airtable Table Structure

If your Airtable table has different field names:

1. Update `src/services/airtable.service.ts`
2. Find the `createCustomer()` function
3. Update the field names in the `fields` object to match your Airtable table

### Adjusting QBO Search Parameters

Edit `src/services/qbo.service.ts`:
- Change the query in `findCustomerByEmail()`
- Adjust retry logic in `waitForCustomerInQBO()`

### Adding New Workflow Steps

Edit `src/services/orchestrator.service.ts`:
- Add new steps in the `processNewContact()` function
- Update status values as needed

---

## Glossary

**API (Application Programming Interface):** A way for different software to talk to each other.

**CSS Selector:** A way to identify elements on a web page (like "find the button with id='submit'").

**Environment Variables:** Configuration values stored in the `.env` file (like passwords and API keys).

**Headless Browser:** A browser that runs without a visible window (runs in the background).

**OAuth:** A secure way to authenticate with APIs (used by QuickBooks).

**Polling:** Checking for new data periodically (like checking your email every 5 minutes).

**Webhook:** A way for services to send you notifications in real-time (like a doorbell that rings when someone arrives).

**TypeScript:** A programming language that adds types to JavaScript (helps catch errors).

---

## Security Considerations

1. **Never commit your `.env` file** - It contains sensitive credentials
2. **Keep your API keys secret** - Don't share them
3. **Use OAuth for QBO** - More secure than API tokens
4. **Rotate credentials regularly** - Change passwords and API keys periodically
5. **Use environment-specific credentials** - Different keys for testing vs production

---

## Next Steps

1. ✅ Set up all your accounts and get API keys
2. ✅ Configure the `.env` file
3. ✅ Set up your Airtable table
4. ✅ Update ESS selectors
5. ✅ Test the ESS login
6. ✅ Run the application
7. ✅ Monitor the logs
8. ✅ Check Airtable to see processed contacts

---

## Support

If you encounter issues:

1. Check the Troubleshooting section above
2. Review the logs for error messages
3. Test individual components using the test functions
4. Verify all configuration is correct

---

## License

This project is provided as-is for your use.

---

**Happy Automating! 🚀**
