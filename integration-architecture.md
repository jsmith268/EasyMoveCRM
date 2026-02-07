# Integration Architecture: Easy Storage Solutions ↔ QuickBooks Online ↔ HubSpot

## System Overview

```
┌─────────────────────┐       ┌─────────────────────┐       ┌─────────────────────┐
│  Easy Storage       │       │  QuickBooks Online   │       │     HubSpot CRM     │
│  Solutions (ESS)    │──────▶│  (QBO)               │◀─────▶│                     │
│                     │       │                      │       │                     │
│ • Customer records  │ Push  │ • Customer records   │ Sync  │ • Customer records  │
│ • Bundled invoices  │──────▶│ • Invoices (raw)     │       │ • Lead source       │
│ • Limited products  │       │ • Products/Services  │       │ • Full contact data │
│                     │       │ • Tax rates          │       │                     │
└─────────────────────┘       └─────────────────────┘       └─────────────────────┘
         │                           ▲    ▲                         │
         │                           │    │                         │
         │     ┌─────────────────────┘    └──────────┐              │
         │     │                                     │              │
         ▼     ▼                                     │              ▼
┌──────────────────────┐              ┌──────────────────────────────────┐
│  Make / n8n          │              │  Master Cross-Reference Table   │
│  Automation Layer    │◀────────────▶│  (Google Sheet or Airtable)     │
│                      │              │                                  │
│ • Invoice cleanup    │              │ • ESS Customer ID                │
│ • Customer matching  │              │ • QBO Customer ID                │
│ • Data sync          │              │ • HubSpot Contact ID             │
│ • AI line item parse │              │ • Email / Phone / Name           │
└──────────────────────┘              └──────────────────────────────────┘
```

---

## Phase 1: Foundation Setup

### Step 1.1 — Create the Master Cross-Reference Table

This is the backbone of the entire integration. Create a Google Sheet (or Airtable base) with the following columns:

| Column | Description | Example |
|--------|-------------|---------|
| `ess_customer_id` | The unique ID from Easy Storage Solutions | `1042` |
| `qbo_customer_id` | The QBO internal Customer ID | `145` |
| `hubspot_contact_id` | The HubSpot Contact Record ID | `501` |
| `display_name_qbo` | The full QBO Display Name | `John Smith - 1042` |
| `customer_name` | Clean customer name | `John Smith` |
| `email` | Primary email | `john@example.com` |
| `phone` | Primary phone | `555-123-4567` |
| `match_status` | Auto / Manual / Unmatched | `Auto` |
| `last_synced` | Timestamp of last sync | `2025-02-06T10:00:00Z` |

**Why this table matters:** The ESS customer ID is currently embedded in the QBO Display Name (e.g., "John Smith - 1042"). If anyone ever edits that display name, you lose the link. This table preserves the mapping independently of any single system's naming conventions.

### Step 1.2 — Parse Existing QBO Customers to Populate the Table

Write an n8n or Make scenario (or a one-time script) that:

1. Pulls all customers from QBO via the QBO API
2. Parses each Display Name using the pattern: `[Name] - [ESS ID]`
3. Extracts the ESS Customer ID and the clean customer name
4. Writes each row to the Master Cross-Reference Table

**Regex pattern for parsing:**
```
^(.+?)\s*-\s*(\d+)$
```
- Group 1 = Customer Name
- Group 2 = ESS Customer ID

**Edge case handling:**
- If a display name doesn't match the pattern, flag it as `match_status = "Manual Review"`
- If a customer has no ESS ID in their name (e.g., manually created), flag for manual mapping
- Store the QBO Customer ID (from the API response, not the display name) — this is immutable

### Step 1.3 — Add Custom Fields to QBO

QBO Plus supports custom fields (up to 3). Add:

1. **ESS Customer ID** — Populate this from the parsed display name during initial migration
2. **HubSpot Contact ID** — Will be populated once HubSpot is set up

This provides a backup mapping directly inside QBO, so even if the Master Table is unavailable, the IDs are stored on the customer record itself.

**How to add custom fields in QBO:**
- Go to Settings → Custom Fields → Add Field → Apply to Customers
- Name them exactly: `ESS Customer ID` and `HubSpot Contact ID`

### Step 1.4 — Create the Product/Service Mapping Spreadsheet

Create a separate Google Sheet that maps ESS's bundled descriptions to your actual QBO Products/Services:

| Column | Description | Example |
|--------|-------------|---------|
| `ess_description_keywords` | Keywords/phrases that appear in ESS line items | `10x10, climate, monthly` |
| `qbo_item_name` | Exact QBO Product/Service name | `10x10 Climate Controlled Unit - Monthly` |
| `qbo_item_id` | QBO Item ID (from API) | `23` |
| `unit_price` | Default price | `150.00` |
| `tax_code` | Correct QBO Tax Code | `TAX` or `NON` |
| `tax_rate_percent` | Actual tax rate | `8.25` |
| `category` | Product category | `Storage Unit` |

**Include ALL products/services** the company offers, not just the 7 that ESS supports. This is the AI's reference dictionary for parsing invoices.

---

## Phase 2: HubSpot Setup

### Step 2.1 — HubSpot Tier Recommendation

**HubSpot Starter Customer Platform — $20/month/seat** (as of early 2025)

This gives you:
- Full CRM with contacts, companies, deals
- Custom properties (which you need for ESS ID and QBO ID)
- Forms and basic lead capture
- API access for Make/n8n integration
- 1,000 custom properties
- Up to 15M contacts

**You do NOT need:**
- Operations Hub (because you're using Make/n8n for sync logic)
- The native HubSpot-QBO integration (it's limited and won't handle your custom matching)
- Marketing Hub Professional (unless you need advanced marketing automation later)

> **Note:** HubSpot's pricing changes frequently. Verify current pricing at hubspot.com/pricing before purchasing. The key requirement is API access and custom properties, which Starter provides.

### Step 2.2 — Create Custom Properties in HubSpot

On the **Contact** object, create these custom properties:

| Property Name | Internal Name | Type | Description |
|--------------|---------------|------|-------------|
| ESS Customer ID | `ess_customer_id` | Single-line text | Links to Easy Storage Solutions |
| QBO Customer ID | `qbo_customer_id` | Single-line text | Links to QuickBooks Online |
| Storage Unit Number | `storage_unit_number` | Single-line text | Current unit assignment |
| Unit Size | `unit_size` | Dropdown | 5x5, 5x10, 10x10, 10x15, 10x20, etc. |
| Move-In Date | `move_in_date` | Date picker | When they started renting |
| Monthly Rate | `monthly_rate` | Number | Current monthly rate |
| Account Status | `account_status` | Dropdown | Active, Past Due, Moved Out, Reserved |

### Step 2.3 — Initial Customer Import into HubSpot

1. Export the Master Cross-Reference Table to CSV
2. Enrich with additional customer data from QBO (addresses, emails, phones) via the QBO API
3. Import into HubSpot, mapping:
   - `ess_customer_id` → ESS Customer ID property
   - `qbo_customer_id` → QBO Customer ID property
   - Name, email, phone → Standard HubSpot fields
4. After import, update the Master Cross-Reference Table with the new HubSpot Contact IDs

---

## Phase 3: Customer Matching Engine (The Core Logic)

This is the most critical piece. Build this as a reusable module in Make or n8n.

### Matching Priority Waterfall

When ANY system creates or updates a customer, the matching engine runs this waterfall:

```
STEP 1: ESS Customer ID Lookup (Deterministic — 100% confidence)
  └─ Check Master Table for ess_customer_id
  └─ If found → Match confirmed → Update all systems → DONE

STEP 2: QBO Customer ID Lookup (Deterministic — 100% confidence)
  └─ Check Master Table for qbo_customer_id
  └─ If found → Match confirmed → Update all systems → DONE

STEP 3: HubSpot Contact ID Lookup (Deterministic — 100% confidence)
  └─ Check Master Table for hubspot_contact_id
  └─ If found → Match confirmed → Update all systems → DONE

STEP 4: Email Match (High confidence — 95%)
  └─ Search all three systems by email address
  └─ If exactly one match → Auto-match → Populate IDs → DONE
  └─ If multiple matches → Flag for manual review

STEP 5: Phone Match (Medium confidence — 80%)
  └─ Normalize phone numbers (strip formatting, country code)
  └─ Search by normalized phone
  └─ If exactly one match → Auto-match → Populate IDs → DONE
  └─ If multiple matches → Flag for manual review

STEP 6: Name Match (Lower confidence — 60%)
  └─ Fuzzy match on customer name (Levenshtein distance or similar)
  └─ If confidence > 90% and only one match → Auto-match → DONE
  └─ Otherwise → Flag for manual review

STEP 7: No Match Found
  └─ Create new records in systems that don't have this customer
  └─ Populate Master Table with all new IDs
  └─ Set match_status = "New"
```

### Why This Is Resilient

- **If someone renames a customer in QBO:** The ESS ID is stored in the QBO custom field AND the Master Table. The display name is irrelevant after initial parsing.
- **If someone renames a contact in HubSpot:** The QBO ID and ESS ID are stored in HubSpot custom properties AND the Master Table.
- **If a new customer is created in ESS:** It pushes to QBO with the ESS ID in the display name. The automation parses it, checks the Master Table, and either matches to an existing HubSpot contact or creates a new one.
- **If a new contact is created in HubSpot:** The automation checks email/phone against the Master Table and QBO, finds the match, and populates all IDs.

---

## Phase 4: Invoice Cleanup Automation

This is the workflow that fires every time ESS pushes an invoice to QBO.

### Step 4.1 — Detect New/Updated Invoices

**Option A (Preferred): QBO Webhooks**
- Register a webhook with QBO for the `Invoice` entity
- QBO will POST a notification whenever an invoice is created or updated
- In Make/n8n, create a webhook trigger to receive these

**Option B (Fallback): Polling**
- Run a scheduled scenario every 15-30 minutes
- Query QBO API: `SELECT * FROM Invoice WHERE MetaData.LastUpdatedTime > '[last_poll_time]'`
- Process any new invoices found

### Step 4.2 — Identify ESS-Generated Invoices

Not all invoices in QBO will come from ESS. You need to filter:

1. Check if the invoice has characteristics of an ESS invoice:
   - Single line item (ESS bundles everything)
   - Customer display name matches the `[Name] - [ID]` pattern
   - OR the customer has an ESS Customer ID in the custom field
2. If it's an ESS invoice → Continue to cleanup
3. If it's not → Skip (it was manually created or from another source)

**Add a custom field or tag to processed invoices** (e.g., a memo/note field = "Processed by automation") so you don't reprocess them.

### Step 4.3 — Parse the Bundled Line Item with AI

This is where the AI model comes in. Send the bundled invoice description to an AI (Claude API via HTTP request in Make/n8n) along with the Product/Service Mapping Spreadsheet.

**Prompt template:**

```
You are an invoice parsing assistant for a self-storage company.

INVOICE DATA:
- Customer: {customer_name}
- Invoice Number: {invoice_number}
- Invoice Date: {invoice_date}
- Total Amount: {total_amount}
- Current Line Item Description: {bundled_description}
- Current Line Item Amount: {line_item_amount}

PRODUCT/SERVICE CATALOG (from our QuickBooks):
{contents_of_product_mapping_spreadsheet}

TAX RULES:
- Storage unit rentals are taxable at {tax_rate}%
- Insurance/protection plans are non-taxable
- Late fees are non-taxable
- Admin fees are taxable
- {add any other company-specific tax rules}

INSTRUCTIONS:
Parse the bundled description into individual line items. For each line item, provide:
1. qbo_item_name — must exactly match a name from the catalog above
2. qbo_item_id — the corresponding ID from the catalog
3. description — a clean description for the invoice line
4. quantity — default to 1 unless clearly stated otherwise
5. unit_price — the price for this item
6. tax_code — "TAX" for taxable, "NON" for non-taxable
7. amount — quantity × unit_price

The sum of all line item amounts (before tax) must equal or closely approximate
the original total of {total_amount}.

Respond ONLY in this JSON format:
{
  "line_items": [
    {
      "qbo_item_name": "...",
      "qbo_item_id": "...",
      "description": "...",
      "quantity": 1,
      "unit_price": 0.00,
      "tax_code": "TAX",
      "amount": 0.00
    }
  ],
  "notes": "Any observations or ambiguities",
  "total_before_tax": 0.00,
  "tax_amount": 0.00,
  "total_with_tax": 0.00
}
```

### Step 4.4 — Validate the AI Output

Before modifying the invoice, validate:

1. **Total check:** Do the parsed line items sum to the original invoice total (within a small tolerance, e.g., $0.05)?
2. **Item check:** Do all `qbo_item_id` values exist in your QBO account?
3. **Tax check:** Are tax codes properly assigned per your rules?

**If validation fails:**
- Log the invoice for manual review
- Send a notification (email or Slack) to the team
- Do NOT modify the invoice

### Step 4.5 — Update the Invoice in QBO

Using the QBO API (via Make's QBO module or n8n's HTTP request):

1. **Read the current invoice** — GET the full invoice object (you need the `SyncToken` for updates)
2. **Replace the line items:**
   - Clear the existing `Line` array
   - Build new `Line` items from the AI-parsed output
   - Each line item needs:
     ```json
     {
       "DetailType": "SalesItemLineDetail",
       "Amount": 150.00,
       "Description": "10x10 Climate Controlled Unit - Monthly Rent",
       "SalesItemLineDetail": {
         "ItemRef": { "value": "23", "name": "10x10 Climate Controlled" },
         "Qty": 1,
         "UnitPrice": 150.00,
         "TaxCodeRef": { "value": "TAX" }
       }
     }
     ```
3. **Set the correct global tax rate** on the invoice if needed
4. **POST the updated invoice** back to QBO
5. **Mark as processed** — Add a private note or custom field: "Auto-processed [timestamp]"

### Step 4.6 — Logging and Error Handling

Maintain an **Invoice Processing Log** (Google Sheet or database):

| Column | Example |
|--------|---------|
| Invoice Number | `INV-1042` |
| Customer | `John Smith` |
| Original Description | `Unit rental + insurance + late fee...` |
| Parsed Line Items | `[JSON summary]` |
| Validation Status | `Pass / Fail` |
| Processing Status | `Success / Error / Manual Review` |
| Timestamp | `2025-02-06T10:30:00Z` |
| Error Details | (if any) |

---

## Phase 5: Ongoing Sync Workflows

### Workflow 1: New Customer in ESS → QBO → HubSpot

**Trigger:** QBO webhook or poll detects a new customer with `[Name] - [ESS ID]` pattern

1. Parse the Display Name to extract ESS Customer ID and clean name
2. Store ESS ID in QBO custom field
3. Run the Matching Engine (Phase 3):
   - Check Master Table — likely no match (new customer)
   - Check HubSpot by email/phone — may find a lead that already exists
4. If no HubSpot match: Create new HubSpot contact with ESS ID and QBO ID in custom properties
5. If HubSpot match found: Update existing contact with ESS ID and QBO ID
6. Update Master Cross-Reference Table with all three IDs

### Workflow 2: New/Updated Contact in HubSpot → QBO

**Trigger:** HubSpot webhook on contact create/update

1. Run the Matching Engine to find the QBO customer
2. If matched: Update QBO customer record with new details (name, email, phone, address)
3. If not matched: Create new customer in QBO, update Master Table
4. **Do NOT push to ESS** (it has no inbound integration)

### Workflow 3: Invoice Created in QBO (from ESS) → Cleanup → Notify

**Trigger:** QBO webhook for new invoice

1. Identify if it's an ESS-generated invoice
2. Run the AI invoice parsing workflow (Phase 4)
3. Update the invoice in QBO
4. Optionally: Create a corresponding deal or activity in HubSpot tied to the matched contact

### Workflow 4: Periodic Reconciliation (Weekly)

**Trigger:** Scheduled (e.g., every Sunday at midnight)

1. Pull all customers from QBO
2. Pull all contacts from HubSpot
3. Compare against Master Cross-Reference Table
4. Flag any:
   - QBO customers without HubSpot matches
   - HubSpot contacts without QBO matches
   - Mismatched data (name/email/phone differences)
5. Generate a reconciliation report and email it to the team

---

## Phase 6: Implementation Order and Timeline

### Week 1: Foundation
- [ ] Set up Master Cross-Reference Table (Google Sheet)
- [ ] Run one-time QBO customer export and parsing script
- [ ] Populate the Master Table with ESS IDs and QBO IDs
- [ ] Create QBO custom fields (ESS Customer ID, HubSpot Contact ID)
- [ ] Backfill QBO custom fields from parsed data
- [ ] Create the Product/Service Mapping Spreadsheet

### Week 2: HubSpot
- [ ] Purchase HubSpot Starter
- [ ] Create all custom properties
- [ ] Import customers from Master Table into HubSpot
- [ ] Update Master Table with HubSpot Contact IDs
- [ ] Backfill QBO custom fields with HubSpot Contact IDs

### Week 3: Core Automations
- [ ] Build the Customer Matching Engine in Make/n8n
- [ ] Build Workflow 1: New ESS customer flow
- [ ] Build Workflow 2: HubSpot → QBO sync
- [ ] Set up QBO webhooks (or polling schedule)
- [ ] Set up HubSpot webhooks

### Week 4: Invoice Cleanup
- [ ] Build the AI invoice parsing prompt and test with sample invoices
- [ ] Build the invoice detection and filtering logic
- [ ] Build the QBO invoice update workflow
- [ ] Build validation and error handling
- [ ] Set up the Invoice Processing Log
- [ ] Test with 10-20 real invoices in a QBO sandbox

### Week 5: Testing and Reconciliation
- [ ] Build Workflow 4: Weekly reconciliation
- [ ] End-to-end testing with live data
- [ ] Monitor and tune the AI parsing accuracy
- [ ] Document edge cases and manual review procedures

---

## Cost Estimate

| Item | Monthly Cost |
|------|-------------|
| HubSpot Starter (1 seat) | ~$20 |
| Make (Core plan, 10K ops) | ~$10.59 |
| — OR n8n Cloud (Starter) | ~$24 |
| Claude API (for invoice parsing) | ~$5-15 (depends on volume) |
| Google Sheets (Master Table) | Free |
| QBO Plus (already have) | Existing cost |
| **Total** | **~$36-60/month** |

> Note: If invoice volume is high (100+/month), Claude API costs may increase. Consider caching common parsing patterns to reduce API calls.

---

## Key Risk Mitigations

1. **Never trust display names as identifiers.** Always use system-generated IDs stored in the Master Table and custom fields.

2. **Always validate AI output before writing to QBO.** The validation step in Phase 4 prevents bad data from corrupting your books.

3. **Log everything.** Every match, every invoice transformation, every sync event. You'll need this for debugging and auditing.

4. **Build a manual review queue.** Not everything can be automated. Have a clear process for handling edge cases flagged by the system.

5. **Test with a QBO Sandbox first.** Intuit provides sandbox companies for API testing. Never test invoice modifications on production data first.

6. **Rate limiting.** QBO API has rate limits (typically 500 requests per minute per company). Make sure your polling and bulk operations respect this.
