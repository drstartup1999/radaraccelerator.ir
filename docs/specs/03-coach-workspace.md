<!-- Source: Radar Acc Master Prompt V2 (general features added), split verbatim. Do not edit requirements here without recording the change in docs/decisions.md. -->

**RADAR – Coach Workspace Implementation Specification**

**1. Objective**

Design and implement the Coach Workspace for the RADAR Export Accelerator platform.

This workspace is intended for internal accelerator coaches who are responsible for monitoring companies, managing their progress, supporting their execution, coordinating specialist mentorship, and participating in designated admission evaluation stages.

The Coach Workspace must provide a unified environment for managing the coach's responsibilities without creating unnecessary modules or excessive navigation complexity.

Coaches act as a single team and use one workspace and not as individual parts of a team with multiple personal workspaces. Every coach has their personal profile and username, but all of coach users work in a single workspace

**Important:** Implement only the Coach Workspace in this stage. Do not start building or modifying other workspaces.

Before implementation:

- Inspect the existing project structure and current implementation.

- Reuse the established global design system, shared components, authentication structure, and centralized brand configuration.

- Do not create a separate design system for this workspace.

- Preserve existing functionality and avoid unnecessary duplication or restructuring.

**2. Global Structure**

The Coach Workspace must contain five main modules:

1.  Dashboard

2.  Companies & Profiles

3.  Admission & Evaluation

4.  Monitoring & Progress

5.  Meetings & Coordination

These five modules should form the primary navigation of the workspace.

Notifications, account settings, support, and other shared utilities must not become additional main navigation modules.

Use a consistent sidebar/navigation structure across the workspace, with appropriate responsive behavior.

**3. Module Specifications**

**3.1. Dashboard**

The Dashboard is the coaches central operational overview.

It should provide a concise overview of the coaches assigned responsibilities and items requiring attention.

Include:

**A. Overview Statistics**

- Total companies.

- Companies currently in the admission process.

- Active accelerator companies.

- Graduated companies.

- Tasks and reports awaiting review.

- Overdue follow-ups.

**B. Pending Actions**  
A consolidated section showing items requiring the coach's attention, such as:

- Reports awaiting review.

- Company tasks requiring feedback.

- Admission evaluation assignments.

- Upcoming meetings.

- Overdue company action items.

- Companies with reported problems or delays.

Each item should provide a direct link to its relevant page or record.

**C. Upcoming Meetings**  
Display upcoming company meetings, mentorship sessions, and other scheduled activities.

**D. Quick Notes – Personal Notes**

Add a small, lightweight personal notes widget directly on the main Dashboard.

Purpose:  
Allow coaches to quickly write down tasks, reminders, ideas, and follow-up items they have in mind.

Required functionality:

- Create a new note quickly.

- Edit existing notes.

- Delete notes.

- Display recent notes.

- Allow short text entries without requiring a complex form.

- Preserve notes between sessions.

- Associate notes with the authenticated coach's account.

These are personal working notes, not official company tasks or assignments.

Do not confuse this feature with the formal task-management functionality in the other modules. Keep it visually compact and easily accessible, without dominating the Dashboard.

**E. Quick Actions**  
Provide shortcuts to frequently used operations, such as:

- Open companies.

- Create a company task.

- Review a pending report.

- Schedule a meeting.

- Open an admission evaluation.

The Dashboard should prioritize actionable information over decorative statistics.

**3.2. Companies & Profiles**

This module provides the coach with access to companies.

**A. Company List**

Display all companies.

Provide:

- Search by company name.

- Filters by company status.

- Filters by program phase.

- Relevant sorting options.

- Clear status indicators.

Company lifecycle categories should distinguish between:

- Applicants / Under Evaluation.

- Accepted / Active Participants.

- Graduated Companies.

**B. Company Overview**

Each company must have a dedicated overview page consolidating its important information.  
define a tagging system that allows coaches to assign companies to each other and change the assignation whenever they want.

Include:

- Company profile and general information.

- Team members and relevant contact information.

- Current lifecycle status.

- Admission application and relevant documents.

- Current program phase.

- Progress overview.

- Assigned tasks and their statuses.

- Submitted reports and feedback.

- Meetings and mentorship history.

- Outstanding issues and follow-ups.

- Coaches internal notes.

- Company activity history.

The purpose is to let the coach understand the overall situation of a company without navigating through multiple unrelated pages.

**C. Company Management**

The coach must be able to:

- Review company information.

- Access relevant company documents.

- Add internal notes.

- Create tasks for the company.

- Track the company's activity and history.

- Access relevant reports and evaluation results.

Each coach must access all companies. Coaches must be able to assign company/teams to each other by tags

**3.3. Admission & Evaluation**

This module supports the coach's responsibilities during the admission process.

It must not turn the coach into the final admission decision-maker or expose responsibilities belonging to other evaluation roles.

**A. Admission Overview**

Display applicants and their current admission status.

Show:

- Current evaluation stage.

- Completed evaluation stages.

- Pending evaluations.

- Missing documents or information.

- Tasks assigned to the coach.

- Relevant deadlines.

**B. Coach Evaluation Tasks**

The coach must be able to perform the evaluation responsibilities assigned to them, including:

1.  CV review and scoring.

    - Review submitted CVs.

    - Evaluate predefined criteria.

    - Record scores and comments.

2.  Initial interview.

    - Access relevant applicant information.

    - Record interview notes.

    - Evaluate predefined criteria.

    - Submit scores and feedback.

3.  Follow-up.

    - Identify missing documents or information.

    - Request additional information where authorized.

    - Track completion of assigned admission requirements.

**C. Other Evaluation Results**

The coach must have access to relevant results from other evaluation roles, including:

- Language evaluation results.

- Business knowledge evaluation results.

- Psychological assessment status and relevant findings.

- Final admission status and decision.

Access must follow role-based permissions and confidentiality rules.

The coach must not be able to edit another evaluator's submitted results or impersonate their role.

Psychological assessment information is contextual and must not automatically be treated as a direct admission scoring factor.

**D. Conditional Admission**

When a company receives conditional acceptance, the coach must be able to:

- View the conditions imposed on the company.

- Monitor their fulfillment.

- Request or review supporting documents.

- Verify whether the conditions have been fulfilled.

- Record the verification outcome.

Once the conditions are fulfilled and verified by the coach, the company can proceed according to the established lifecycle transition rules.

A second strategic council review must not be introduced into this workflow.

**Important:** The coach participates in designated evaluation stages but does not make the final admission decision. Final admission decisions remain the responsibility of the authorized judges or decision-making body. In conditional acceptance, if the company/team fulfills the requirements, Coaches can decide about final acceptance of team/company.

Do not invent additional admission stages or modify the established admission workflow.

**3.4. Monitoring & Progress**

This module is responsible for monitoring the execution and development of accepted companies.

**A. Company Roadmap**

The coach must be able to:

- View each company's acceleration roadmap.

- Review program phases and milestones.

- View objectives and expected outcomes.

- Monitor progress against the roadmap.

**B. Roadmap & Goal Management**

The coach must have permission to directly modify a company's roadmap and objectives.

Allow the coach to:

- Add or remove objectives.

- Modify existing objectives.

- Change milestones and deadlines.

- Adjust the company's execution path.

- Update relevant phases when appropriate.

- Record reasons for significant changes.

Changes must be traceable.

Maintain a history of important roadmap and objective modifications, including the responsible user and timestamp.

**C. Task Management**

The coach must be able to create tasks for companies.

Required functionality:

- Create a new task.

- Define task title and description.

- Assign a task to a company or relevant team member.

- Set deadlines.

- Define priority.

- Attach relevant files or resources when appropriate.

- Track task status.

- Review submitted work.

- Provide feedback.

- Request revisions.

- Mark tasks as completed when appropriate.

The system must distinguish between:

- Predefined program tasks.

- Tasks independently created by the coach.

Do not restrict the coach to assigning only predefined tasks.

**D. Reports & Feedback**

The coach must be able to:

- View submitted company reports.

- Review report content and attachments.

- Provide feedback.

- Request revisions.

- Track resubmissions.

- Record the final review outcome.

**E. Performance Monitoring**

Display relevant company performance indicators, such as:

- Progress against objectives.

- Completion rate of assigned tasks.

- Milestone achievement.

- Delayed activities.

- Outstanding issues.

- Relevant company KPIs.

Avoid creating arbitrary performance metrics. Use configurable indicators and existing program data wherever possible.

**F. Issues & Corrective Actions**

Allow coaches to identify and document:

- Execution problems.

- Delays.

- Operational barriers.

- Risks affecting company progress.

The coach should be able to define corrective actions, assign responsibilities, set deadlines, and follow up on their implementation.

**3.5. Meetings & Coordination**

This module manages meetings, mentorship coordination, and related follow-ups.

**A. Calendar & Meetings**

Include:

- Calendar view.

- Upcoming and past meetings.

- Company meetings.

- Mentorship sessions.

- Meeting scheduling.

- Meeting details and participants.

- Meeting status.

**B. Mentorship Coordination**

The coach must be able to:

- Browse available mentors.

- View mentor profiles and areas of expertise.

- Recommend suitable mentors to companies.

- Coordinate mentorship requests.

- Help companies arrange sessions with mentors.

- Attend mentorship meetings when necessary.

A company may also identify and request a mentor directly.

The coach's responsibility is to facilitate and coordinate the process, not to replace the mentor's specialist role.

**C. Meeting Records**

For each meeting, provide:

- Meeting title and purpose.

- Participants.

- Date and time.

- Related company.

- Meeting notes and minutes.

- Decisions and outcomes.

- Action items.

- Responsible persons.

- Follow-up deadlines.

**D. Communication**

Provide the necessary communication functionality for coordination with assigned companies and relevant mentors.

Keep messages and communication tools integrated into this module or its relevant company/meeting context.

Do not create a separate main navigation module for messaging.

**4. Shared Features**

The following features must exist but should not become independent main modules:

- Notifications: accessible through a notification icon in the main navigation/header.

- Account settings: accessible through the coach's profile menu.

- Help and support: accessible through the profile menu or shared interface.

- Personal notes: displayed as a compact widget on the Dashboard.

- Personal task reminders: may be displayed in the Dashboard where relevant.

**4.1. Personal Appearance Settings**

Allow each coach to personalize the appearance of their own Coach Workspace through a dedicated **Appearance Settings** section within their existing Account Settings.

The settings should include:

- **Theme:** Light mode, Dark mode, and System Default.

- **Interface Density:** Comfortable and Compact layouts.

- **Font Size:** Normal and Larger text options.

- **Sidebar Preferences:** Expanded or collapsed by default.

Requirements:

- All preferences must be saved individually for each coach's user account and persist across sessions.

- Changes must apply only to the authenticated coach's own interface within the Coach Workspace.

- Coaches must not be able to modify the organization's global brand identity, logo, official typography, or centrally managed brand colors.

- All available appearance options must remain visually consistent with RADAR's design system and centralized brand configuration.

- These settings must not affect other coaches, companies, or other workspaces.

- Provide a simple preview or immediate application of appearance changes where technically feasible.

- Include a Reset to Default option.

Integrate these preferences into the existing Account Settings interface. Do not create a separate main navigation module or an unnecessarily complex settings page.

**5. Roles, Permissions & Data Access**

Implement role-based access control on the backend, not merely by hiding frontend elements.

Key rules:

- Coaches can access all companies.

- Each company doesn't have one dedicated coach, but can be assigned by coaches through tagging system.

- Coaches can create tasks for each company.

- Coaches can modify company roadmaps and objectives.

- Coaches can review relevant company reports and provide feedback.

- Coaches can perform only the admission evaluation tasks assigned to them.

- Coaches can view relevant results from other evaluators according to their permissions.

- Coaches cannot modify another evaluator's submitted assessment.

- Coaches cannot make or modify final admission decisions unless explicitly authorized by a separate role. Conditional acceptance is a different matter and coaches can perform final acceptance of a conditional accepted company/team due to their fulfillment of judge's requirements.

- Personal Dashboard notes must belong to the authenticated coach and must not be visible to companies, mentors, or other coaches by default.

All important changes must be recorded in an activity/audit history, including:

- Task creation and modification.

- Roadmap and objective changes.

- Evaluation submissions.

- Report feedback.

- Conditional admission verification.

- Meeting records and action items.

**6. Interface & Design Requirements**

Follow the existing RADAR design system and centralized brand configuration.

**7. Data & Integration Requirements**

The Coach Workspace must integrate with the existing RADAR platform architecture.

Reuse shared entities and relationships wherever possible.

Important relationships include:

- Coach ↔ Companies.

- Company ↔ Team Members.

- Company ↔ Admission Application.

- Company ↔ Program Roadmap.

- Company ↔ Tasks.

- Company ↔ Reports.

- Company ↔ Evaluations.

- Company ↔ Meetings.

- Company ↔ Mentors.

- Coach ↔ Personal Notes.

Preserve company records and activity history across lifecycle transitions.

A company's transition from applicant to accepted participant must not create a separate company record or a new workspace.

Do not introduce a CRM system, marketplace, buyer-seller matching functionality, or unrelated commercial transaction features.

**8. Implementation Approach**

Implement the Coach Workspace incrementally and consistently with the existing project.

Before writing code:

1.  Inspect the existing application and identify reusable layouts, components, entities, and design tokens.

2.  Identify existing backend models and permission structures.

3.  Identify dependencies between Coach Workspace and other existing modules.

4.  Avoid duplicating existing functionality.

Implementation principles:

- Build the five modules as one coherent workspace.

- Keep the main navigation limited to these five modules.

- Use shared components and centralized permission logic.

- Avoid hardcoded lifecycle and role conditions across individual pages.

- Preserve existing project architecture unless a change is technically necessary.

- Do not fabricate business rules or evaluation workflows.

- Where a requirement is ambiguous, ask before making consequential assumptions.

**Build one page or functional section at a time. Do not automatically generate the entire Coach Workspace in one step.**

Start by implementing the Coach Workspace structure and Dashboard, including the personal notes widget. Then proceed through the remaining modules in a logical order, maintaining consistency with the approved specification.

<span dir="rtl">  
</span>
