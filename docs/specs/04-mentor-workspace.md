<!-- Source: Radar Acc Master Prompt V2 (general features added), split verbatim. Do not edit requirements here without recording the change in docs/decisions.md. -->

**Mentor Workspace — RADAR Platform**

**1. Objective**

Design and implement the Mentor Workspace for the RADAR export accelerator platform.

The Mentor Workspace is a dedicated environment for external specialists who provide targeted business consulting, expert guidance, and specialized evaluations to applicant companies and accelerator participants.

A Mentor is distinct from a Coach:

- A Mentor provides specialized expertise and consultation.

- A Coach is an internal accelerator team member responsible for ongoing company monitoring, progress tracking, and coordination.

Implement only the Mentor Workspace. Do not modify other workspaces or invent additional business processes.

**2. Main Navigation**

The Mentor Workspace must contain four primary modules:

1.  Dashboard

2.  Companies & Assignments

3.  Mentorship & Sessions

4.  Evaluations & Reports

Notifications, profile settings, and support should be accessible through shared interface elements rather than separate main navigation modules.

**3. Module Requirements**

**3.1 Dashboard**

Provide a concise overview of the mentor's current activities:

- New mentorship requests awaiting review.

- Upcoming mentorship sessions. and company details

- Pending business knowledge evaluations.

- Incomplete evaluation reports or session records.

- Relevant reminders and overdue actions.

Include quick links to the most important pending activities.

**3.2 Companies & Active Mentorships**

Display companies with an active mentorship relationship.

Each company profile should provide relevant information, including:

- Company name, logo, and basic profile.

- Business sector, products, and services.

- Team information where relevant.

- Reason for referral and identified consulting needs.

- Mentorship assignment scope and current status.

- Relevant coaching reports and company progress history.

- Previous mentorship sessions and evaluation records.

**Access to Company History:**

Mentors must be able to review the company's coaching reports to understand its background, development, current situation, challenges, and previous actions.

Access should be limited to companies relevant to the mentor's active or authorized assignments. Mentors must not have unrestricted access to all company records.

**3.3 Mentorship & Sessions**

This module manages mentorship requests, consultations, and follow-up activities.

**Mentorship Requests**

Companies may request mentorship from a specific mentor. Coaches may also recommend a mentor based on the company's needs.

Both the Coach and the Mentor have the authority to approve or reject a mentorship request.

Use only these three request statuses:

- Pending Review

- Approved

- Rejected

When a request is rejected, a brief explanation must be recorded by the Coach and made visible to the relevant company.

Do not introduce additional request statuses or complicated approval stages.

**Session Management**

Provide functionality for:

- Viewing mentorship requests.

- Reviewing the company's needs and relevant coaching history.

- Accepting or rejecting requests.

- Scheduling mentorship sessions.

- Managing a calendar of upcoming and completed sessions.

- Documenting recommendations, agreed next steps and consultation outcomes.

- Tracking follow-up activities.

The Coach participates in mentorship sessions when necessary and should have access to relevant meeting records according to their permissions.

**3.4 Evaluations & Reports**

This module manages the mentor's assigned evaluation responsibilities and reporting activities.

**Business Knowledge Evaluation**

Mentors may be assigned to evaluate applicants during the accelerator admission process.

Required capabilities:

- View assigned evaluation requests.

- Access relevant company profiles and application documents.

- Review evaluation criteria and scoring parameters.

- Complete evaluation forms.

- Submit scores, comments, and expert observations.

- Finalize and submit evaluation results.

- Access previously completed evaluations.

The evaluation process must follow the existing RADAR admission workflow. Do not introduce an additional business knowledge evaluation stage.

**Mentorship Reports**

Coaches should be able to record and review reports related to their consultation activities, including:

- Main issues discussed.

- Expert recommendations.

- Identified opportunities and risks.

- Agreed next steps.

- Follow-up requirements.

Keep evaluation reports and mentorship session reports logically distinct.

**4. Shared Interface Features**

Include the following shared features:

- Notification center.

- Mentor profile and professional information.

- Account settings.

- Help and support.

The mentor profile should support relevant professional information, such as areas of expertise, consulting experience, professional background, and languages.

**5. Permissions & Access Control**

- Mentors can access only companies and evaluation assignments relevant to their responsibilities.

- Mentors cannot access confidential information or internal records unrelated to their assignments.

- Mentors can approve or reject mentorship requests.

- Coaches can also approve or reject mentorship requests.

- Rejection requires a brief explanation recorded by the Coach.

- Mentors can review relevant coaching reports for companies they have sessions with them.

- All evaluation submissions and mentorship records must be associated with the responsible mentor.

- Sensitive actions and changes must be traceable.

Enforce permissions at the backend level, not only through frontend visibility.

**6. Design & Implementation Requirements**

Follow the existing RADAR design system and reuse the assets, components, and visual patterns already available in the project. Do not introduce a separate visual identity for the Mentor Workspace.

**7. Implementation Constraints**

- Inspect the existing project structure before implementation.

- Reuse existing components and design patterns wherever possible.

- Do not rebuild existing shared components unnecessarily.

- Do not invent additional modules, roles, workflows, or business rules.

- Keep the interface focused and avoid unnecessary complexity.

- Implement the Mentor Workspace incrementally, one page or functional section at a time.

- Do not automatically generate all pages at once.
