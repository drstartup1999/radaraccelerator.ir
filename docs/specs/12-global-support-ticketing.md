<!-- Source: Radar Acc Master Prompt V2 (general features added), split verbatim. Do not edit requirements here without recording the change in docs/decisions.md. -->

**Central Support & Ticketing System — RADAR**

**1. Objective**

Implement a centralized support and ticketing system for the RADAR platform.

The system must provide a structured communication channel between platform users and authorized administrators or support staff, primarily for technical issues, financial matters, account problems, and difficulties related to using the platform.

This system is not intended for operational communication between companies, coaches, mentors, evaluators, or other platform users.

The support infrastructure must be centralized, while its availability and interface must depend on each workspace's requirements and permissions.

**2. Current Implementation Scope**

Implement the support and ticketing functionality in the following workspaces:

- **Company Workspace:** Full ticketing functionality.

- **Admin Workspace:** Full ticket management and response functionality.

Do not implement ticketing interfaces in the Public Website, Coach Workspace, Mentor & Evaluator Workspace, or Judge / Strategic Council Workspace in the current version.

However, design the architecture so that ticketing can be enabled for additional workspaces in future versions without requiring a complete redesign.

**3. Company Workspace — Ticketing**

Provide a dedicated support section where company members can create and manage support tickets.

Requirements:

- Create new support tickets.

- Select an appropriate ticket category, such as technical issues, financial matters, account access, or general platform-related problems.

- Enter a subject and detailed description.

- Attach relevant files, images, and documents.

- View ticket status and assigned support personnel where appropriate.

- Reply to support staff within an existing ticket.

- View the complete conversation history.

- Close a ticket when the issue has been resolved.

- Submit feedback or satisfaction ratings after resolution.

- View the history of previous tickets.

**Company-Level Ticket Visibility:**

A company is considered one team, not a collection of isolated individual accounts.

All authorized members of the same company must be able to view and participate in the company's support tickets, regardless of which member originally created them.

Ticket visibility must therefore be managed at the company level rather than being restricted to the ticket creator.

Members of one company must never be able to access tickets belonging to another company.

**4. Admin Workspace — Support Management**

The Admin Workspace must provide the central management interface for all support tickets.

Requirements:

- View all support tickets submitted by companies.

- View ticket details and complete conversation histories.

- Reply to tickets.

- Assign tickets to authorized administrators or support staff.

- Reassign tickets when necessary.

- Categorize and filter tickets by:

  - Status

  - Priority

  - Category

  - Company

  - Assigned administrator

  - Creation date

  - Last activity

- Change ticket status and priority.

- Manage ticket categories and support classifications.

- Manage support staff and their access permissions.

- View ticket history and administrative actions.

- Provide predefined response templates for frequently encountered issues.

- Generate support performance reports.

Only administrators and support personnel with the appropriate permissions may access, manage, or respond to tickets.

**5. Central Ticket Management Structure**

Every ticket must be an independent support case with a unique identifier.

Each ticket must support the following information:

- Unique ticket ID

- Subject

- Description

- Category

- Priority: Normal, Important, Urgent

- Status: Open, In Progress, Waiting for User, Answered, Closed

- Creating company

- Creating member

- Assigned support administrator

- Creation timestamp

- Last activity timestamp

- First response timestamp

- Resolution timestamp, when applicable

- Attachments

- Complete conversation history

The system must support multiple messages within each ticket.

Messages must clearly identify their sender and creation time.

Ticket status changes, assignments, replies, and other relevant actions must be preserved in the ticket's history.

**6. General and Dedicated Support**

The system must support both general and dedicated support.

- **General Support:** Tickets are initially available to the authorized support team and can be assigned to an appropriate administrator.

- **Dedicated Support:** Tickets can be assigned to a specific administrator or support representative who becomes responsible for handling them.

Both support models must use the same centralized ticket infrastructure.

Support assignment must not create separate ticket databases or independent support systems.

**7. Support Availability and Working Hours**

The support system must support configurable working hours.

Requirements:

- Administrators must be able to define support availability and working schedules.

- Display the current support availability status to company members.

- Allow users to create tickets outside working hours.

- Tickets submitted outside working hours must remain in the system and be handled during the next support period.

- Record timestamps for ticket creation, first response, and resolution.

Support working hours must not prevent users from submitting tickets.

**8. Online Chat — Future Capability**

Real-time online chat is not part of the current implementation.

However, the architecture should allow real-time support chat to be introduced in a future version.

Do not implement chat interfaces, real-time messaging, or public chat widgets in the current version.

The future chat capability must remain separate from ordinary ticket conversations while allowing potential integration with the centralized support infrastructure.

**9. Future Workspace Expansion**

Ticketing is currently required only in the Company Workspace and Admin Workspace.

However, the architecture must allow future activation of ticketing for:

- Coach Workspace, particularly if coaches become geographically distributed.

- Mentor & Evaluator Workspace.

- Other workspaces if future operational requirements justify it.

Do not build or display these interfaces in the current version.

Workspace-level activation and access permissions should be configurable without duplicating the underlying ticketing system.

**10. Scope Restrictions and Security**

The support system must exclusively handle communication between platform users and authorized support personnel.

The following interactions must remain outside the ticketing system:

- Direct communication between companies and coaches.

- Operational communication between coaches and mentors.

- Mentoring and coaching discussions.

- General communication between platform users.

These interactions must continue to use their respective operational features.

Implement strict backend access control to ensure:

- Company members can only access tickets belonging to their own company.

- Authorized administrators can access tickets according to their assigned permissions.

- Only authorized support personnel can respond to and manage tickets.

- Users cannot access administrative notes or internal support information unless explicitly permitted.

- Attachments and conversation histories are protected from unauthorized access.

**11. Notifications and Activity History Integration**

Design the ticketing system to support integration with the platform's notification and Activity Log infrastructure.

Relevant actions should provide integration points, including:

- Ticket creation

- New ticket messages

- Ticket assignment and reassignment

- Status changes

- Priority changes

- Ticket closure

Do not build separate notification or Activity Log systems inside the ticketing module.

Use the platform's centralized services when available.

**12. Acceptance Criteria**

The implementation is complete when:

1.  Company members can create, view, and manage support tickets.

2.  All authorized members of a company can access that company's tickets.

3.  Different companies cannot access each other's tickets.

4.  Authorized administrators can manage and respond to all relevant tickets.

5.  General and dedicated support assignment models are supported.

6.  Ticket categories, priorities, statuses, and conversation histories are maintained.

7.  File attachments are supported.

8.  Support working hours are configurable, without preventing ticket submission outside those hours.

9.  Support performance metrics are available to authorized administrators.

10. No public website ticketing or chat functionality is implemented.

11. No ticketing interfaces are implemented in the Coach, Mentor & Evaluator, or Judge / Strategic Council workspaces in the current version.

12. The architecture supports future workspace expansion and real-time chat without requiring a complete redesign.

13. Ticketing remains strictly separate from operational communication between platform users.

<span dir="rtl">  
</span>
