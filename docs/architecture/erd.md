# مدل داده (ERD)

این نمودارها موجودیت‌های اصلی رادار و رابطه‌هایشان را نشان می‌دهند. هر نمودار مال یک حوزه است؛ موجودیت‌هایی که در چند نمودار تکرار شده‌اند (مثل `USER` یا `ENROLLMENT`) همان یک جدول‌اند.

**سه اصل که کل مدل را شکل می‌دهد:**

1. **Enrollment محور است.** چرخه‌ی عمر (ثبت‌نام‌شده، متقاضی، پذیرفته) و زیر‌وضعیت (فعال، فارغ‌التحصیل، ردشده، انصراف) روی «ثبت‌نام شرکت در برنامه» است، نه روی شرکت. یک شرکت می‌تواند در چند برنامه باشد و سابقه‌اش حفظ می‌شود.
2. **یک رکورد معتبر برای هر چیز.** درخواست، وظیفه، فایل و رویداد یک‌بار ذخیره می‌شوند و فضاهای مختلف همان را با دسترسی متفاوت می‌بینند.
3. **هیچ چیز بی‌صدا بازنویسی نمی‌شود.** درخواست ارسال‌شده اسنپ‌شات دارد، فرم‌ها نسخه دارند، قیمت و مالیات در سفارش ثبت می‌شوند، تغییر وضعیت‌ها تاریخچه دارند و همه‌چیز در Audit Log می‌رود.

جزئیات فیلدها در فاز ۰ در Prisma Schema نهایی می‌شود؛ این‌جا فقط کلیدها و فیلدهای تعیین‌کننده آمده است.

## ۱. هویت، دسترسی و برنامه‌ها

```mermaid
erDiagram
  USER ||--o{ ROLE_ASSIGNMENT : has
  USER ||--o| USER_PREFERENCE : has
  USER ||--o{ ADMIN_PERMISSION_GRANT : has
  PERMISSION_PROFILE ||--o{ ADMIN_PERMISSION_GRANT : grants
  PROGRAM ||--o{ PROGRAM_STAFF : "coaching space"
  USER ||--o{ PROGRAM_STAFF : "works in"
  PROGRAM ||--o{ ADMISSION_STAGE : configures
  FORM_TEMPLATE_VERSION ||--o{ ADMISSION_STAGE : "used by"
  PROGRAM ||--o{ PROGRAM_PHASE : has
  PROGRAM ||--o{ MODULE_ACTIVATION : "feature flags"

  USER {
    uuid id PK
    string mobile UK
    string email
    string full_name
    enum status "active | inactive | archived"
  }
  ROLE_ASSIGNMENT {
    uuid id PK
    uuid user_id FK
    enum role "company_member | coach | mentor | evaluator | council | admin | super_admin"
    enum scope_type "platform | program"
    uuid scope_id
  }
  USER_PREFERENCE {
    uuid user_id PK
    enum theme "light | dark | system"
    enum density "comfortable | compact"
    enum font_size "normal | large"
    bool sidebar_collapsed
    enum calendar "jalali | gregorian"
  }
  PERMISSION_PROFILE {
    uuid id PK
    string name "e.g. Financial Administrator"
    json permissions "module x action"
  }
  ADMIN_PERMISSION_GRANT {
    uuid id PK
    uuid user_id FK
    uuid profile_id FK
  }
  PROGRAM {
    uuid id PK
    string title
    enum status "draft | upcoming | ongoing | completed | archived"
    date starts_on
    date ends_on
    date apply_from
    date apply_until
    int capacity
  }
  PROGRAM_STAFF {
    uuid id PK
    uuid program_id FK
    uuid user_id FK
    enum staff_role "coach | mentor | evaluator | council | admin"
  }
  ADMISSION_STAGE {
    uuid id PK
    uuid program_id FK
    enum kind "cv_review | initial_interview | language | business_knowledge | psychological | council"
    int position
    bool enabled
    uuid form_version_id FK
    bool affects_score "false for psychological"
  }
  PROGRAM_PHASE {
    uuid id PK
    uuid program_id FK
    string title
    int position
  }
  MODULE_ACTIVATION {
    uuid id PK
    string module_key
    enum workspace
    uuid program_id FK "nullable = platform-wide"
    bool enabled
  }
```

## ۲. شرکت، چرخه‌ی عمر و پذیرش

```mermaid
erDiagram
  COMPANY ||--o{ COMPANY_MEMBER : has
  USER ||--o{ COMPANY_MEMBER : "is"
  COMPANY ||--o{ ENROLLMENT : "joins programs"
  PROGRAM ||--o{ ENROLLMENT : has
  ENROLLMENT ||--o{ LIFECYCLE_HISTORY : records
  ENROLLMENT ||--o{ COACH_ASSIGNMENT : "tagged coaches"
  USER ||--o{ COACH_ASSIGNMENT : "coach"
  ENROLLMENT ||--o| APPLICATION : has
  APPLICATION ||--o{ APPLICATION_SNAPSHOT : "on each submit"
  ENROLLMENT ||--o{ EVALUATION : receives
  ADMISSION_STAGE ||--o{ EVALUATION : "stage"
  USER ||--o{ EVALUATION : "evaluator"
  ENROLLMENT ||--o| ADMISSION_DECISION : gets
  ADMISSION_DECISION ||--o{ ADMISSION_CONDITION : "if conditional"

  COMPANY {
    uuid id PK
    string name
    string national_id
    string sector
    json profile "products, markets, export experience"
    uuid owner_user_id FK
  }
  COMPANY_MEMBER {
    uuid id PK
    uuid company_id FK
    uuid user_id FK
    enum member_role "owner | member"
    json permissions
    enum invite_status "invited | active | removed"
  }
  ENROLLMENT {
    uuid id PK
    uuid company_id FK
    uuid program_id FK
    enum level "registered | applicant | accepted"
    enum sub_status "active | graduated | rejected | withdrawn"
    timestamp graduated_at
  }
  LIFECYCLE_HISTORY {
    uuid id PK
    uuid enrollment_id FK
    string from_state
    string to_state
    uuid actor_id FK
    string reason
    timestamp at
  }
  COACH_ASSIGNMENT {
    uuid id PK
    uuid enrollment_id FK
    uuid coach_user_id FK
    uuid assigned_by FK "admin"
    timestamp from_at
    timestamp until_at "null = current"
  }
  APPLICATION {
    uuid id PK
    uuid enrollment_id FK
    uuid form_version_id FK
    json data
    enum status "draft | submitted | info_requested | under_review | decided"
    timestamp submitted_at
  }
  APPLICATION_SNAPSHOT {
    uuid id PK
    uuid application_id FK
    json data
    timestamp taken_at
  }
  EVALUATION {
    uuid id PK
    uuid enrollment_id FK
    uuid stage_id FK
    uuid evaluator_id FK
    uuid form_version_id FK
    json scores
    text internal_notes
    text shareable_feedback
    enum status "assigned | draft | submitted"
  }
  ADMISSION_DECISION {
    uuid id PK
    uuid enrollment_id FK
    json parameter_averages
    decimal overall_score
    enum outcome "accepted | conditional | rejected"
    uuid thresholds_version
    timestamp decided_at
  }
  ADMISSION_CONDITION {
    uuid id PK
    uuid decision_id FK
    text description
    enum status "open | submitted | needs_fix | verified"
    uuid verified_by FK "coach"
  }
```

## ۳. شتاب‌دهی، آموزش و منتورینگ

```mermaid
erDiagram
  ENROLLMENT ||--o| ROADMAP : has
  ROADMAP ||--o{ OBJECTIVE : has
  ROADMAP ||--o{ MILESTONE : has
  ROADMAP ||--o{ ROADMAP_CHANGE : "traced"
  ENROLLMENT ||--o{ TASK : has
  TASK ||--o{ SUBMISSION : receives
  ENROLLMENT ||--o{ REPORT : submits
  ENROLLMENT ||--o{ ISSUE : has
  MILESTONE ||--o{ PROJECT_EVAL_REQUEST : "coach requests"
  PROJECT_EVAL_REQUEST ||--o{ PROJECT_EVALUATION : "council members"
  COURSE ||--o{ LESSON : has
  COURSE ||--o{ COURSE_ACCESS : grants
  ENROLLMENT ||--o{ COURSE_ACCESS : gets
  USER ||--o{ LESSON_PROGRESS : tracks
  MENTOR_PROFILE ||--o{ MENTORSHIP_REQUEST : receives
  ENROLLMENT ||--o{ MENTORSHIP_REQUEST : sends
  MENTORSHIP_REQUEST ||--o{ MENTORSHIP_SESSION : has
  PARTNER ||--o{ PARTNER_CONTACT_REQUEST : receives
  ENROLLMENT ||--o{ PARTNER_CONTACT_REQUEST : sends

  TASK {
    uuid id PK
    uuid enrollment_id FK
    enum kind "admission_request | program_predefined | coach_created | member_self"
    uuid assignee_member_id FK
    uuid created_by FK
    date due_on
    enum priority "low | normal | high"
    enum status "open | submitted | needs_revision | done"
  }
  SUBMISSION {
    uuid id PK
    uuid task_id FK
    int version
    text note
    enum review "pending | approved | revision_requested"
    text feedback
  }
  REPORT {
    uuid id PK
    uuid enrollment_id FK
    uuid form_version_id FK
    json data
    enum status "draft | submitted | revision_requested | accepted"
  }
  ISSUE {
    uuid id PK
    uuid enrollment_id FK
    enum kind "execution | delay | barrier | risk"
    text corrective_action
    uuid owner_id FK
    date due_on
  }
  PROJECT_EVALUATION {
    uuid id PK
    uuid request_id FK
    uuid council_member_id FK
    uuid form_version_id FK
    json scores
  }
  COURSE {
    uuid id PK
    uuid program_id FK "nullable = standalone"
    string title
    uuid offering_id FK "nullable = free"
  }
  LESSON {
    uuid id PK
    uuid course_id FK
    enum kind "video | text | file | quiz"
    string vod_asset_id
  }
  MENTORSHIP_REQUEST {
    uuid id PK
    uuid enrollment_id FK
    uuid mentor_id FK
    uuid recommended_by FK "coach, nullable"
    enum status "pending_review | approved | rejected"
    text rejection_reason
    uuid decided_by FK
  }
  PARTNER {
    uuid id PK
    string name
    uuid category_id FK
    json coverage "countries"
    bool published
  }
```

## ۴. تقویم، فایل، اعلان و Audit

```mermaid
erDiagram
  EVENT ||--o{ EVENT_PARTICIPANT : has
  EVENT_TYPE ||--o{ EVENT : classifies
  FILE ||--o{ FILE_VERSION : "if versioning on"
  FILE ||--o{ FILE_LINK : "attached to"
  NOTIFICATION_TEMPLATE ||--o{ NOTIFICATION : renders
  OUTBOX_EVENT ||--o{ NOTIFICATION : triggers

  EVENT {
    uuid id PK
    uuid type_id FK
    string title
    timestamptz starts_at
    timestamptz ends_at
    string timezone
    uuid program_id FK
    uuid company_id FK
    uuid organizer_id FK
    string source_type "e.g. mentorship_session"
    uuid source_id
    enum status "scheduled | rescheduled | cancelled | done"
  }
  EVENT_PARTICIPANT {
    uuid event_id FK
    uuid user_id FK
    uuid company_id FK
  }
  FILE {
    uuid id PK
    string storage_key
    string original_name
    string mime
    bigint size
    uuid company_id FK
    uuid uploaded_by FK
    enum visibility "private | company | program | public"
    enum status "active | deleted"
  }
  FILE_LINK {
    uuid file_id FK
    string entity_type
    uuid entity_id
  }
  NOTIFICATION {
    uuid id PK
    uuid user_id FK
    enum channel "in_app | email | sms"
    enum delivery "queued | sent | failed"
    timestamp read_at
  }
  OUTBOX_EVENT {
    uuid id PK
    string name "e.g. application.submitted"
    json payload
    timestamp published_at
  }
  AUDIT_LOG {
    uuid id PK
    uuid actor_id FK
    string action
    string entity_type
    uuid entity_id
    json before
    json after
    timestamp at
  }
```

## ۵. مالی و پشتیبانی

```mermaid
erDiagram
  OFFERING ||--o{ ORDER : "bought as"
  COMPANY ||--o{ ORDER : places
  ORDER ||--o| PROFORMA_INVOICE : has
  ORDER ||--o| INVOICE : has
  ORDER ||--o{ PAYMENT_TRANSACTION : attempts
  PAYMENT_TRANSACTION ||--o{ REFUND : "reversed by"
  DISCOUNT_CODE ||--o{ ORDER : "applied to"
  ORDER ||--o| ENTITLEMENT : grants
  COMPANY ||--o{ TICKET : opens
  TICKET ||--o{ TICKET_MESSAGE : has

  OFFERING {
    uuid id PK
    enum kind "course | class | session | mentoring_future"
    bigint price_irr
    bool purchasable
  }
  ORDER {
    uuid id PK
    uuid company_id FK
    uuid offering_id FK
    bigint base_irr "snapshot"
    bigint discount_irr
    bigint tax_irr "snapshot"
    bigint payable_irr
    string currency "IRR"
    enum status "pending | awaiting_payment | paid | cancelled | expired | partially_refunded | refunded"
    string idempotency_key UK
  }
  PAYMENT_TRANSACTION {
    uuid id PK
    uuid order_id FK
    string gateway
    string gateway_ref
    enum status "pending | processing | success | failed | cancelled | unverified"
    timestamp verified_at
  }
  ENTITLEMENT {
    uuid id PK
    uuid company_id FK
    uuid offering_id FK
    timestamp valid_until
  }
  TICKET {
    uuid id PK
    string code UK
    uuid company_id FK
    uuid created_by FK
    uuid assignee_id FK
    enum priority "normal | important | urgent"
    enum status "open | in_progress | waiting_for_user | answered | closed"
    timestamp first_response_at
    timestamp resolved_at
    int satisfaction
  }
```
