<!-- Source: Radar Acc Master Prompt V2 (general features added), split verbatim. Do not edit requirements here without recording the change in docs/decisions.md. -->

**Global Platform Feature: Centralized File, Document & Learning Resource Management**

Implement a centralized **File, Document & Learning Resource Management System** across RADAR.

This system must provide a unified infrastructure for storing, organizing, accessing, managing, and distributing files and documents across all six platform sections.

The system must also include a centralized library of educational resources that can be referenced and attached to courses, training programs, classes, and educational content without duplicating uploaded files.

All file operations must use the same underlying infrastructure, while access permissions and visibility remain context-dependent.

**1. Centralized File Management Architecture**

Implement one centralized file management infrastructure used by all six platform sections:

1.  Public Website

2.  Company Workspace

3.  Coach Workspace

4.  Mentor & Evaluator Workspace

5.  Judge / Strategic Council Workspace

6.  Super Admin / Admin Workspace

The system must separate three core responsibilities:

- **File Storage:** Physical storage and retrieval of file contents.

- **File Management:** File metadata, categorization, organization, status, and optional version management.

- **Access Control:** Permissions determining who can upload, view, download, replace, or delete each file.

Do not implement independent file storage or duplicated file management logic for individual workspaces.

All workspaces must interact with the same centralized backend services.

**2. File Storage & Metadata**

Store actual file contents in a centralized storage infrastructure. Store file metadata and relationships in the database.

Each file must support relevant metadata, including:

- Unique file identifier.

- Original filename.

- Internal storage identifier or path.

- File type and format.

- File size.

- MIME type.

- Uploading user.

- Owner or associated entity.

- Associated company, when applicable.

- Associated program, course, project, ticket, evaluation, or other platform entity.

- Category and tags.

- Upload date.

- Last modification date.

- File status.

- Versioning configuration, where applicable.

The architecture must be independent of a specific storage provider.

Implement a storage abstraction layer so that the underlying storage provider can be replaced or expanded in the future without requiring changes throughout the platform.

Do not store actual file contents directly in ordinary database records.

**3. File Ownership & Access Control**

Implement centralized, backend-enforced file access control.

Access permissions must be determined through relevant ownership, user roles, explicit permissions, company membership, program context, and relationships between files and platform entities.

Important rules:

- Company members with appropriate permissions must be able to access files belonging to their company.

- Private or restricted documents must support more limited access.

- Coaches must only access files they are independently authorized to access.

- File access must never be automatically granted or revoked based on assigning or reassigning a company to a coach.

- Changing a company's assigned coach must not change file ownership, storage location, or access permissions.

- Mentors and evaluators must only access documents associated with activities and records they are authorized to review.

- Judges and council members must only access documents explicitly made available to their evaluation and decision-making processes.

- Administrative users must access files according to their assigned administrative permissions.

Do not use frontend visibility restrictions as a substitute for backend authorization.

Every upload, preview, download, replacement, deletion, and other sensitive file operation must validate the requesting user's permissions.

Private files must not be accessible through publicly exposed storage URLs.

Use secure file delivery mechanisms, such as authorized server-side downloads or short-lived signed URLs after permission verification.

**4. File Upload & Management**

Implement reusable file upload and management capabilities that can be integrated into existing workflows throughout RADAR.

Supported operations must include:

- Uploading files.

- Downloading files.

- Previewing supported file formats where appropriate.

- Renaming files where permitted.

- Editing file metadata.

- Categorizing and tagging files.

- Replacing files where permitted.

- Deleting files according to permissions.

- Searching and filtering files.

- Viewing file details and associated records.

The upload component must be reusable across different forms, modules, and workspaces.

Do not create a separate upload implementation for every platform module.

**Upload Validation & Security**

Implement:

- Configurable maximum file size.

- Configurable allowed file formats and MIME types.

- Server-side file validation.

- Protection against malicious or executable uploads.

- File integrity checks.

- Malware scanning integration capability, where an appropriate service is available.

- Secure handling of file names and storage identifiers.

- Protection against unauthorized file access.

Do not rely exclusively on filename extensions for validating uploaded files.

Support future expansion for large-file and multipart uploads without requiring architectural redesign.

**5. Optional File Version Management**

File versioning must be optional, not a mandatory behavior for every uploaded file.

The Admin Workspace must provide configuration options for determining which file upload locations, document categories, or upload components support versioning.

For each applicable upload configuration, administrators must be able to enable or disable versioning.

**When versioning is enabled:**

- Replacing a file must create a new version.

- Previous versions must remain available according to permissions.

- The system must retain version metadata, including upload date, uploader, and version identifier.

- Authorized users must be able to view version history.

- Authorized users must be able to download previous versions where permitted.

**When versioning is disabled:**

- Replacing a file must replace the current file without maintaining a user-facing version history.

- The system must not create unnecessary version records.

Versioning configuration must be centrally managed and consistently applied by the backend.

Do not force versioning on all files or create unnecessary version-management interfaces where the feature is disabled.

**6. Centralized Educational Resource Library**

Include a dedicated educational resource library within the same centralized file management system.

This library is intended for educational and training materials that administrators may reuse across multiple courses, programs, classes, and learning activities.

Administrators must be able to:

- Upload educational resources.

- Organize resources into categories.

- Add titles, descriptions, and relevant metadata.

- Search and filter the library.

- Edit resource information.

- Replace or remove resources according to permissions.

- Control whether a resource is available for use in educational content.

- View where each resource is being used.

Support common educational file types, including documents, PDFs, presentations, spreadsheets, images, and other approved formats.

The educational resource library must use the same underlying storage and file management infrastructure as all other platform files.

Do not create a separate storage system for educational materials.

**7. Educational Content & Course Attachments**

Integrate the educational resource library with course and training management.

When administrators create or edit courses, training programs, classes, or educational content, they must be able to select existing files from the centralized educational resource library and attach them to the relevant educational content.

Requirements:

- Allow selecting one or multiple existing resources.

- Allow attaching the same resource to multiple courses or educational activities.

- Allow removing a resource from an educational activity without deleting the original file.

- Allow authorized learners and company members to view and download attached resources.

- Respect the access permissions and availability status of the associated course or educational activity.

- Display appropriate file information, including filename, format, and size.

- Ensure that attachments remain connected to their original library resources.

Selecting an existing resource must create a reference or relationship to the original file, not a duplicate physical upload.

If a resource is removed from the library or becomes unavailable, the system must handle its existing educational references safely and consistently.

The educational resource library is part of this feature and must not be implemented as a separate file management module.

**8. Workspace Integration**

**8.1 Public Website**

The Public Website may access and display only files explicitly designated and authorized for public publication.

Support:

- Displaying approved public documents and media.

- Downloading public files where enabled.

- Using centrally managed images and documents in published website content.

- Uploading attachments through public forms where an existing public workflow requires them.

Public users must never gain access to internal company documents, educational resources restricted to participants, or administrative files.

**8.2 Company Workspace**

Integrate file management into company-related workflows.

Support:

- Uploading and managing company documents.

- Managing company-related records and attachments.

- Accessing documents associated with admission and evaluation processes.

- Uploading project files and reports.

- Attaching files to relevant tasks, activities, and reports.

- Viewing and downloading educational resources attached to authorized courses and classes.

- Viewing relevant file metadata.

Company-level file visibility must be based on company membership and permissions, not on the identity of the uploading member.

Authorized members must be able to access shared company documents, while restricted documents must remain protected.

**8.3 Coach Workspace**

Support:

- Accessing authorized company documents.

- Viewing relevant project reports and operational attachments.

- Uploading documents to authorized workflows.

- Attaching files to relevant tasks, activities, and reports.

- Accessing educational resources where permitted.

Coach file permissions must be independent of company assignment.

Do not automatically grant a coach access to a company's files because the company is assigned to that coach.

Do not automatically revoke or transfer file permissions when company assignments change.

**8.4 Mentor & Evaluator Workspace**

Support:

- Accessing documents associated with assigned mentoring and evaluation activities.

- Viewing and downloading authorized company and project documents.

- Uploading evaluation-related files where applicable.

- Attaching documents to relevant evaluations and activities.

- Accessing educational resources when authorized.

Mentors and evaluators must not have general access to all company files.

**8.5 Judge / Strategic Council Workspace**

Support:

- Accessing documents explicitly associated with authorized final reviews and decision-making activities.

- Viewing and downloading relevant company and evaluation documents.

- Uploading decision-related supporting documents where permitted.

- Accessing only the documents necessary for their assigned responsibilities.

Maintain restricted access to unrelated company documents and internal operational files.

**8.6 Super Admin / Admin Workspace**

Implement a centralized file administration interface.

Administrators with appropriate permissions must be able to:

- View and search files across the platform.

- Filter files by company, program, workspace, category, file type, uploader, date, and associated entity.

- View file metadata and relationships.

- Identify where a file is being used.

- Manage categories and tags.

- Configure upload restrictions and allowed formats.

- Configure file versioning for relevant upload locations and categories.

- Manage the educational resource library.

- Manage educational resource availability.

- Review storage consumption.

- Identify unused, orphaned, duplicate, or invalid files.

- Restore logically deleted files where permitted.

- Permanently delete files according to retention and permission rules.

- Manage public visibility settings for files.

Administrative file access must still follow the platform's permission model. Do not assume every administrative user automatically has unrestricted access to every file.

**9. File Lifecycle & Deletion**

Implement a controlled file lifecycle.

Support:

- Active files.

- Logically deleted files.

- Restored files.

- Permanently deleted files.

Use soft deletion as the default deletion mechanism.

Deleting a file reference or removing a file from a course must not automatically delete the underlying physical file if other references still depend on it.

Before permanent deletion, check whether the file is referenced by other platform entities.

Prevent accidental deletion of files that are still actively used.

Apply appropriate retention and cleanup mechanisms without compromising data integrity.

**10. Search, Organization & Storage Management**

Provide centralized metadata-based file search.

Support search and filtering by:

- Filename.

- File type.

- Category.

- Tags.

- Uploading user.

- Company.

- Program.

- Associated entity.

- Upload date.

- File status.

Provide storage usage information and basic administrative reporting, including:

- Total storage consumption.

- Storage consumption by workspace or relevant entity.

- Number of stored files.

- File types and sizes.

- Deleted and unused file records.

Do not implement advanced document content search, OCR, semantic search, or AI-based document processing in the current version.

Keep the architecture extensible for these capabilities in the future.

**11. Security & Data Integrity**

Enforce the following requirements:

- All file access must be authorized on the backend.

- Users must never access files outside their permissions by manipulating URLs or identifiers.

- File metadata and actual storage objects must remain correctly associated.

- File deletion must respect existing references and retention rules.

- Upload and download operations must be protected against unauthorized access.

- Validate file contents and formats.

- Use secure storage and file delivery practices.

- Ensure that company data remains isolated.

- Prevent accidental exposure of internal documents through public website endpoints.

- Ensure that educational resource attachments respect course access permissions.

Integrate with the platform's existing activity logging and notification infrastructure through appropriate integration points. Do not create a separate activity log or notification system within this module.

**12. Future Extensibility**

Design the system to support future additions without requiring a fundamental redesign, including:

- Additional storage providers.

- Advanced document preview and processing.

- OCR and document data extraction.

- AI-assisted document classification.

- Advanced search capabilities.

- Automated file retention and archival policies.

- Additional file categories and business workflows.

- Expanded educational resource management capabilities.

Do not implement these future capabilities in the current version unless explicitly required above.

**13. Implementation Requirements**

- Implement one centralized file and document management infrastructure for all six RADAR sections.

- Reuse the same storage, metadata, access control, and file operation services across the platform.

- Keep file ownership and access permissions independent of coach assignment.

- Implement configurable rather than mandatory file versioning.

- Integrate the educational resource library into the same infrastructure.

- Allow courses and educational activities to reference existing library files without physically duplicating them.

- Use reusable upload and attachment components.

- Integrate with the existing authentication, permission system, course management structure, and design system.

- Ensure that all file workflows function end-to-end.

- Avoid duplicate storage, duplicate file management logic, and unnecessary interfaces.

- Do not modify unrelated modules or existing workflows unless direct integration is required.

The final result must be a secure, centralized, extensible file management infrastructure that supports operational documents and reusable educational resources across RADAR.

<span dir="rtl">  
</span>
