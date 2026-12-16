<!-- Source: Radar Acc Master Prompt V2 (general features added), split verbatim. Do not edit requirements here without recording the change in docs/decisions.md. -->

**COMPANY / TEAM WORKSPACE**

**11. Overview and Purpose**

The Company / Team Workspace is the private working environment for companies and teams participating in or applying to the RADAR Export Accelerator.

This workspace must support the company's entire journey, from initial registration and application submission to admission, participation in the acceleration program, and eventual graduation.

The Company Workspace is a single, continuous environment. A company must not need to create a new account or move to a separate panel after being accepted into the accelerator.

Instead, the system must dynamically activate, restrict, or archive features according to the company's current lifecycle status and access permissions.

The Company Workspace is not a CRM, marketplace, buyer-seller matching platform, or commercial transaction system. Its purpose is to support the company's application, learning, execution, communication, reporting, and progress throughout the accelerator.

The workspace must be designed around six primary modules.

**12. Company Lifecycle and Access Levels**

Each company or team can be in one of three primary lifecycle levels.

These levels determine which modules and features are available to the company.

**Level 1 — Registered / Not Yet Applied**

The user has created an account but has not submitted an admission application.

The primary objective at this stage is to help the company complete its profile and submit an application.

**Level 2 — Applicant / Under Evaluation**

The company has submitted its application and is currently going through the admission process.

The company must be able to follow its application, respond to requests, complete required assessments, and attend scheduled interviews or evaluations.

**Level 3 — Accepted / Accelerator Participant**

The company has been accepted into the accelerator and has access to the program's operational and educational features.

This level includes two sub-states:

- Active Participant: The company is currently participating in the acceleration program.

- Graduated: The company has completed the program and retains access to its historical records, results, and relevant documents.

Graduation must be treated as a sub-state of Level 3, not as a separate primary access level.

The system must distinguish between the company's lifecycle status and the access permissions of individual features.

**13. Main Company Workspace Modules**

The Company Workspace must contain the following six primary modules.

**13.1. Dashboard**

Route: /workspace/dashboard

The Dashboard is the main landing page after the company logs in.

Its content must change according to the company's lifecycle level.

**Level 1 — Registered**

Display:

- Welcome message.

- Company profile completion status.

- Application submission status.

- A clear next-step guide.

- Important announcements and notifications.

- Quick access to company profile and application.

- A prominent call to action to start or complete the admission application.

**Level 2 — Applicant**

Display:

- Current admission status.

- Admission process progress.

- Completed and pending evaluation stages.

- Upcoming interviews, assessments, or required actions.

- Requests for additional information or documents.

- Relevant deadlines.

- Important notifications.

- Quick access to the application and assessment sections.

The dashboard must not expose internal evaluation scores, confidential evaluator comments, or private judge discussions.

**Level 3 — Active Participant**

Display:

- Overall acceleration program status.

- Current program phase.

- Progress indicators.

- Upcoming tasks and deadlines.

- Recent feedback and reviewed submissions.

- Upcoming meetings and mentoring sessions.

- Recent reports and activities.

- Notifications and important announcements.

**Level 3 — Graduated**

Display:

- Graduation status.

- Program completion summary.

- Final performance overview, where available.

- Access to archived reports and documents.

- Historical activities and learning records.

- Relevant announcements and available post-program information.

The dashboard should prioritize the most important actions and information rather than displaying every available metric.

**13.2. Company Profile & Application**

Route: /workspace/company

This module manages the company's identity, team information, application, and admission-related records.

It must contain the following sections:

**A. Company Profile**

- Company name and basic identification information.

- Registration and legal information, where applicable.

- Industry and business sector.

- Products and services.

- Business model and operational activities.

- Domestic market information.

- Existing export activities and experience.

- Contact information and company representatives.

- Other company information required by the accelerator.

**B. Team Management**

- List of company/team members.

- Member names and relevant information.

- Member roles and responsibilities.

- Contact information.

- Access permissions within the company workspace.

- Ability to invite or add members, subject to the permissions defined by the platform.

The system must distinguish between the company's main account owner and other invited team members.

**C. Admission Application**

- Display the admission application form.

- Allow users to complete required information.

- Allow users to save an incomplete application as a draft.

- Allow users to upload required documents.

- Allow users to review the application before submission.

- Allow users to submit the final application.

- Display submission date and current application status.

- Display relevant application history and status changes.

- Allow additional information or documents to be submitted when requested by the accelerator.

The application form and its fields must be configurable through the administrative system. The Company Workspace must render the form based on the configuration provided by the backend.

**D. Admission Conditions**

This section becomes available when the company receives a conditional admission decision.

It must display:

- Each condition that the company must fulfill.

- Description and explanation of each condition.

- Required documents or evidence.

- Submission functionality.

- Current verification status.

- Feedback or requests for correction, when applicable.

The coaches must be able to review whether the conditions have been fulfilled through the relevant internal panel.

The company must be able to see the status of each condition but must not have access to internal review notes.

**E. Company Documents**

A centralized area for company-related documents.

It must support:

- Uploading and organizing files.

- Viewing previously uploaded documents.

- Downloading available files.

- Identifying documents related to the admission application.

- Identifying documents related to the acceleration program.

- Maintaining relevant document history.

Documents should be linked to their relevant application, task, report, or other platform record rather than being duplicated unnecessarily.

**Access Rules**

Level 1:

- Full access to basic company profile completion.

- Ability to manage team information within permitted limits.

- Ability to create, edit, and save an application draft.

- Ability to upload required preliminary documents.

- The application submission action becomes available when mandatory requirements are completed.

Level 2:

- Access to the submitted application and its status.

- Ability to provide additional information and documents when requested.

- Access to admission-related records.

- Access to admission conditions when applicable.

Level 3:

- Access to the company profile and its relevant information.

- Access to historical application records.

- Ability to update permitted company information.

- Access to company documents and program-related records.

Important: Changes to information that formed part of an already submitted application must be traceable. The system should preserve the submitted application snapshot and its history instead of silently overwriting the original submission.

**13.3. Program & Learning**

Route: /workspace/program

This module provides access to the acceleration program structure, learning materials, and educational progress.

It must contain:

**A. Acceleration Roadmap**

- Overview of the acceleration program.

- Program phases and stages.

- Objectives of each phase.

- Expected activities and deliverables.

- Current phase and progress.

- Completed and upcoming milestones.

**B. Learning Center**

- Courses and learning modules.

- Course descriptions and objectives.

- Lessons and educational materials.

- Video and text-based content.

- Downloadable resources.

- Learning progress tracking.

- Course completion status.

- Quizzes or assessments, if required.

**C. Learning Resources**

- Educational documents.

- Templates and practical tools.

- Reference materials.

- Relevant files provided by the accelerator.

The public Resources section of the website and the private Learning Center must remain separate. The Learning Center is an internal workspace feature and may contain restricted educational materials.

**Access Rules**

Level 1:

- The main learning content and acceleration roadmap are locked.

- The company may see a limited introductory preview explaining the purpose of the program.

- Display a CTA directing the user to the admission application.

Level 2:

- Display a limited preview of the program structure, general objectives, and educational topics.

- Do not provide access to the full internal learning materials.

- Display a CTA explaining that full access becomes available after acceptance.

Level 3 — Active Participant:

- Full access to the assigned program roadmap.

- Full access to assigned courses and learning materials.

- Ability to track learning progress.

- Ability to access relevant resources and complete educational activities.

Level 3 — Graduated:

- Read-only access to completed courses and historical learning records.

- Access to previously completed educational materials where permitted.

- No access to new active program assignments unless explicitly granted.

- They have access to mentoring service after 1 year and can attend to educational courses after that with a certain amount of discount.

**13.4. Tasks & Reporting**

Route: /workspace/tasks

This module manages the company's assigned activities, submissions, reports, and execution records.

It must contain:

**A. Tasks & Assignments**

- List of assigned tasks.

- Task descriptions and objectives.

- Instructions and expected deliverables.

- Assigned dates and deadlines.

- Task priority, where applicable.

- Task status.

- File and document submission.

- Submission history.

- Review status and feedback.

- Ability to revise and resubmit when requested.

**B. Reports**

- Periodic progress reports.

- Activity and execution reports.

- Reports related to program objectives.

- Reports on completed activities.

- Identification of challenges and obstacles.

- Supporting documents and attachments.

- Report submission history.

- Feedback from the Coaches or relevant reviewer.

**C. Submission History**

- List of submitted tasks and reports.

- Submission dates.

- Current review status.

- Previous submissions.

- Feedback and revision requests.

**Important Functional Rule**

Admission-related tasks and acceleration-related tasks must be distinguished in the data model and workflow.

For example:

- An admission-related request may ask the applicant to upload a missing document or complete an assessment.

- An acceleration-related task may ask an accepted company to prepare a market research report or complete a business development activity.

Both may appear within this module, but they must have different task types, permissions, workflows, and status rules.

The system must not treat admission assessments as ordinary acceleration assignments.

**Access Rules**

Level 1:

- The main task and reporting features are locked.

- Display a CTA directing the company to complete and submit its admission application.

Level 2:

- Access to admission-related requests and required actions.

- Ability to complete assigned admission tasks.

- Ability to submit requested documents or information.

- Ability to follow the status of required assessments and submissions.

- No access to internal acceleration assignments or participant reporting workflows.

Level 3 — Active Participant:

- Full access to assigned acceleration tasks.

- Ability to submit deliverables and reports.

- Ability to track deadlines and task status.

- Ability to review feedback and respond to revision requests.

Level 3 — Graduated:

- Read-only access to historical tasks, reports, submissions, and feedback.

- No new active tasks unless explicitly authorized.

**13.5. Communication & Mentorship**

Route: /workspace/communication

This module manages the company's interactions with the accelerator team, Coaches, mentors, and relevant platform representatives.

It must contain:

**A. Coach Information**

- Display the coaches profile.

- Display relevant professional information.

- Display available contact and communication methods.

- Provide access to relevant interactions and follow-up records.

Each company should have one dedicated coach responsible for its ongoing monitoring and coordination, according to the accelerator's operational model.

**B. Coach Communication**

- Communication with the coaches.

- Ability to ask questions and raise issues.

- Follow-up on assigned actions.

- Access to relevant conversation history.

**C. Mentor Directory**

- Display available mentors.

- Mentor profiles and areas of expertise.

- Relevant professional background.

- Areas in which each mentor can provide consultation.

**D. Mentorship Requests**

- Ability to identify a need for specialist consultation.

- Ability to request a mentor.

- Ability to select a mentor when permitted.

- Ability to ask the Coaches to recommend or arrange a suitable mentor.

- Display the status of mentorship requests.

**E. Meetings**

- Display scheduled meetings.

- Meeting date, time, and participants.

- Meeting purpose and relevant details.

- Meeting status.

- Access to meeting-related files or links, where available.

- Follow-up actions and agreed tasks.

**F. Meeting Records**

- Summary of relevant meeting outcomes.

- Agreed action items.

- Responsible participants.

- Follow-up status.

The Coaches may participate in mentoring sessions and document agreed actions to ensure follow-up.

**G. Messages and Announcements**

- Relevant official communications.

- Messages from the accelerator team.

- Important program announcements.

- Communication history.

**Partner Directory & Service Providers**

Add a dedicated **Partner Directory** section within the Communication & Mentorship module.

This directory provides accepted accelerator companies with access to organizations and service providers that can support their export development and business operations.

**Important distinction:**  
Partners and mentors are two different categories.

- Mentors provide professional knowledge, expertise, guidance, and specialized consulting.

- Partners provide services, facilities, professional support, or business-related resources that companies may need during their export development journey.

Do not merge partner profiles with mentor profiles or treat partners as mentors.

**A. Partner Directory**

Provide a searchable and filterable directory of approved partner organizations.

Potential partner categories include:

- Banking and financial services

- International payment and financial transfer services

- Logistics, freight forwarding, and transportation

- Customs brokerage and clearance

- Insurance services

- Legal and international trade consulting

- Inspection, testing, and certification services

- Market research and business intelligence

- International marketing and business development services

- Other export-related service providers

Categories must be configurable rather than hardcoded.

**B. Partner Profiles**

Each partner must have a dedicated profile containing relevant information, such as:

- Organization name and logo.

- Short description and introduction.

- Main service categories.

- Detailed description of available services.

- Geographic coverage and countries served.

- Contact information and relevant contact person.

- Website and other official communication channels.

- Special conditions, benefits, or services offered to RADAR participant companies, where applicable.

Only approved and published partners should be visible to companies.

**C. Discovery & Contact Requests**

Accepted companies must be able to:

- Browse the partner directory.

- Search partners by name or service.

- Filter partners by service category and geographic coverage.

- View detailed partner profiles.

- Submit a request to contact or receive an introduction to a selected partner.

- Describe their business need when submitting a request.

- Track the status of their contact request.

Where appropriate, the company may contact a partner directly using the published contact information, or request an introduction through the accelerator's coordination team.

The system should support recording and tracking these requests without unnecessarily complicating the process.

**D. Access & Visibility**

- The Partner Directory must only be accessible to companies that have been accepted into the accelerator program, subject to their workspace permissions.

- Companies must not be able to create, edit, approve, or publish partner profiles.

- Partner information must be centrally managed by authorized administrative users.

- Partner visibility may be configured for specific acceleration programs when necessary.

- Partner records and contact requests must be associated with the relevant acceleration program and company.

**E. Scope & Limitations**

This feature is a curated directory of approved service providers, not a marketplace.

Do not implement:

- Buying and selling functionality.

- Online payment or transaction processing.

- Automated commercial deal-making.

- Public partner registration or self-publishing.

- A complex bidding or quotation marketplace.

The primary objective is to help accepted companies discover relevant service providers and establish business connections through the accelerator's partner network.

Keep the interface consistent with the existing Mentor Directory while maintaining a clear distinction between mentors and service providers.

**Access Rules**

Level 1:

- Main communication and mentorship features are locked.

- The company may receive essential account-related or admission-related system notifications.

- Display a CTA directing the user to the admission process.

Level 2:

- Access to essential admission-related communications.

- Ability to receive interview and assessment notifications.

- Ability to view relevant scheduled admission meetings.

- Ability to respond to official requests where applicable.

- No access to the accelerator's full mentoring and partners services.

Level 3 — Active Participant:

- Access to the coaches.

- Access to both mentor and partner directory.

- Ability to request specialist mentoring.

- Access to relevant meeting information.

- Ability to communicate with relevant accelerator representatives.

- Ability to follow up on agreed actions.

Level 3 — Graduated:

- Read-only access to relevant historical communications and meeting records.

- Access to archived mentorship records where permitted.

- No automatic access to ongoing mentoring services unless explicitly provided by the accelerator.

- Access to partner directory.

**13.6. Performance & History**

Route: /workspace/performance

This module provides an overview of the company's performance, progress, evaluation results, and historical records.

It must contain:

**A. Performance Overview**

- Relevant performance indicators.

- Progress against program objectives.

- Completion status of major activities.

- Progress across program phases.

- Relevant performance summaries.

**B. Evaluation Results**

- Results of evaluations that are permitted to be shared with the company.

- Relevant feedback.

- Final evaluation summaries.

- Published performance outcomes.

The system must distinguish between information that can be shared with the company and confidential internal evaluation records.

Internal evaluator scores, confidential judge notes, private deliberations, and internal staff comments must never be exposed through the Company Workspace unless explicitly designated as shareable.

**C. Program History**

- Completed program phases.

- Historical tasks and submissions.

- Previous reports.

- Learning and course completion history.

- Mentoring and meeting history.

- Relevant feedback and outcomes.

**D. Archive**

- Historical reports.

- Submitted documents.

- Completed tasks.

- Previous program records.

- Final program documents.

- Graduation-related records.

**Access Rules**

Level 1:

- Main performance and history features are locked.

- Display a CTA directing the user to submit an admission application.

Level 2:

- Access to the applicant's own application timeline.

- Ability to view relevant admission status updates.

- Ability to view completed and pending admission-related activities.

- Access only to evaluation outcomes explicitly designated as visible to applicants.

- No access to internal scoring, evaluator notes, or judge deliberations.

Level 3 — Active Participant:

- Access to relevant performance indicators.

- Ability to review progress and published feedback.

- Access to program history and relevant records.

Level 3 — Graduated:

- Read-only access to final performance summaries.

- Access to historical reports, documents, completed tasks, learning records, and relevant evaluation results.

- Continued access to permitted program records after graduation.

**14. Cross-Module Features**

The following features must be available as shared platform functionality rather than being implemented as separate primary modules.

**A. Notifications**

Notifications should be accessible through a consistent notification interface, such as a header notification icon and a dedicated notification list.

They may include:

- Application status changes.

- Requests for additional documents.

- Upcoming interviews and assessments.

- Task assignments and deadlines.

- Submission feedback.

- Upcoming meetings.

- Mentor-related updates.

- Program announcements.

Notifications must be relevant to the company's lifecycle status and permissions.

**B. Account Settings**

- Account information.

- Password and security settings.

- Language and other supported preferences.

- Notification preferences, where available.

**C. Help & Support**

- Access to help documentation.

- Ability to submit a support request.

- Ability to follow the status of submitted support requests.

- Access to relevant support responses.

**D. Global Navigation**

The Company Workspace must provide consistent navigation across its six primary modules.

Notifications, account settings, and support should be accessible through shared interface elements rather than unnecessarily increasing the number of main navigation items.

**15. Access Control and Module Gating**

This section defines an essential behavior of the Company Workspace.

The six primary modules should remain visible in the workspace navigation across all three lifecycle levels.

However, their content and available actions must depend on the company's current access level.

A company that does not yet have permission to use a module must not encounter an empty page, a broken interface, or a generic access-denied error.

Instead, the system must display a meaningful access-gated page.

**A. Access States**

Each module or feature may have one of the following access states:

1.  Active: The user can access the feature and perform permitted actions.

2.  Limited: The user can access selected content or actions only.

3.  Preview: The user can view introductory information but cannot use the main functionality.

4.  Locked: The main content is unavailable, and an access explanation with a CTA is displayed.

5.  Archived / Read-only: Historical information can be viewed, but new actions cannot be performed.

These states must be determined by the company's lifecycle status, relevant permissions, and the feature's own operational status.

**B. Access-Gated Page Design**

When a company opens a module or feature that is not yet available to it, display a dedicated access-gated interface.

This interface must include:

- Module or feature name.

- A short explanation of what the module provides.

- A clear explanation of why access is currently unavailable.

- The required access level or condition.

- A short description of the steps required to unlock access.

- A clear CTA button that navigates the user to the relevant next step.

For example, when a Level 1 company opens the Learning Center:

Title: Learning Center

Message: Full access to the accelerator's educational courses and learning materials becomes available after acceptance into the RADAR program.

Required level: Accepted Accelerator Participant.

CTA: Complete Your Admission Application.

The CTA must navigate directly to the relevant application page or the next incomplete step, not merely return the user to the dashboard.

**C. Context-Aware CTAs**

CTA behavior must be based on the company's actual status.

Examples:

- A Level 1 company should be directed to complete its company profile or submit its application.

- A Level 2 company should be directed to complete pending admission requirements or respond to an outstanding request.

- A company with conditional admission should be directed to its Admission Conditions section.

- A Level 3 active participant should be directed to the relevant program activity when a feature requires additional action.

- A graduated company should be informed when a feature is available only during active participation.

Do not display generic or misleading CTAs.

**D. Access Control Must Be Enforced by the Backend**

Hiding a button or displaying a locked page is not sufficient security.

The backend must validate the company's permissions before providing restricted data or accepting restricted actions.

Unauthorized access through direct URLs, API requests, or modified frontend state must not expose restricted information or allow unauthorized operations.

The frontend should render its interface based on permission information received from the backend.

**E. No Unnecessary Duplication**

The same company profile, document, task, report, or meeting record should have one authoritative record in the system.

Modules may display relevant information from shared records, but they must not create unnecessary duplicate data.

**16. Company Lifecycle Transitions**

The system must support transitions between the three primary lifecycle levels without creating a new company account or a separate workspace.

**Level 1 to Level 2**

Triggered when the company successfully submits its admission application.

Expected behavior:

- Update the company's lifecycle status.

- Preserve the submitted application and its submission snapshot.

- Activate applicant-related assessment and communication features.

- Update the dashboard.

- Update module access according to Level 2 permissions.

- Notify the company that its application has been submitted.

**Level 2 to Level 3**

Triggered when the company receives the final acceptance decision and is authorized to enter the accelerator.

Expected behavior:

- Update the company's lifecycle status.

- Activate the acceleration program features.

- Grant access to assigned learning materials and program activities.

- Activate relevant tasks, reporting, communication, and mentoring features.

- Preserve all application and admission history.

- Update the dashboard and navigation content.

- Notify the company of its acceptance and relevant next steps.

For conditional acceptance, the company must first fulfill the specified admission conditions. The coaches verify whether those conditions have been met. Once verified, the company can proceed to the accepted participant state according to the platform's admission workflow.

The system must not require a second strategic council review for this condition-verification step.

**Level 3 Active Participant to Level 3 Graduated**

Triggered when the company has completed the accelerator program and its graduation status is confirmed by the authorized platform role.

Expected behavior:

- Update the company's sub-status to Graduated.

- Preserve all historical records.

- Convert relevant operational features to read-only or archived mode.

- Disable new active assignments and program activities unless explicitly authorized.

- Preserve access to permitted reports, documents, learning history, and performance records.

- Update the dashboard to display graduation information.

All lifecycle transitions must be recorded in the system history, including the date, previous status, new status, and authorized action.

**17. Company Workspace Data and Permission Principles**

The following principles must be respected throughout implementation:

1.  A company or team must have one continuous workspace throughout its lifecycle.

2.  Admission status and program participation status must be represented clearly and consistently.

3.  A company's lifecycle status must not be the only permission check; individual features may have additional conditions.

4.  Team members must have permissions appropriate to their assigned roles within the company.

5.  The company's main account owner must have appropriate management permissions.

6.  Internal accelerator roles must not automatically receive company-level permissions.

7.  Companies must only access their own data and records.

8.  Confidential internal evaluation information must remain inaccessible to company users.

9.  Historical application and program records must remain available according to retention and access policies.

10. Graduated companies must retain appropriate read-only access to their records.

11. Every important submission, status change, and permission-sensitive action should be traceable.

12. The system must support future changes to access rules without requiring a redesign of the entire Company Workspace.

**18. UI and Interaction Requirements**

The Company Workspace must follow the global RADAR design system and visual identity defined in the preceding sections of this specification.

The following requirements apply:

- Full RTL layout for Persian interfaces.

- Consistent typography and component styling.

- Responsive desktop, tablet, and mobile layouts.

- Consistent navigation across all lifecycle levels.

- Clear visual distinction between active, limited, preview, locked, and archived features.

- Consistent status indicators and progress components.

- Clear loading, empty, success, and error states.

- Appropriate confirmation dialogs for important actions such as final application submission.

- Clear feedback after uploading files or submitting forms.

- Avoid unnecessary animations, decorative elements, and visual complexity.

All Company Workspace components must consume the centralized RADAR brand configuration described earlier in this specification.

Do not hardcode brand colors, typography, logo assets, or other centrally configurable visual properties inside individual pages or components.

Changes made through the Super Admin Panel's Brand & Appearance Settings must be reflected consistently throughout the Company Workspace, as well as the other platform environments.

**19. Implementation and Development Requirements**

Implement the Company Workspace as a coherent extension of the existing RADAR project and its established architecture.

Before implementation:

- Inspect the existing project structure and reusable components.

- Review the existing public website implementation and shared design system.

- Reuse existing authentication, routing, layout, and UI components wherever appropriate.

- Avoid creating duplicate components or separate design systems.

**A. Architecture**

- Use a shared Company Workspace layout.

- Use reusable components across the six modules.

- Keep business logic separate from presentation components.

- Use centralized permission and lifecycle-state logic.

- Avoid duplicating access rules inside individual pages.

- Make the module navigation configuration-driven where practical.

**B. Permission Architecture**

Implement a centralized access-control mechanism that can determine:

- The company's lifecycle level.

- Whether it is an active participant or graduated.

- Which modules are active, limited, preview-only, locked, or archived.

- Which actions are permitted for the current company and its members.

Do not implement permission checks as scattered hardcoded conditions throughout the frontend.

**C. Data Architecture**

Use shared data entities for:

- Company profiles.

- Company members.

- Admission applications.

- Admission conditions.

- Documents.

- Assessments and applicant-facing status records.

- Program phases.

- Courses and learning progress.

- Tasks and submissions.

- Reports.

- Meetings and mentorship records.

- Performance indicators.

- Notifications.

- Lifecycle and status history.

Keep admission-related records distinct from acceleration-program records while allowing them to appear together in the appropriate Company Workspace modules.

**D. Implementation Scope**

The Company Workspace must be designed as part of the complete RADAR platform, not as an isolated standalone application.

It must be compatible with the existing and future:

- Public Website.

- Coach Workspace.

- Mentor Workspace.

- Evaluator Workspace.

- Judge Workspace.

- Super Admin Panel.

Data and actions performed in one environment must become available to the relevant authorized environments through the shared backend.

For example:

- A company application submitted through the Company Workspace must become available to the authorized coach and admission workflow.

- A task assigned by a coach must appear in the company's Tasks module.

- A report submitted by a company must become available to the authorized reviewer.

- A meeting arranged through the relevant internal panel must appear in the company's Meetings section.

Do not implement the other workspaces as part of this Company Workspace task unless explicitly requested.

**E. Quality Assurance**

Verify at minimum:

- A newly registered company can complete its profile and prepare an application.

- A company cannot access restricted learning materials before acceptance.

- A submitted application correctly activates Level 2 access.

- Admission-related tasks remain distinct from acceleration assignments.

- Conditional admission requirements can be submitted and verified.

- Acceptance activates the correct Level 3 features.

- Active participants can use the assigned program features.

- Graduated companies retain access to historical records without inappropriate access to active workflows.

- A company cannot access another company's private data.

- Direct URL access and backend requests respect permissions.

- Global brand changes apply to the Company Workspace without editing individual components.

**20. Development Instructions to Claude Code**

Treat this section as the Company / Team Workspace specification and as a continuation of the existing RADAR project specification.

Do not rewrite, replace, or unnecessarily modify the already specified Public Website.

Do not invent additional business processes, admission stages, evaluation criteria, or accelerator services beyond the agreed project requirements.

Do not create more primary modules than the six defined in this section unless a genuine technical necessity is identified and explained before implementation.

Keep the six modules clearly separated in responsibility, but integrate their underlying data and workflows where appropriate.

The three lifecycle levels and the access-gating behavior are essential requirements, not optional interface enhancements.

Do not simply hide inaccessible modules. Keep them visible and provide context-aware access-gated pages with useful explanations and navigation to the next required action.

Do not expose internal evaluation scores, confidential evaluator comments, or private judge discussions to company users.

Do not create separate accounts or separate workspaces when a company moves from applicant to accepted participant or graduate.

Preserve the existing RADAR design system, centralized brand configuration, RTL requirements, and shared architecture.

Implement the Company Workspace in a modular and incremental manner. Do not automatically build unrelated platform workspaces as part of this task.

If an implementation decision requires information that has not been defined in the specification, identify the ambiguity and ask for clarification rather than inventing business logic.
