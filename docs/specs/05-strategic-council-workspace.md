<!-- Source: Radar Acc Master Prompt V2 (general features added), split verbatim. Do not edit requirements here without recording the change in docs/decisions.md. -->

**Strategic Council Workspace — RADAR Platform**

**1. Objective**

Design and implement the Strategic Council Workspace for the RADAR export accelerator platform.

The Strategic Council is responsible for:

- Final evaluation and admission decisions for applicant companies.

- Evaluating the projects and performance of accelerator participant companies.

All Strategic Council members have individual user accounts but share the same workspace and have access to all relevant companies, applications, evaluations, and projects.

Implement only the Strategic Council Workspace. Do not modify other workspaces or invent additional business processes.

**2. Main Navigation**

The workspace must contain three primary modules:

1.  Dashboard

2.  Admission & Applicant Evaluation

3.  Project & Performance Evaluation

Notifications, account settings, profile information, and support should be accessible through shared interface elements rather than separate main navigation modules.

**3. Module Requirements**

**3.1 Dashboard**

Provide a concise overview of the member's activities:

- Applicants awaiting final evaluation.

- Upcoming final interviews.

- Pending admission evaluations assigned to the member.

- Project evaluations awaiting completion.

- Recently completed evaluations.

- Relevant reminders and notifications.

Include quick access to pending tasks and upcoming interviews.

**3.2 Admission & Applicant Evaluation**

This module manages the final admission evaluation process.

**Applicant List**

Display companies that have successfully completed the previous admission stages and have reached the Strategic Council stage.

Provide:

- Applicant company name and basic information.

- Application status.

- Previous evaluation results.

- Final interview schedule.

- Individual evaluation completion status for each council member.

**Applicant Profile & Evaluation**

Each applicant must have a comprehensive evaluation page containing:

- Company profile and team information.

- Submitted application documents.

- CV evaluation results.

- Initial interview results.

- Language assessment results.

- Business knowledge evaluation by the assigned Mentor.

- Team psychology assessment.

- Other relevant information and documents.

- Final interview details.

All Strategic Council members must have access to the same applicant information and previous evaluation results.

Psychological assessment is supplementary contextual information. It must not directly determine the admission score or admission decision.

**Final Interview**

The interview schedule is created and managed by the Admin.

The system must:

- Display the scheduled interview date, time, and relevant details.

- Notify the applicant company about the scheduled interview.

- Make the interview information accessible to Strategic Council members and the relevant Coach.

- Allow the interview to be recorded as completed.

The Coach participates in the final interview alongside the Strategic Council.

This is a scheduled interview, not an event-management or event-registration process.

**Individual Evaluation Form**

The Admin defines the admission evaluation form and its parameters.

Each Strategic Council member must independently:

- Review the applicant's information.

- Evaluate every defined parameter.

- Assign a score according to the configured scoring scale.

- Submit their evaluation independently.

Members must not be able to modify another member's submitted scores.

**Automatic Scoring & Final Admission Result**

The system must:

- Calculate the average score for each evaluation parameter across all submitted member evaluations.

- Calculate the overall average based on the configured evaluation structure.

- Determine the final admission result according to the thresholds configured by the Admin.

- Display the calculated scores and final result.

The admission result must be derived from the calculated average and configured thresholds. Do not introduce an additional manual voting or discretionary decision process.

The supported final admission outcomes are:

- Accepted.

- Conditionally accepted.

- Rejected.

Conditional admission requirements are subsequently verified by the Coach. Do not introduce a second Strategic Council review after the conditions are fulfilled.

**3.3 Project & Performance Evaluation**

This module manages the evaluation of projects completed by accelerator participant companies.

**Evaluation Initiation**

Project evaluations are initiated when:

1.  A company completes a project or an assigned milestone.

2.  The Coach reviews the completion and submits an evaluation request.

3.  The evaluation request becomes available to Strategic Council members.

Do not create automatic periodic evaluation cycles. Evaluations are initiated based on completed projects and Coach requests.

**Project Evaluation List**

Display:

- Company name.

- Project or milestone title.

- Project completion information.

- Coach's evaluation request.

- Submission date.

- Evaluation status.

- Individual evaluation completion status for council members.

**Project Evaluation Details**

Provide access to relevant information, including:

- Company profile.

- Project description and objectives.

- Related roadmap and milestones.

- Submitted deliverables and supporting documents.

- Relevant Coach reports.

- Previous project evaluation records.

**Project Evaluation Form**

The Admin defines the project evaluation form and its parameters.

Each Strategic Council member independently evaluates every defined parameter and submits their scores.

The system must:

- Calculate the average score for each parameter.

- Calculate the overall project score based on the configured evaluation structure.

- Display the individual and aggregated results.

- Preserve previous evaluation records for comparison and historical tracking.

The current evaluation structure includes approximately ten parameters, but the exact number and criteria must remain configurable by the Admin.

**4. Shared Interface Features**

Include:

- Notification center.

- Individual member profile.

- Account settings.

- Help and support.

Each member must have an individual account and personal evaluation history.

However, all members share the same Strategic Council Workspace and have access to all relevant records.

**5. Admin Configuration & Permissions**

The following configurations must be managed by the Admin, not hardcoded into the Strategic Council interface:

- Admission evaluation parameters.

- Admission scoring scales and weights, if applicable.

- Admission score thresholds and corresponding outcomes.

- Project evaluation parameters.

- Project scoring scales and weights, if applicable.

Changes to evaluation forms and parameters must not silently alter historical evaluation records. Preserve the version of the form used for each completed evaluation.

Strategic Council members:

- Can view all relevant applicant and company records.

- Can view all previous evaluation results.

- Can independently submit their own evaluations.

- Cannot edit another member's submitted evaluation.

- Cannot modify evaluation forms, parameters, scoring scales, or thresholds.

- Cannot bypass the configured automatic admission result calculation.

Enforce all permissions at the backend level.

**6. Design & Implementation Requirements**

Follow the existing RADAR design system and reuse the assets, components, and visual patterns already available in the project. Do not introduce a separate visual identity for this workspace.

**7. Implementation Constraints**

- Inspect the existing project structure before implementation.

- Reuse existing components and design patterns wherever possible.

- Do not rebuild shared components unnecessarily.

- Do not invent additional roles, modules, workflows, or business rules.

- Keep the interface focused and avoid unnecessary complexity.

- Implement the Strategic Council Workspace incrementally, one page or functional section at a time.

- Do not automatically generate all pages at once.

<span dir="rtl">  
</span>
