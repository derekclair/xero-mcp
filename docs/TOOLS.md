# MCP tool catalog (Phase 1)

All tools return JSON text. Errors include `code`, optional `required_scope`, and Xero validation details when present.

## Session

| Tool | Description |
|------|-------------|
| `xero_whoami` | User, scopes, orgs (no tokens) |
| `list_organisations` | Authorised tenants |
| `set_active_organisation` | Set active `tenant_id` |
| `list_granted_scopes` | Scope list for this session |

## Contacts

| Tool | R/W |
|------|-----|
| `list_contacts`, `get_contact` | R |
| `create_contact`, `update_contact` | W |

## Receivables / payables

| Tool | R/W | Notes |
|------|-----|-------|
| `list_invoices` | R | ACCREC |
| `list_bills` | R | ACCPAY |
| `get_invoice` | R | Either type |
| `create_invoice`, `create_bill` | W | Default **DRAFT**. `AUTHORISED` needs `confirm: true` |
| `update_invoice`, `update_bill` | W | `AUTHORISED`, `VOIDED`, and `DELETED` need `confirm: true` |
| `email_invoice` | W | Needs `confirm: true` |
| `list_credit_notes` | R | |
| `create_credit_note` | W | Default **DRAFT**. `AUTHORISED` needs `confirm: true` |
| `allocate_credit_note` | W | Needs `confirm: true` |
| `list_quotes`, `create_quote` | R/W | |
| `list_purchase_orders`, `create_purchase_order` | R/W | |
| `list_repeating_invoices` | R | |
| `list_items` | R | |

## Payments

| Tool | R/W | Notes |
|------|-----|-------|
| `list_payments`, `get_payment` | R | |
| `create_payment` | W | Needs `confirm: true`. Explicit amount + bank account |
| `delete_payment` | W | `confirm: true` |
| `list_batch_payments` | R | |
| `create_batch_payment` | W | Needs `confirm: true` |
| `list_overpayments` | R | |
| `allocate_overpayment` | W | Needs `confirm: true` |
| `list_prepayments` | R | |
| `allocate_prepayment` | W | Needs `confirm: true` |

## Banking (ledger)

| Tool | R/W | Notes |
|------|-----|-------|
| `list_bank_transactions`, `get_bank_transaction` | R | Includes `IsReconciled` when present |
| `create_bank_transaction` | W | Needs `confirm: true`. Status is `AUTHORISED` only (no draft). Not feed matching |
| `update_bank_transaction` | W | `DELETED` needs `confirm: true`. Not feed matching |
| `list_bank_transfers` | R | |
| `create_bank_transfer` | W | Needs `confirm: true` |

## Reports

| Tool | Scope family |
|------|----------------|
| `get_profit_and_loss` | profitandloss |
| `get_balance_sheet` | balancesheet |
| `get_trial_balance` | trialbalance |
| `get_executive_summary` | executivesummary |
| `get_bank_summary` | banksummary |
| `get_aged_receivables`, `get_aged_payables` | aged |

## Settings

| Tool | Description |
|------|-------------|
| `list_accounts` | Chart of accounts / bank accounts |
| `list_tax_rates` | Tax rates |
| `list_tracking_categories` | Tracking |
| `list_currencies` | Currencies |
| `get_organisation` | Org profile |

## Attachments

| Tool | R/W |
|------|-----|
| `list_attachments` | R |
| `upload_attachment` | W (base64, max 5MB in tool) |

## Agent guidance

1. Always establish **active organisation** before data tools.  
2. Prefer **filters** (`where`, `page`, date ranges) over full dumps.  
3. Create **DRAFT** invoices, bills, and credit notes unless the call is meant to post.  
4. Without `confirm: true`, these are refused (`confirmation_required`) and nothing is sent to Xero: bank transactions and transfers, payments, batch payments, allocations, invoice email, and invoice, bill, or credit note changes to `AUTHORISED`, `VOIDED`, or `DELETED`.  
5. Show what will be sent, then call again with `confirm: true`. The calling agent sets `confirm`. It blocks an accidental first call; it does not record a separate approval.  
6. For “reconcile the bank,” use payments + bank transactions + reports; do not invent statement-line match APIs.  
