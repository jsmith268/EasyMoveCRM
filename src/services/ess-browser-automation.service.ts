/**
 * ESS Browser Automation Service
 * 
 * This service uses Playwright to automate your ESS (Easy Storage Solutions) storage software.
 * It logs into ESS and creates new customers automatically.
 * 
 * What is Playwright?
 * - Playwright is a tool that controls a web browser programmatically
 * - It can click buttons, fill forms, navigate pages - just like a human would
 * - It's like having a robot that can use a web browser
 * 
 * How this works:
 * 1. Opens a browser (Chrome, Firefox, or Safari)
 * 2. Navigates to the ESS login page
 * 3. Fills in username and password
 * 4. Clicks the login button
 * 5. Waits for the dashboard to load
 * 6. Navigates to the "New Customer" page
 * 7. Fills in customer name, email, and phone
 * 8. Submits the form
 * 9. Extracts the customer ID from the success page
 * 10. Returns the customer ID
 * 
 * IMPORTANT: Finding CSS Selectors
 * 
 * This script needs to know where elements are on the page (buttons, input fields, etc.).
 * We use "CSS selectors" to identify these elements.
 * 
 * How to find CSS selectors:
 * 1. Open your ESS software in a browser
 * 2. Right-click on the element you want (e.g., the email input field)
 * 3. Select "Inspect" or "Inspect Element"
 * 4. In the developer tools, you'll see the HTML code
 * 5. Right-click on the HTML element
 * 6. Select "Copy" → "Copy selector"
 * 7. Paste that selector into the constants below
 * 
 * Example:
 * - If the email field has id="email", the selector is "#email"
 * - If it has class="email-input", the selector is ".email-input"
 * - If it has name="email", the selector is "input[name='email']"
 * 
 * CUSTOMIZATION REQUIRED:
 * 
 * You MUST update the following constants with the correct selectors for YOUR ESS software:
 * - LOGIN_USERNAME_SELECTOR
 * - LOGIN_PASSWORD_SELECTOR
 * - LOGIN_BUTTON_SELECTOR
 * - CUSTOMER_NAME_SELECTOR
 * - CUSTOMER_EMAIL_SELECTOR
 * - CUSTOMER_PHONE_SELECTOR
 * - SUBMIT_BUTTON_SELECTOR
 * - SUCCESS_INDICATOR_SELECTOR (or CUSTOMER_ID_SELECTOR)
 * 
 * See the comments below each constant for instructions.
 */

import { chromium, Browser, Page } from 'playwright';
import { ESSCustomerData } from '../types/customer.types';
import { config } from '../config/env.config';
import logger from '../utils/logger';

// ============================================================================
// CUSTOMIZATION SECTION - UPDATE THESE SELECTORS FOR YOUR ESS SOFTWARE
// ============================================================================

/**
 * CSS selector for the username input field on the login page
 * 
 * How to find:
 * 1. Go to your ESS login page
 * 2. Right-click on the username field
 * 3. Inspect element
 * 4. Copy the selector
 * 
 * Common examples:
 * - "#username" (if the field has id="username")
 * - "input[name='username']" (if the field has name="username")
 * - ".username-input" (if the field has class="username-input")
 */
const LOGIN_USERNAME_SELECTOR = 'input[name="username"]'; // UPDATE THIS!

/**
 * CSS selector for the password input field on the login page
 * 
 * How to find: Same process as username selector above
 */
const LOGIN_PASSWORD_SELECTOR = 'input[name="password"]'; // UPDATE THIS!

/**
 * CSS selector for the login button
 * 
 * How to find: Right-click the login button and inspect
 * 
 * Common examples:
 * - "button[type='submit']" (if it's a submit button)
 * - "#login-button" (if it has id="login-button")
 * - "button.login-btn" (if it has class="login-btn")
 */
const LOGIN_BUTTON_SELECTOR = 'button[type="submit"]'; // UPDATE THIS!

/**
 * CSS selector for the customer name input field on the new customer page
 * 
 * How to find:
 * 1. Log into ESS manually
 * 2. Go to the "New Customer" or "Add Customer" page
 * 3. Right-click on the name field and inspect
 */
const CUSTOMER_NAME_SELECTOR = 'input[name="customer_name"]'; // UPDATE THIS!

/**
 * CSS selector for the customer email input field
 * 
 * How to find: Same as customer name selector
 */
const CUSTOMER_EMAIL_SELECTOR = 'input[name="email"]'; // UPDATE THIS!

/**
 * CSS selector for the customer phone input field
 * 
 * How to find: Same as customer name selector
 */
const CUSTOMER_PHONE_SELECTOR = 'input[name="phone"]'; // UPDATE THIS!

/**
 * CSS selector for the submit/save button on the new customer form
 * 
 * How to find: Right-click the "Save" or "Create Customer" button and inspect
 */
const SUBMIT_BUTTON_SELECTOR = 'button[type="submit"]'; // UPDATE THIS!

/**
 * CSS selector or text to look for that indicates success
 * 
 * After submitting the form, ESS usually shows a success message or redirects.
 * We need to know how to detect that the customer was created successfully.
 * 
 * Options:
 * 1. A success message: Look for text like "Customer created successfully"
 * 2. A URL change: The page might redirect to a customer detail page
 * 3. A specific element: There might be a success banner or message
 * 
 * If using text, set this to the text content to look for.
 * If using a selector, set this to the CSS selector.
 */
const SUCCESS_INDICATOR_SELECTOR = 'text=Customer created successfully'; // UPDATE THIS!

/**
 * CSS selector for extracting the customer ID after creation
 * 
 * After creating a customer, ESS usually shows the customer ID somewhere.
 * This might be:
 * - In the URL (e.g., /customers/12345)
 * - In a success message
 * - On the customer detail page
 * - In a specific element on the page
 * 
 * If the ID is in the URL, we'll extract it automatically.
 * If it's in an element, provide the selector here.
 * 
 * Leave empty if the ID is in the URL or if you need to extract it differently.
 */
const CUSTOMER_ID_SELECTOR = ''; // UPDATE THIS IF NEEDED!

/**
 * How long to wait for pages to load (in milliseconds)
 * 
 * Some ESS software is slow to load. Increase this if you get timeout errors.
 * Default: 30 seconds (30000 ms)
 */
const PAGE_LOAD_TIMEOUT = 30000; // 30 seconds

/**
 * How long to wait between actions (in milliseconds)
 * 
 * Sometimes we need to wait a bit between clicking/filling to let the page catch up.
 * Default: 500ms (half a second)
 */
const ACTION_DELAY = 500; // Half a second

// ============================================================================
// END OF CUSTOMIZATION SECTION
// ============================================================================

/**
 * Browser instance (shared across function calls)
 * We reuse the same browser to avoid opening/closing it repeatedly
 */
let browser: Browser | null = null;

/**
 * Initialize the browser
 * 
 * This opens a browser window that we'll use for automation.
 * We use "headless" mode by default (browser runs in background, no visible window).
 * Set headless: false if you want to see the browser (useful for debugging).
 * 
 * @param headless - Whether to run browser in headless mode (default: true)
 */
async function initBrowser(headless: boolean = true): Promise<Browser> {
  if (browser) {
    return browser; // Reuse existing browser
  }
  
  logger.info('Initializing browser...');
  
  // Launch Chromium browser
  // You can also use 'firefox' or 'webkit' (Safari) if needed
  browser = await chromium.launch({
    headless: headless, // Set to false to see the browser
    slowMo: 100, // Slow down actions by 100ms (helps with debugging)
  });
  
  logger.info('Browser initialized');
  return browser;
}

/**
 * Close the browser
 * 
 * Call this when you're done with automation to free up resources.
 */
export async function closeBrowser(): Promise<void> {
  if (browser) {
    await browser.close();
    browser = null;
    logger.info('Browser closed');
  }
}

/**
 * Login to ESS storage software
 * 
 * This function:
 * 1. Opens the ESS login page
 * 2. Fills in username and password
 * 3. Clicks the login button
 * 4. Waits for the dashboard/homepage to load
 * 
 * @param page - The Playwright page object (represents a browser tab)
 * @returns true if login successful, false otherwise
 */
async function loginToESS(page: Page): Promise<boolean> {
  try {
    logger.info('Navigating to ESS login page...');
    
    // Navigate to the login URL (from .env file)
    await page.goto(config.essLoginUrl, {
      waitUntil: 'networkidle', // Wait until page is fully loaded
      timeout: PAGE_LOAD_TIMEOUT,
    });
    
    logger.info('Filling in login credentials...');
    
    // Fill in username
    // We wait for the element to be visible before interacting with it
    await page.waitForSelector(LOGIN_USERNAME_SELECTOR, { timeout: PAGE_LOAD_TIMEOUT });
    await page.fill(LOGIN_USERNAME_SELECTOR, config.essUsername);
    await page.waitForTimeout(ACTION_DELAY); // Small delay between actions
    
    // Fill in password
    await page.waitForSelector(LOGIN_PASSWORD_SELECTOR, { timeout: PAGE_LOAD_TIMEOUT });
    await page.fill(LOGIN_PASSWORD_SELECTOR, config.essPassword);
    await page.waitForTimeout(ACTION_DELAY);
    
    logger.info('Clicking login button...');
    
    // Click the login button
    await page.waitForSelector(LOGIN_BUTTON_SELECTOR, { timeout: PAGE_LOAD_TIMEOUT });
    await page.click(LOGIN_BUTTON_SELECTOR);
    
    // Wait for navigation to complete (login should redirect to dashboard)
    // We wait for the URL to change or for a specific element on the dashboard
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000); // Extra wait for page to fully load
    
    // Check if login was successful
    // If login failed, the page might still be on the login page
    const currentUrl = page.url();
    if (currentUrl.includes('login')) {
      logger.error('Login may have failed - still on login page');
      // Take a screenshot for debugging
      await page.screenshot({ path: 'screenshots/login-failed.png' });
      return false;
    }
    
    logger.info('Login successful');
    return true;
  } catch (error: any) {
    logger.error('Error during ESS login:', error);
    
    // Take a screenshot to help debug
    try {
      await page.screenshot({ path: 'screenshots/login-error.png' });
      logger.info('Screenshot saved to screenshots/login-error.png');
    } catch (screenshotError) {
      logger.error('Failed to take screenshot:', screenshotError);
    }
    
    return false;
  }
}

/**
 * Extract customer ID from the page after creation
 * 
 * This function tries different methods to find the customer ID:
 * 1. Extract from URL (e.g., /customers/12345)
 * 2. Extract from a specific element (if CUSTOMER_ID_SELECTOR is set)
 * 3. Extract from page text
 * 
 * @param page - The Playwright page object
 * @returns The customer ID if found, null otherwise
 */
async function extractCustomerId(page: Page): Promise<string | null> {
  try {
    // Method 1: Try to extract from URL
    // Many systems put the ID in the URL after creation
    // Example: https://ess.com/customers/12345
    const url = page.url();
    const urlMatch = url.match(/\/(\d+)(?:\/|$)/); // Match numbers in URL
    if (urlMatch && urlMatch[1]) {
      logger.info(`Extracted customer ID from URL: ${urlMatch[1]}`);
      return urlMatch[1];
    }
    
    // Method 2: Try to extract from a specific element (if selector is provided)
    if (CUSTOMER_ID_SELECTOR) {
      try {
        await page.waitForSelector(CUSTOMER_ID_SELECTOR, { timeout: 5000 });
        const idText = await page.textContent(CUSTOMER_ID_SELECTOR);
        if (idText) {
          // Extract numbers from the text
          const idMatch = idText.match(/\d+/);
          if (idMatch) {
            logger.info(`Extracted customer ID from element: ${idMatch[0]}`);
            return idMatch[0];
          }
        }
      } catch (error) {
        logger.debug('Could not extract ID from selector, trying other methods...');
      }
    }
    
    // Method 3: Try to find ID in page text
    const pageText = await page.textContent('body');
    if (pageText) {
      // Look for patterns like "Customer ID: 12345" or "ID: 12345"
      const idPatterns = [
        /Customer ID[:\s]+(\d+)/i,
        /ID[:\s]+(\d+)/i,
        /customer[:\s]+(\d+)/i,
      ];
      
      for (const pattern of idPatterns) {
        const match = pageText.match(pattern);
        if (match && match[1]) {
          logger.info(`Extracted customer ID from page text: ${match[1]}`);
          return match[1];
        }
      }
    }
    
    logger.warn('Could not extract customer ID from page');
    return null;
  } catch (error: any) {
    logger.error('Error extracting customer ID:', error);
    return null;
  }
}

/**
 * Create a new customer in ESS storage software
 * 
 * This is the main function that orchestrates the entire process:
 * 1. Opens browser and logs in
 * 2. Navigates to new customer page
 * 3. Fills in customer information
 * 4. Submits the form
 * 5. Extracts the customer ID
 * 
 * @param customerData - The customer data to create (name, email, phone)
 * @returns The ESS customer ID if successful, null if failed
 * 
 * Example usage:
 * const customerId = await createCustomerInESS({
 *   name: 'John Smith',
 *   email: 'john@example.com',
 *   phone: '555-123-4567'
 * });
 * if (customerId) {
 *   console.log(`Customer created with ID: ${customerId}`);
 * }
 */
export async function createCustomerInESS(
  customerData: ESSCustomerData
): Promise<string | null> {
  let page: Page | null = null;
  
  try {
    logger.info(`Creating customer in ESS: ${customerData.name}`);
    
    // Initialize browser if needed
    const browserInstance = await initBrowser(true); // Set to false to see browser
    
    // Create a new page (browser tab)
    page = await browserInstance.newPage();
    
    // Step 1: Login to ESS
    const loginSuccess = await loginToESS(page);
    if (!loginSuccess) {
      logger.error('Failed to login to ESS');
      return null;
    }
    
    // Step 2: Navigate to new customer page
    logger.info('Navigating to new customer page...');
    await page.goto(config.essNewCustomerUrl, {
      waitUntil: 'networkidle',
      timeout: PAGE_LOAD_TIMEOUT,
    });
    
    // Wait a bit for the page to fully load
    await page.waitForTimeout(2000);
    
    // Step 3: Fill in customer information
    logger.info('Filling in customer information...');
    
    // Fill name
    await page.waitForSelector(CUSTOMER_NAME_SELECTOR, { timeout: PAGE_LOAD_TIMEOUT });
    await page.fill(CUSTOMER_NAME_SELECTOR, customerData.name);
    await page.waitForTimeout(ACTION_DELAY);
    
    // Fill email
    await page.waitForSelector(CUSTOMER_EMAIL_SELECTOR, { timeout: PAGE_LOAD_TIMEOUT });
    await page.fill(CUSTOMER_EMAIL_SELECTOR, customerData.email);
    await page.waitForTimeout(ACTION_DELAY);
    
    // Fill phone
    await page.waitForSelector(CUSTOMER_PHONE_SELECTOR, { timeout: PAGE_LOAD_TIMEOUT });
    await page.fill(CUSTOMER_PHONE_SELECTOR, customerData.phone);
    await page.waitForTimeout(ACTION_DELAY);
    
    // Step 4: Submit the form
    logger.info('Submitting customer form...');
    await page.waitForSelector(SUBMIT_BUTTON_SELECTOR, { timeout: PAGE_LOAD_TIMEOUT });
    await page.click(SUBMIT_BUTTON_SELECTOR);
    
    // Step 5: Wait for form submission to complete
    // The page might redirect or show a success message
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000); // Wait for any redirects or success messages
    
    // Step 6: Check for success
    // Look for the success indicator (text or element)
    try {
      if (SUCCESS_INDICATOR_SELECTOR.startsWith('text=')) {
        // Looking for text content
        const textToFind = SUCCESS_INDICATOR_SELECTOR.replace('text=', '');
        await page.waitForSelector(`text=${textToFind}`, { timeout: 10000 });
      } else {
        // Looking for an element
        await page.waitForSelector(SUCCESS_INDICATOR_SELECTOR, { timeout: 10000 });
      }
      logger.info('Customer creation successful!');
    } catch (error) {
      // Success indicator not found - might still be successful, continue
      logger.warn('Success indicator not found, but continuing...');
    }
    
    // Step 7: Extract customer ID
    const customerId = await extractCustomerId(page);
    
    if (customerId) {
      logger.info(`Customer created successfully with ID: ${customerId}`);
      return customerId;
    } else {
      logger.warn('Customer may have been created, but could not extract ID');
      // Take a screenshot for debugging
      await page.screenshot({ path: 'screenshots/customer-created-no-id.png' });
      return null;
    }
  } catch (error: any) {
    logger.error('Error creating customer in ESS:', error);
    
    // Take a screenshot for debugging
    if (page) {
      try {
        await page.screenshot({ path: 'screenshots/customer-creation-error.png' });
        logger.info('Screenshot saved to screenshots/customer-creation-error.png');
      } catch (screenshotError) {
        logger.error('Failed to take screenshot:', screenshotError);
      }
    }
    
    return null;
  } finally {
    // Close the page (but keep browser open for reuse)
    if (page) {
      await page.close();
    }
  }
}

/**
 * Test the ESS login (useful for debugging)
 * 
 * This function just tests if you can log into ESS.
 * Use this to verify your login credentials and selectors are correct.
 * 
 * @returns true if login successful, false otherwise
 */
export async function testESSLogin(): Promise<boolean> {
  let page: Page | null = null;
  
  try {
    logger.info('Testing ESS login...');
    
    const browserInstance = await initBrowser(false); // Set to false to see browser
    page = await browserInstance.newPage();
    
    const success = await loginToESS(page);
    
    if (success) {
      logger.info('Login test successful!');
      // Keep browser open for a few seconds so you can see it
      await page.waitForTimeout(5000);
    } else {
      logger.error('Login test failed');
    }
    
    return success;
  } catch (error: any) {
    logger.error('Error testing ESS login:', error);
    return false;
  } finally {
    if (page) {
      await page.close();
    }
  }
}
