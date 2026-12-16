<!-- Source: Radar Acc Master Prompt V2 (general features added), split verbatim. Do not edit requirements here without recording the change in docs/decisions.md. -->

**Global Platform Feature: Financial Management & Online Payments**

Implement a centralized **Financial Management & Online Payments** system across RADAR. This module must provide a unified financial infrastructure for managing paid services, course pricing, orders, invoices, discounts, online transactions, refunds, and financial reporting.

The implementation must be integrated with the existing six platform sections without duplicating financial logic across workspaces.

**1. Core Financial Architecture**

Create a centralized financial system with the following distinct entities:

- **Service / Offering:** A paid service or course available for purchase.

- **Order:** A purchase request associated with a specific service or course and customer.

- **Proforma Invoice:** A preliminary invoice generated before payment.

- **Invoice:** The final financial document associated with an order.

- **Payment Transaction:** A record of an online payment attempt and its verified result.

- **Discount Code:** A configurable discount that can be applied to eligible orders.

- **Refund:** A full or partial reversal of a previously successful payment.

- **Financial Record:** A traceable record of financial operations and changes.

These entities must be connected but remain logically distinct. Their statuses and relationships must be managed centrally.

The architecture must support future expansion to additional paid service types without requiring a redesign of the financial core.

**2. Service & Pricing Management**

Administrators must be able to define and manage paid offerings.

Current requirements:

- Each course must have its own independent price.

- Course pricing must be configurable independently of other courses.

- The system must support defining additional paid services in the future.

- Mentoring services must not have an active price or payment workflow in the current implementation.

- However, the data model and service architecture must support introducing paid mentoring services in the future.

- Services and courses must have configurable availability and purchasing status.

- Price changes must not silently modify existing orders, invoices, or completed transactions. Each order must retain the price and financial conditions applicable when it was created.

Do not create a payment requirement for services or program activities that have already been paid for. When a company enters an accelerator program with its required services already settled, the platform must recognize that financial status and must not request payment again for those services.

**3. Order Management**

Implement a centralized order management system.

Each order must include:

- Unique order identifier.

- Customer or company association.

- Associated service or course.

- Order creation date.

- Base price.

- Applied discount, if any.

- Tax and additional charges, if applicable.

- Final payable amount.

- Currency.

- Order status.

- Associated proforma invoice and final invoice.

- Associated payment transactions.

The system must prevent duplicate purchases or payment requests for an already-paid service when the same entitlement is still valid.

Support appropriate order statuses, including pending, awaiting payment, paid, cancelled, expired, partially refunded, and refunded.

**4. Online Payment Gateway**

Implement online payments through a configurable payment gateway integration.

Requirements:

- Support the currently selected payment gateway through a centralized integration layer.

- Keep gateway configuration manageable from the Admin Workspace.

- Implement secure server-side payment verification.

- Do not consider a payment successful based solely on a client-side redirect or browser response.

- Handle gateway callbacks and delayed responses reliably.

- Implement idempotency to prevent duplicate transactions.

- Support failed, cancelled, pending, processing, successful, and unknown or awaiting-verification payment states.

- Allow users to retry eligible failed or expired payment attempts.

- Maintain a complete history of payment attempts.

- Never store sensitive bank card information in the platform database.

Manual payment registration and bank-transfer receipt uploads are explicitly outside the scope of the current system.

**Currency**

The active currency in the current implementation must be Iranian Rial (IRR).

Design the financial data model to support multiple currencies in the future, including currency codes and exchange-rate records where necessary. However:

- Do not activate foreign-currency payments.

- Do not implement automatic currency conversion.

- Do not introduce exchange-rate calculations into current payment workflows.

**5. Invoice & Proforma Invoice Management**

Implement both preliminary and final invoices.

**Proforma Invoice**

- Allow generating a proforma invoice before payment.

- Display the customer, order details, itemized prices, discounts, taxes, total payable amount, currency, and issue date.

- Clearly identify the document as a proforma invoice rather than a final payment-confirmation document.

- Allow the customer to view and access the proforma invoice from the Company Workspace.

**Final Invoice**

- Generate the final invoice according to the configured financial workflow, with the final financial status clearly represented.

- Include a unique invoice number, customer details, order details, itemized amounts, discounts, taxes, final amount, currency, issue date, and payment status.

- Allow customers to access and view their invoices.

- Provide downloadable invoice documents in an appropriate format, such as PDF.

Invoice records must remain linked to their original orders and transactions.

Do not treat an invoice and a payment receipt as the same document. Payment confirmation must be represented separately from invoice issuance.

**6. Discounts & Discount Codes**

Implement a discount-code management system.

Administrators must be able to:

- Create and manage discount codes.

- Define fixed-amount or percentage-based discounts.

- Set validity periods.

- Set maximum usage limits.

- Define whether a code can be used once per customer or multiple times.

- Restrict a discount code to specific courses, services, or eligible customer groups.

- Create codes for a specific company or customer when needed.

- Activate, deactivate, and expire codes.

- View usage history and discount-related reports.

The current system must support general and targeted discount codes.

Seasonal or occasion-based promotional campaign management is not required in the current implementation.

The backend must validate discount eligibility and calculate discounts server-side. Users must not be able to manipulate discount amounts or bypass eligibility rules through client-side changes.

**7. Tax & Additional Charges**

Implement configurable tax and additional-charge settings.

Administrators must be able to:

- Enable or disable tax and additional charges.

- Set the applicable percentage.

- Set the percentage to zero when no tax is applicable.

- Configure whether the tax is calculated on the base amount or on the applicable amount after discounts.

- Display tax and additional charges as separate line items in proforma invoices, final invoices, and order summaries.

The tax configuration must be centrally managed and consistently applied to all relevant financial calculations.

The system must preserve the applicable tax settings and calculated amounts for existing orders and invoices, even if the global configuration changes later.

**8. Refund Management**

Implement a controlled refund management system.

Administrators with appropriate financial permissions must be able to:

- Review successful transactions.

- Initiate full or partial refunds where supported by the payment gateway.

- Record refund reasons.

- Track refund status.

- View the relationship between the original transaction and refund transaction.

- Maintain a complete refund history.

Refunds must be processed through the supported gateway integration where possible.

A refund must not silently erase or overwrite the original successful payment. All financial operations must remain traceable.

**9. Financial Records & Reporting**

Provide centralized financial records and reporting in the Admin Workspace.

Reports must include:

- Total revenue.

- Revenue by course or service.

- Order volume and status.

- Successful and failed transactions.

- Pending and unverified transactions.

- Refund totals.

- Discount usage and discount amounts.

- Tax totals.

- Revenue over configurable date ranges.

- Customer and company financial histories.

Provide filters for date, company, service, course, order status, transaction status, and other relevant financial attributes.

Financial records must be searchable and exportable through the appropriate administrative tools.

Do not implement a full accounting or bookkeeping system, balance-sheet management, payroll, or staff compensation management as part of this module.

**10. Workspace Integration**

**10.1 Public Website**

Integrate purchasing and payment functionality only where a paid course or service is explicitly published and made available for public purchase.

Where applicable, support:

- Displaying the published price.

- Displaying applicable taxes and discounts.

- Starting an order.

- Applying an eligible discount code.

- Viewing the order summary.

- Generating a proforma invoice.

- Redirecting to the online payment gateway.

- Handling payment results securely.

Do not expose unpublished offerings, internal financial records, or administrative financial information on the public website.

Do not assume that every accelerator program or service must be publicly purchasable.

**10.2 Company Workspace**

Provide a dedicated financial area for companies.

Authorized company members must be able to:

- View their company's orders.

- View purchased courses and services.

- View payment status.

- Access proforma and final invoices.

- View payment confirmations and transaction history.

- Initiate payments for eligible unpaid orders.

- Retry eligible failed payments.

- Apply valid discount codes when creating an order.

- View applicable refunds and their statuses.

Financial visibility must be company-based rather than creator-based. Authorized members of the same company must be able to access the company's relevant financial records, regardless of which member created the order.

However, sensitive financial operations must remain permission-controlled.

The system must recognize services already paid for and must not request payment again for the same settled entitlement.

**10.3 Coach Workspace**

No active financial management interface is required for coaches in the current implementation.

However, the architecture must allow future controlled access to relevant financial information, such as the payment status of companies under their supervision, without duplicating financial records or business logic.

Do not expose financial information to coaches by default.

**10.4 Mentor & Evaluator Workspace**

No active payment or financial management functionality is required.

Mentoring services must remain free of active pricing and payment workflows in the current version.

Keep the architecture extensible for future paid mentoring services without implementing them now.

Staff compensation, mentor fees, and evaluator payments are outside the current scope.

**10.5 Judge / Strategic Council Workspace**

No active financial functionality is required in this workspace.

Do not expose financial records or payment operations to judges or council members.

**10.6 Super Admin / Admin Workspace**

Create a centralized financial management area within the Admin Workspace.

It must provide access to:

- Service and course pricing management.

- Orders.

- Proforma invoices.

- Final invoices.

- Payment transactions.

- Payment gateway configuration.

- Discount codes.

- Tax and additional-charge settings.

- Refund management.

- Company financial histories.

- Financial reports and exports.

Administrators must be able to search, filter, inspect, and manage financial records according to their assigned permissions.

**Financial Administrator Role**

Support a dedicated **Financial Administrator** role or equivalent granular permission profile within the Admin Workspace.

This role must provide access to the financial management capabilities required for financial operations without automatically granting unrestricted access to every administrative module.

Permissions must be configurable and must distinguish between viewing, creating, editing, approving, refunding, exporting, and configuring financial records.

Sensitive operations, particularly refunds and gateway configuration changes, must require the appropriate explicit permissions.

The Super Admin must retain the ability to assign, modify, and revoke financial permissions.

**11. Financial Integrity, Security & Auditability**

Implement the following rules across the entire financial system:

- All financial calculations must be performed and validated on the backend.

- Never trust client-provided prices, discounts, tax amounts, or payment statuses.

- Verify every successful payment with the payment gateway.

- Prevent duplicate orders and duplicate transaction processing where applicable.

- Preserve historical prices and financial conditions for existing orders.

- Never silently delete or overwrite verified financial transactions.

- Maintain traceable records of financial changes and sensitive operations.

- Enforce strict company-level data isolation.

- Apply role-based and permission-based access control to every financial endpoint and operation.

- Protect invoice, payment, and customer financial information from unauthorized access.

- Ensure that failed or uncertain payment callbacks do not incorrectly mark an order as paid.

Integrate with the platform's existing activity logging and notification infrastructure through appropriate integration points. Do not create a separate notification or activity-log system inside this module.

**12. Future Extensibility Without Premature Implementation**

The architecture must support the following future capabilities without implementing their active workflows now:

- Multiple currencies and international payments.

- Paid mentoring services.

- Financial visibility for authorized coaches.

- Additional payment gateways.

- More advanced financial operations and reporting.

- Expanded service and product categories.

Do not create unused interfaces, incomplete workflows, or visible controls for features that are not active in the current version.

**13. Implementation Requirements**

- Implement this as one centralized financial system, not separate payment systems for individual workspaces.

- Reuse the same backend services, data models, transaction records, and validation rules across all relevant sections.

- Integrate with the existing RADAR architecture, authentication, permission system, design system, and course management structure.

- Ensure that all financial workflows function end-to-end, including order creation, proforma invoice generation, payment initiation, server-side verification, final financial documentation, and transaction history.

- Do not modify unrelated modules or existing workflows unless a direct integration is necessary.

- Do not introduce duplicate functionality already implemented elsewhere.

- Ensure that the current implementation is fully functional for IRR-based online payments while keeping the architecture extensible for future requirements.

The final result must be a reliable, centralized, permission-controlled financial infrastructure for RADAR.
