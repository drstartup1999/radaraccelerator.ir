<!-- Source: Radar Acc Master Prompt V2 (general features added), split verbatim. Do not edit requirements here without recording the change in docs/decisions.md. -->

**RADAR — Admin Workspace**

**Product Requirements & Implementation Specification**

**1. Purpose and Scope**

Build the Admin Workspace for RADAR, a multi-program export acceleration platform.

The Admin Workspace is the central environment for configuring and supervising the platform, managing accelerator programs and their activities, managing users and permissions, overseeing companies and organizational relationships, maintaining public content, handling financial operations, supporting users, and accessing platform-wide reports and administrative tools.

The platform includes several distinct workspaces for different roles:

- Company / Team

- Coach

- Mentor

- Strategic Council

- Admin

Each role has its own workspace and permissions. The Admin Workspace must provide the administrative capabilities required to manage the platform without replacing the operational responsibilities of other roles.

**Important distinction:** Admins configure, organize, supervise, and manage the platform's structures and processes. They do not automatically perform the daily operational work assigned to Coaches, Mentors, Companies, or Strategic Council members.

This specification describes the Admin Workspace and its relationship with shared platform services. It does not authorize unrestricted access to every user's private actions or data.

**2. Admin Workspace Structure**

The Admin Workspace consists of eight main modules:

1.  Dashboard

2.  Programs & Activities Management

3.  Users & Access Management

4.  Companies & CRM

5.  Website & Content Management

6.  Finance & Payments

7.  Support & Communications

8.  Reports & System Administration

Use a clear, consistent navigation structure. Each module should have a dedicated landing page and, where necessary, detailed internal pages.

The interface must be responsive, RTL-compatible, and consistent with the RADAR design system.

**3. Module 1 — Dashboard**

Create a centralized administrative dashboard providing an overview of the platform.

Include relevant summary cards, activity indicators, and shortcuts for the following areas:

- Total companies and their current lifecycle statuses.

- Active, upcoming, completed, and archived accelerator programs.

- Admission pipeline and evaluation progress.

- Upcoming courses, classes, sessions, meetings, and other scheduled activities.

- Pending administrative actions and requests.

- Outstanding company reports and overdue submissions.

- Recent platform activity.

- Financial and payment summaries.

- Open support tickets and their statuses.

- Important notifications and announcements.

Allow administrators to navigate directly from dashboard items to the corresponding records or management pages.

Dashboard content and available actions must respect the permissions of the logged-in administrator. Do not display information or actions that the administrator is not authorized to access.

**4. Module 2 — Programs & Activities Management**

This module is the central management environment for accelerator programs and their associated activities.

It must combine the responsibilities of program creation, workspace configuration, and ongoing program operations. Do not implement these as two separate administrative modules.

**4.1. Main Management Page**

Create a landing page that provides an overview of all manageable programs and activities.

The page should support:

- Viewing existing accelerator programs.

- Viewing courses and other relevant activities.

- Searching and filtering records.

<!-- -->

- Filtering by type, status, date, and other useful attributes.

- Displaying basic information such as title, program association, responsible person, creation date, and status.

- Opening an item to access its management environment.

- Creating a new accelerator program, course, or other supported activity.

Use clear status indicators such as Draft, Upcoming, Ongoing, Completed, and Archived where applicable.

The landing page should make it easy to understand what currently exists and where each item stands.

**4.2. Program Creation and Configuration**

Creating an accelerator program should follow a guided configuration process.

The administrator should be able to define:

- Program name and description.

- Program type and general information.

- Start and end dates.

- Application period and relevant deadlines.

- Capacity and admission settings.

- Responsible administrators and authorized staff.

- Coaches and other relevant personnel.

- Program-specific settings.

- Program status.

- Program pricing.

- Relevant courses, educational activities, and other components.

Each accelerator program must have its own dedicated shared Coach Workspace.

Coaches use individual accounts but work within the shared workspace belonging to the accelerator program for which they are authorized.

Administrators must be able to create, configure, and manage these program-specific workspaces.

Companies must be assignable and reassignable between authorized Coaches. Assignment must not be treated as permanent or exclusive.

**4.3. Program Management Environment**

When an administrator opens an existing program, provide a dedicated management environment containing its relevant components.

The exact sections should depend on the program's configuration, but may include:

**A. General Settings**

- Program information and configuration.

- Program status and lifecycle.

- Dates, capacity, and deadlines.

- Responsible personnel.

- Workspace settings.

**B. Admission and Evaluation**

- Application forms and required documents.

- CV review and evaluation stages.

- Initial interviews.

- Language assessments.

- Business knowledge assessments.

- Psychological assessments, where applicable.

- Strategic Council evaluations.

- Final admission outcomes.

- Conditional admission requirements and their verification.

Administrators configure the admission process, evaluation structures, forms, parameters, thresholds, and responsible roles.

The actual assessment and evaluation work remains with the designated Coaches, Mentors, assessors, and Strategic Council members.

The system must support the established admission lifecycle and configurable stages without forcing every program to use every possible stage.

**C. Courses and Educational Activities**

- Courses, classes, and sessions.

- Educational content and learning materials.

- Course schedules and instructors.

- Participant enrollment and access.

- Course progress and completion status.

- Relevant assessments and learning activities.

Administrators must be able to create and configure educational activities within a program. Courses or activities may also exist independently where the platform requires it.

**D. Tasks, Projects, and Company Progress**

- Program phases and milestones.

- Company roadmaps and objectives.

- Assignments and tasks.

- Projects and project evaluation requests.

- Company progress reports.

- Deadlines and follow-up schedules.

Administrators can configure the structure, rules, templates, and assignments of these activities and supervise their status.

Coaches remain responsible for operational monitoring, company follow-up, and the relevant company-level actions.

**E. Mentorship**

- Available mentors and their relevant assignments.

- Mentorship settings and eligibility.

- Mentorship requests and their statuses.

- Mentor assignments and related sessions.

- Administrative oversight of mentorship activity.

Mentors and Coaches retain their respective operational responsibilities and approval permissions.

**F. Calendar and Events**

- Program-related events and meetings.

- Interviews and evaluation sessions.

- Classes and educational sessions.

- Mentorship meetings.

- Other scheduled activities.

Use the shared platform calendar infrastructure described later in this specification.

**G. Program Reports and Monitoring**

- Admission progress.

- Company participation and progress.

- Activity completion.

- Evaluation status.

- Report submission status.

- Relevant program performance indicators.

**H. Program Completion and Archiving**

- Complete a program when its lifecycle ends.

- Preserve historical records and evaluations.

- Archive completed programs.

- Retain relevant relationships between companies, users, activities, and historical records.

**4.4. Courses and Standalone Activities**

Courses, classes, sessions, and other supported activities must be manageable through the same central management environment.

An administrator should be able to:

- Create a new course or activity.

- Configure its information and schedule.

- Define instructors and participants.

- Attach learning materials.

- Create related forms, assessments, and assignments.

- Manage enrollment and access.

- Monitor participation and completion.

- Complete or archive the activity.

Opening an activity should provide its own management environment with the relevant settings and associated components.

Avoid creating separate, disconnected management systems for activities that belong to the same program.

**4.5. Form and Assessment Builders**

Form creation must be integrated into the relevant activity configuration process rather than implemented as an independent main module.

Administrators should be able to create and configure forms for:

- Admission applications.

- CV evaluation.

- Interviews and assessments.

- Language evaluation.

- Business knowledge evaluation.

- Company reports.

- Coach and Mentor evaluations.

- Strategic Council evaluations.

- Project evaluations.

- Course assessments and other relevant activities.

Form configuration should support appropriate field types, required fields, evaluation parameters, scoring scales, weights, and other relevant settings.

Where scoring is involved, the system should support configurable calculation rules, thresholds, and average-score calculations where applicable.

Allow administrators to save reusable forms and assessment structures as templates.

Maintain versioning or snapshots so that modifying a reusable template does not alter previously created activities, submitted forms, or historical evaluation results.

**4.6. Scheduled Reports and Reminders**

Company reporting activities should support configurable submission reminders.

When creating or editing a reporting activity, administrators should be able to define:

- Which role or users must submit the report.

- Submission deadline.

- Whether reminders are recurring.

- Reminder interval and number of reminders.

- Whether the Coach or relevant coach should be notified when a report becomes overdue.

- When reminders should stop, such as after submission or after a configured end date.

Use the shared notification infrastructure.

**4.7. Administrative Responsibility Boundaries**

The Admin Workspace must not become a substitute for other workspaces.

For example:

- Admin configures admission stages and evaluation forms; designated evaluators perform assessments.

- Admin configures program activities; Coaches monitor companies and their progress.

- Admin configures mentorship settings; Coaches and Mentors handle their respective requests and sessions.

- Admin defines reporting structures; companies submit reports and Coaches review them.

- Strategic Council members independently complete their assigned evaluations.

Administrative visibility and intervention must always follow explicit permissions.

**5. Module 3 — Users & Access Management**

Create a centralized environment for managing platform accounts, roles, and permissions.

**5.1. User Management**

Administrators should be able to:

- View and search users.

- Filter by role, status, and other relevant attributes.

- View user profiles and account information.

- Create accounts where appropriate.

- Edit authorized account information.

- Activate, deactivate, or archive accounts.

- Manage role assignments.

- View relevant account activity.

Support the platform's main roles:

- Company / Team

- Coach

- Mentor

- Strategic Council

- Admin

Users must retain their individual accounts even when they participate in shared workspaces.

**5.2. Admin Account Management**

The platform must support multiple Admin accounts.

An administrator with the appropriate permission must be able to create additional Admin accounts and assign permissions to them.

All Admin accounts belong to the Admin role, but they do not necessarily have identical access.

Do not assume that every Admin has unrestricted access to every module or action.

**5.3. Granular Permission Management**

Implement a flexible, permission-based access control system.

Permissions should be independently configurable and combinable.

Relevant permission groups may include:

- Dashboard access.

- Program and activity management.

- User and access management.

- Company and CRM management.

- Website and content management.

- Finance and payment management.

- Support and communications.

- Reports and analytics.

- System administration.

- Backup and recovery.

- Template management.

Support appropriate permission levels such as:

- View.

- Create.

- Edit.

- Manage.

- Approve or perform sensitive actions, where applicable.

Permissions should be enforceable at the relevant module, record, and action levels where needed.

A user with access to one administrative module must not automatically receive access to all other modules.

Sensitive actions, such as changing permissions, accessing financial records, performing recovery operations, or exporting restricted data, must require explicit authorization.

Apply permissions in the backend as well as the interface. Hiding a button is not sufficient access control.

**6. Module 4 — Companies & CRM**

This module combines company oversight with a lightweight internal CRM.

The company records used by Admin and Coach must refer to the same underlying company data. Do not create duplicate company profiles for different workspaces.

**6.1. Company Management**

Administrators with appropriate permissions should be able to:

- View and search registered companies.

- Filter companies by program, lifecycle status, assigned Coach, and other relevant attributes.

- View company profiles and application information.

- Access relevant documents and submitted reports.

- Review company participation and progress.

- Manage program assignments and Coach assignments.

- Reassign companies between authorized Coaches.

- Manage company status transitions where authorized.

- Access relevant historical records.

Company lifecycle must support the established levels:

1.  Registered / Not Yet Applied.

2.  Applicant / Under Evaluation.

3.  Accepted / Accelerator Participant.

Graduation is a substate of the accepted participant level, not a separate access level.

Conditional admission requirements should be tracked and verified through the appropriate authorized roles.

Preserve historical information when a company changes status, program, or Coach.

**6.2. Internal CRM**

Implement a lightweight relationship management system for RADAR's own organizational relationships.

It may include:

- Prospective companies.

- Organizations and institutions.

- Potential partners.

- Supporters and relevant business contacts.

- Other relevant organizational relationships.

CRM records should support:

- Organization and contact information.

- Relationship category.

- Current relationship status.

- Assigned responsible person.

- Notes and follow-up records.

- Communication and meeting history.

- Relevant documents.

- Next follow-up date.

- Relationship history.

The CRM must be accessible to authorized Admins and Coaches.

Coaches and admins have the same access level to this CRM.

**Important:** This is an internal relationship management tool, not a commercial CRM, buyer-seller marketplace, lead-exchange platform, or transaction system.

**7. Module 5 — Website & Content Management**

Create an administrative environment for managing RADAR's public website and relevant platform content.

**7.1. Public Website Content**

Administrators with appropriate permissions should be able to manage:

- Home page.

- About RADAR.

- Programs.

- Services.

- Resources.

- News.

- Blog.

- Frequently Asked Questions.

- Contact information.

- Other public informational pages.

Support creating, editing, publishing, unpublishing, and archiving content.

**7.2. News and Blog Management**

Provide tools for:

- Creating and editing articles.

- Managing titles, descriptions, images, and content.

- Categories and tags.

- Publication status and scheduling.

- Featured content.

- Search and filtering.

- Content archiving.

**7.3. Educational and Resource Content**

Where relevant, provide administrative tools for managing shared educational resources and content used by courses, classes, and other learning activities.

Program-specific educational content should remain connected to the relevant program or activity.

**7.4. Global Visual Identity and Design Settings**

Provide centralized management of the RADAR visual identity.

Administrators with the appropriate permission should be able to configure:

- Official logo assets and variants.

- Primary and accent colors.

- Background and text colors.

- Typography and font weights.

- Global design tokens.

- Other supported visual identity settings.

These settings should apply consistently to:

- Public website.

- Company Workspace.

- Coach Workspace.

- Mentor Workspace.

- Strategic Council Workspace.

- Admin Workspace.

- Courses and relevant learning interfaces.

The system must preserve the official logo assets. Never recreate, stretch, distort, rotate, recolor, or otherwise alter official logo files.

**Coach appearance exception:** Coaches may have limited personal interface preferences in their own workspace, such as light/dark theme, density, font size, and sidebar state. These personal settings must not change the global brand identity or affect other users' interfaces.

**8. Module 6 — Finance & Payments**

Create an administrative environment for managing the platform's financial activities and online payments.

**8.1. Pricing Management**

Administrators with appropriate permissions should be able to configure prices for relevant paid activities, including:

- Courses.

- Classes.

- Sessions.

- Other paid platform activities.

Pricing should be associated with the relevant activity and its configuration.

**8.2. Transaction Management**

Provide an overview of transactions and payment records.

Support:

- Transaction records.

- Payment amount and currency.

- Related user, company, or activity.

- Payment date.

- Payment status.

- Successful and failed transactions.

- Transaction reference information.

- Search and filtering.

- Payment history.

**8.3. Payment Gateway Integration**

Implement a centralized online payment service that can be used by relevant platform modules.

Payment functionality should not be independently implemented in each workspace.

The system should support integration with an appropriate payment gateway through configurable API settings.

Do not assume a specific payment provider at this stage.

We might introduce additional financial workflows such as installment plans, discounts, refunds, or invoicing in the future within the next versions of the platform.

**9. Module 7 — Support & Communications**

This module provides administrative tools for handling user support and managing platform communications.

**9.1. Shared Ticketing System**

Implement a centralized ticketing infrastructure accessible from the relevant workspaces.

Users should be able to submit support requests through their respective workspaces.

Administrators with appropriate permissions should be able to:

- View submitted tickets.

- Assign tickets to responsible administrators.

- Respond to users.

- Change ticket status.

- Set priority.

- Categorize requests.

- Search and filter tickets.

- Review conversation history.

- Track ticket resolution.

Support statuses should be simple and configurable, for example:

- Open.

- In Progress.

- Waiting for User.

- Resolved.

- Closed.

The purpose of the support system is primarily to guide users, answer questions, and resolve platform-related issues.

It must not automatically grant administrators unrestricted permission to perform operations on behalf of users or modify their workspace data.

**9.2. Shared Notification Management**

Use a centralized notification infrastructure across the platform.

Support relevant delivery channels:

- In-app notifications.

- Email.

- SMS.

Administrators with appropriate permissions should be able to manage:

- Notification templates.

- Notification settings.

- Relevant triggers.

- Delivery status and history.

- Provider configuration.

Notifications may be triggered by events such as:

- New tasks or assignments.

- Meeting creation, changes, or cancellation.

- Report deadlines and overdue submissions.

- Evaluation requests.

- Admission status changes.

- Ticket replies and status changes.

- Payment status changes.

- Important program announcements.

Each workspace should receive notifications relevant to its users, activities, and permissions.

**9.3. Communication Settings**

Provide appropriate settings for platform-wide communication channels and integrations.

Avoid creating disconnected notification or messaging implementations for individual modules.

**10. Module 8 — Reports & System Administration**

This module contains administrative reporting, system-level configuration, and administrative utilities.

Some services used here are shared across the platform, while their administrative controls remain restricted to authorized Admins.

**10.1. Reports and Analytics**

Create a flexible reporting environment.

Administrators with appropriate permissions should be able to access relevant platform data and generate reports.

The reporting system should support:

- Selecting data sources.

- Selecting relevant fields and columns.

- Applying multiple filters.

- Combining filters.

- Sorting results.

- Searching records.

- Generating reports from selected data.

- Exporting reports in appropriate formats.

Reports may cover:

- Companies and their lifecycle.

- Program performance.

- Admission and evaluation results.

- Course participation and completion.

- Coach and Mentor activity.

- Company progress.

- Tasks and reports.

- Meetings and events.

- Financial activity.

- Support tickets.

- Other relevant platform data.

The reporting environment should not be limited to a fixed collection of predefined reports.

All report access and export operations must respect the administrator's permissions.

**10.2. Activity History and Audit Log**

Use a centralized Activity History / Audit Log infrastructure across the platform.

The system should record important actions and changes, including:

- User account changes.

- Role and permission changes.

- Company profile and status changes.

- Program configuration changes.

- Task and report changes.

- Roadmap and objective changes.

- Meeting and event changes.

- Evaluation submissions and relevant updates.

- Financial transactions and related administrative actions.

- Import and export operations.

- System and visual identity settings changes.

Relevant log records should include:

- User who performed the action.

- Action type.

- Related entity or record.

- Timestamp.

- Previous and new values when relevant.

- Other contextual information needed for traceability.

Authorized administrators should be able to search, filter, and inspect the audit history.

Audit records must be protected against unauthorized modification or deletion.

The same audit infrastructure should be available to other platform workspaces where appropriate, without granting every role unrestricted access to the full audit log.

**10.3. Import and Export**

Use a shared import/export infrastructure.

Administrators with appropriate permissions should be able to import and export relevant platform data.

Import functionality should support:

- Excel and CSV files.

- Field mapping.

- Data validation.

- Duplicate detection.

- Import preview.

- Error and warning reporting.

- Final import summary.

Export functionality should support relevant formats such as:

- Excel.

- CSV.

- PDF, where appropriate.

Import and export operations must respect access permissions and record relevant actions in the Activity History.

**10.4. Backup and Recovery**

Provide an Admin-specific backup and recovery environment.

Authorized administrators should be able to:

- View backup history.

- Review backup status.

- Access scheduled backup records.

- Initiate permitted backup operations.

- Restore data from an available backup.

- Review recovery operations and their results.

Backups must cover relevant database records and uploaded files while preserving relationships between entities.

Recovery operations must be permission-protected and handled carefully to avoid unintended data loss.

**10.5. Reusable Template Management**

Provide an Admin-specific environment for managing reusable templates.

Templates may include:

- Application forms.

- Evaluation forms.

- Report forms.

- Assessment structures.

- Course assessment templates.

- Other reusable activity templates.

Administrators should be able to create, edit, organize, and archive templates.

Relevant program and activity builders should be able to use these templates.

Template changes must not silently modify existing activities, submitted forms, or historical evaluation records. Use versioning or snapshots where appropriate.

**10.6. General System Settings and API Integrations**

Provide authorized administrators with access to relevant system-level configuration.

This may include:

- General platform settings.

- API credentials and integration configuration.

- External service connections.

- Payment gateway settings.

- Email and SMS provider settings.

- Other required integration settings.

Access to credentials and sensitive configuration must be restricted.

Do not expose secrets or API keys to unauthorized users or client-side interfaces.

**11. Shared Platform Services**

The following capabilities must be designed as shared platform infrastructure rather than implemented independently inside each workspace.

**11.1. File and Document Management**

Provide centralized file and document management capabilities.

Relevant workspaces should be able to upload, access, organize, and manage files according to their permissions.

Support relevant use cases such as:

- Company application documents.

- Company reports and attachments.

- Educational resources.

- Evaluation documents.

- Program files.

- Administrative documents.

Access to files must be controlled by the permissions and relationships of the relevant users and records.

**11.2. Unified Calendar**

Implement one shared calendar infrastructure for the platform.

The calendar must support events and meetings across relevant workspaces.

Administrators with appropriate permissions should be able to view relevant events and meetings across the platform.

Coaches should be able to view all relevant events and meetings within their assigned accelerator program and authorized scope.

Companies, Mentors, and Strategic Council members should see events relevant to their participation and permissions.

There is no separate confidential-meeting visibility model in this specification. Users with the appropriate administrative or program-level access should be able to view the relevant event and meeting details within their authorized scope.

Calendar records should support:

- Title.

- Event or meeting type.

- Date and time.

- Participants.

- Related company.

- Related program.

- Responsible person.

- Location or meeting link.

- Status.

- Description and relevant notes.

Changes to events, cancellations, and participant changes should propagate to the relevant notifications and Activity History.

Use backend permission enforcement for calendar visibility.

**11.3. Shared Infrastructure Boundaries**

The services described above are shared technical capabilities, not additional Admin modules.

Their underlying functionality should be reusable throughout the platform.

Administrative management interfaces for these services should appear in the relevant Admin modules described in this specification.

The following remain Admin-specific capabilities rather than general shared services:

- Reports and analytics.

- User and permission administration.

- Backup and recovery.

- Reusable template administration.

- Global visual identity and public content management.

- General system administration.

CRM is shared specifically between Admin and Coach, subject to their different access scopes.

**12. Data Integrity, Permissions, and Lifecycle Rules**

Apply the following platform-wide principles throughout the Admin Workspace:

**A. Single Source of Truth**

Company profiles, user accounts, programs, activities, and related records must remain connected to their underlying data entities.

Do not create duplicate records simply because different roles access the same information through different workspaces.

**B. Role-Based Access Control**

Every administrative operation must be authorized by backend permission checks.

The interface must reflect the current user's actual permissions.

**C. Preserve Historical Records**

Use archive and deactivate operations as the default approach to removing records from active use.

Hard deletion should only be available when explicitly permitted and appropriate.

Preserve historical evaluations, submissions, transactions, program relationships, and activity records whenever possible.

**D. Lifecycle Awareness**

Changes to a program, company, user, or activity must respect its current lifecycle status.

Do not allow actions that would invalidate existing records or historical relationships.

**E. Consistency Across Workspaces**

Changes made through the Admin Workspace must be reflected in the relevant workspaces and shared services.

For example, changes to a program schedule should update the relevant calendar entries and notifications.

**F. Traceability**

Important administrative and operational changes must be recorded in the shared Activity History infrastructure.

**G. Separation of Responsibilities**

Administrative configuration must not automatically transfer operational responsibilities from Coaches, Mentors, Companies, or Strategic Council members to Admins.

**13. UI and Design Requirements**

Use the established RADAR design system.

The Admin Workspace should have a professional, minimal, and consistent enterprise-dashboard interface.

Avoid unnecessary gradients, excessive animation, visual clutter, and overly complicated navigation.

Prioritize usability for administrators who manage multiple programs and large numbers of records.

**14. Technical and Implementation Guidelines**

Before implementing the Admin Workspace:

1.  Inspect the existing project structure and technology stack.

2.  Identify existing components, layouts, services, data models, authentication, and permission mechanisms.

3.  Reuse existing functionality where appropriate.

4.  Avoid creating duplicate components or services.

5.  Maintain consistency with the existing RADAR design system.

6.  Keep the architecture modular and maintainable.

Do not attempt to generate the entire platform or all workspaces as part of this task.

Prioritize:

- Correct data relationships.

- Reliable role and permission enforcement.

- Reusable shared services.

- Consistent UI patterns.

- Clear lifecycle handling.

- Maintainable code.

Use realistic sample data only where necessary for development and interface testing. Do not present sample data as actual platform records.

If a required backend service or integration does not exist yet, identify the dependency and implement the appropriate interface or integration boundary without pretending the functionality is fully operational.

Do not invent additional business processes, roles, or permissions beyond the requirements described here.

When a detail is not explicitly specified, prefer the simplest implementation consistent with the existing architecture and the requirements of RADAR.

**Final objective:** Deliver a coherent Admin Workspace that allows authorized administrators to manage RADAR's programs, activities, users, companies, content, finances, support operations, reports, and system settings through one integrated administrative environment, while preserving the distinct responsibilities and permissions of every other workspace.
