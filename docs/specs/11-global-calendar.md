<!-- Source: Radar Acc Master Prompt V2 (general features added), split verbatim. Do not edit requirements here without recording the change in docs/decisions.md. -->

**Unified Calendar System — <span dir="rtl"></span>RADAR**

**1. Objective**

Design and implement a centralized calendar system for the RADAR platform.

The calendar must provide a unified scheduling and event-management infrastructure shared across the platform's different workspaces. Each workspace must display the relevant calendar information according to its role, responsibilities, and access permissions.

This must be implemented as one centralized system, not as separate independent calendars for each workspace.

The calendar is an operational feature of the internal platform. The public website does not require a calendar or any calendar-related functionality.

**2. Core Architecture**

Implement a single centralized calendar data system.

All calendar views must retrieve their information from the same underlying event data. Events may be created through different operational workflows across the platform, but they must be reflected in the centralized calendar automatically.

The calendar itself is primarily an aggregated view of scheduled events and tasks. It must not become the only place where events can be created.

For example:

- A coaching session should be created through the relevant coaching workflow.

- A mentoring session should be created through the mentoring workflow.

- An interview should be created through the admission or evaluation workflow.

- An event created by an authorized user through an appropriate calendar interface must also be saved in the centralized event system.

All changes to an event must be reflected consistently in every workspace that has permission to access that event.

**3. Calendar Types and Date Systems**

The calendar must support both:

- Persian (Jalali) calendar

- Gregorian calendar

Users must be able to switch between these two calendar systems through an accessible calendar setting or control.

The selected calendar system must affect the date representation throughout the calendar interface, including:

- Calendar views

- Event dates

- Event creation and editing forms

- Date selection controls

- Event details

Both calendar systems must represent the same underlying date and time. Switching between them must never change the actual scheduled date or time of an event.

Use a consistent timezone-aware date and time system internally.

**4. Calendar Views and Navigation**

Provide practical calendar views, including:

- Monthly view

- Weekly view

- Daily view

- Agenda or list view

Users must be able to navigate between dates and quickly identify upcoming events.

The interface must clearly distinguish different event types through appropriate labels, colors, or visual indicators.

The calendar must support filtering where relevant, particularly in administrative and coaching workspaces.

**5. Event Data Structure**

Each event should support the following information:

- Event title

- Description

- Event category or type

- Start date and time

- End date and time

- Timezone

- Location or online meeting link, when applicable

- Organizer or creator

- Responsible person

- Participants

- Related company, if applicable

- Related acceleration program, if applicable

- Related course, class, activity, or operational process, if applicable

- Event status

- Additional notes

The system must support creating, editing, rescheduling, and canceling events.

Event types should be configurable and must support different operational activities, including but not limited to:

- Coaching sessions

- Mentoring sessions

- Admission interviews

- Language evaluations

- Psychological evaluations

- Specialized evaluations

- Strategic council interviews

- Project evaluation sessions

- Classes and educational sessions

- Other platform-related meetings and events

Do not restrict the event system to meetings only.

**6. Task Integration**

The calendar must also display relevant tasks alongside scheduled events.

Tasks and events are different entities and must remain distinct in the underlying data model.

The calendar must display:

- Tasks created by a company member for themselves.

- Tasks created by a company member for another member of the same company.

- Tasks assigned to company members by their coach.

Company members must be able to see the relevant tasks assigned to them or created for them.

Coaches must be able to see relevant tasks associated with the companies and members they are authorized to access.

The calendar should display the task's relevant scheduled date or deadline when available.

Do not introduce a separate deadline-management system for reports, projects, or other operational processes merely for the calendar.

Task visibility must follow the task's existing assignment and access rules.

Tasks must not participate in event-conflict detection.

**7. Workspace-Specific Requirements**

**7.1 Company Workspace**

Provide a company calendar that displays relevant events and tasks for the company's members.

Requirements:

- Display coaching sessions, mentoring sessions, interviews, classes, and other relevant scheduled events.

- Display tasks created by a company member for themselves.

- Display tasks created by a company member for another member of the same company.

- Display tasks assigned by the company's coach.

- Allow authorized company members to create new events within their permitted scope.

- Allow authorized members to create and assign tasks according to the existing task-management permissions.

- Display relevant event details, including date, time, location or meeting link, and other necessary information.

- Allow users to view and manage relevant event changes according to their permissions.

**Participant visibility rules:**

Company members must only see participant information that is relevant to their company's involvement.

For example:

- In a mentoring session or interview involving their company, they must be able to see who is expected to attend.

- In a class involving multiple companies, they must not be able to see which other companies or teams are participating.

Do not expose unrelated companies, teams, or participant information through calendar views or event details.

**7.2 Coach Workspace**

Coaches must have access to a comprehensive calendar view covering all platform events, not just events associated with their own assigned companies.

Requirements:

- All authorized coaches must be able to view the platform's calendar events.

- Coaches must be able to see events associated with other coaches as well.

- Provide suitable filters to identify events by coach, company, program, event type, and other relevant attributes.

- Display tasks associated with companies and members within the coach's authorized scope.

- Support creating and managing events within the coach's operational permissions.

- Support scheduling and managing coaching sessions, mentoring coordination, admission interviews, evaluation sessions, and other relevant activities.

- Allow coaches to reschedule or cancel events when authorized.

The ability to view events belonging to other coaches does not automatically grant permission to edit or manage those events.

Separate event visibility permissions from event-management permissions.

**7.3 Mentor and Evaluator Workspace**

Mentors and evaluators share one workspace in the RADAR platform.

The calendar must support both responsibilities within this workspace.

Requirements:

- Display mentoring sessions assigned to the mentor.

- Display evaluation sessions assigned to the evaluator.

- Display relevant company and participant information.

- Display scheduled interviews, evaluations, and other assigned activities.

- Allow users to view upcoming and past events.

- Allow authorized users to manage scheduling, request rescheduling, or cancel events according to their permissions.

- Display relevant event status and changes.

Only show the information necessary for the user's assigned responsibilities.

**7.4 Judge / Strategic Council Workspace**

Provide calendar functionality for strategic council members.

Requirements:

- Display final admission interviews.

- Display company and project evaluation sessions.

- Display relevant dates, times, participants, and event details.

- Allow authorized members to view upcoming and past events.

- Support event scheduling changes only where the member has the required permissions.

**7.5 Admin Workspace**

The Admin Workspace must provide comprehensive calendar management capabilities.

Requirements:

- View all platform events.

- View relevant event details according to administrative permissions.

- Create, edit, reschedule, and cancel events.

- Filter events by:

  - Acceleration program

  - Company

  - Coach

  - Mentor

  - Evaluator

  - Event type

  - Date

  - Status

- Manage event categories and types.

- Manage calendar-related configuration.

- Identify scheduling conflicts.

- Access event history and relevant operational information.

Administrative permissions must be enforced on the backend, not merely through interface visibility.

**7.6 Public Website**

No calendar functionality is required for the public website.

Do not implement public event calendars, public event listings, or public calendar views.

**8. Event Creation and User Permissions**

Event creation must be available through the relevant operational workflows.

Authorized users must also be able to create new events through the appropriate calendar interface when their role and permissions allow it.

Examples:

- A coach can create a coaching session within their permitted scope.

- A mentor can schedule or manage mentoring sessions when authorized.

- An evaluator can manage assigned evaluation sessions when authorized.

- An administrator can create and manage events across the platform.

- Company members may create events within the permissions granted to them.

The system must distinguish between:

- Viewing an event

- Creating an event

- Editing an event

- Rescheduling an event

- Canceling an event

- Managing participants

Do not assume that access to view an event grants permission to modify it.

Implement role-based and permission-based access control for all event operations.

**9. Scheduling Conflict Detection**

Implement basic event-conflict detection.

The conflict detection system must identify overlapping time intervals between scheduled events.

Important constraints:

- Conflict detection applies only to calendar events.

- Tasks must not be included in conflict detection.

- Shared resources must not be considered when calculating conflicts.

- Do not introduce resource-based scheduling or resource-conflict management.

- Do not automatically reschedule events.

The system should notify or warn the user when a new event or a scheduling change creates a time overlap with another event.

Conflict detection must remain limited to temporal overlap between events.

**10. Notifications and Activity Log Integration**

The calendar system must be designed to support integration with the platform's notification and activity logging infrastructure.

Relevant event actions should expose appropriate integration points, including:

- Event creation

- Event modification

- Event rescheduling

- Event cancellation

These actions should be capable of triggering notifications for relevant participants and authorized users.

Changes should also be capable of being recorded in the platform's Activity Log.

However, do not implement a separate notification system or Activity Log system inside the calendar module. These are separate platform capabilities.

Design the calendar with the necessary integration points so that these systems can be connected when their respective modules are implemented.

**11. Technical and Security Requirements**

- Use one centralized event data source.

- Maintain consistent event information across all workspaces.

- Enforce permissions on the backend.

- Prevent unauthorized access to event details and participant information.

- Keep tasks and events as separate data entities.

- Preserve the original event date and time when switching between Jalali and Gregorian calendars.

- Support timezone-aware date and time handling.

- Ensure that event changes are reflected in all relevant calendar views.

- Maintain event status and relevant historical information.

- Design the architecture to support future extension without requiring a complete redesign.

**12. Acceptance Criteria**

The implementation is considered complete when:

1.  All six workspaces use the same centralized calendar infrastructure, with the public website excluded.

2.  Users can switch between Persian (Jalali) and Gregorian calendars.

3.  Switching calendar systems does not alter the actual event date or time.

4.  Events created through operational workflows appear in the relevant calendar views.

5.  Authorized users can create and manage events according to their permissions.

6.  Company members can see relevant tasks assigned to or created for them.

7.  Coaches can view all platform events, including events associated with other coaches.

8.  Participant information is only exposed to users who need it.

9.  Event conflicts are detected based only on overlapping event times.

10. Tasks and shared resources are excluded from conflict detection.

11. Event changes are consistently reflected across relevant workspaces.

12. The system provides integration points for future notification and Activity Log functionality.

13. No public calendar functionality is implemented.

<span dir="rtl">  
</span>
