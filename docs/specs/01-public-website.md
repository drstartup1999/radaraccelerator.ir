<!-- Source: Radar Acc Master Prompt V2 (general features added), split verbatim. Do not edit requirements here without recording the change in docs/decisions.md. -->

**RADAR — Public Website**

**Sitemap, Page Specifications & Implementation Instructions**

**1. Project Objective**

Build the complete public-facing website of RADAR, an export acceleration platform in Persian Language.

The website must introduce RADAR, explain its programs and services, provide useful educational and informational content, build credibility, and guide interested companies toward registration and participation in the accelerator's admission process.

The website is the public entry point to a larger digital platform. It must be designed with future integration into the company workspace and other internal workspaces in mind.

Important scope boundaries:

- This website is not a CRM.

- It is not a marketplace.

- It must not include buyer-seller matching or direct commercial transaction functionality.

- Its primary purpose is information, communication, registration, and access to the accelerator platform.

- Internal accelerator operations, company monitoring, mentoring, evaluations, and admission decisions belong to the relevant private workspaces, not the public website.

Do not invent new accelerator processes or business rules. Implement only the requirements described in this document.

**2. Global Sitemap**

Build the following website structure:

**A. Public Website**

1.  Home

2.  About Us

3.  Programs

    - Program Details

4.  Services

5.  Resources & Content

6.  News & Blog

    - News & Blog Details

7.  Frequently Asked Questions (FAQ)

8.  Contact Us

**B. Authentication Pages**

9.  Login

10. Registration

11. Forgot Password

**C. Administrative Content Management**

The following functionality belongs to the future Admin Panel and must not be implemented as public-facing pages:

1.  News & Blog Management

    - Create and edit articles.

    - Manage categories.

    - Upload and manage images.

    - Publish and unpublish content.

2.  Public Content Management

    - Manage public resources.

    - Manage FAQ entries.

    - Manage program descriptions and public information.

    - Manage general website content where applicable.

3.  Brand & Appearance Settings

    - Global color palette management.

    - Typography management.

    - Logo and brand asset management.

    - Global appearance settings.

    - Preview and apply visual changes across the public website.

For now, structure the public website and its frontend so that its content and visual identity can later be connected to these admin-managed settings.

**3. Global Design and Development Requirements**

**3.1 Design Direction**

Use the established RADAR visual identity.

Design style:

- Minimal Corporate Dashboard / Minimal Enterprise Website.

- Modern, professional, clean, and structured.

- Formal but accessible.

- Generous whitespace.

- Clear visual hierarchy.

- Simple cards with rounded corners and subtle borders.

- Subtle shadows only when necessary.

- Consistent buttons, inputs, and navigation components.

- Lucide outline icons.

- Simple, readable typography.

- Avoid unnecessary gradients, decorative effects, excessive animations, and visual clutter.

**3.2 Brand Identity**

Use the existing RADAR logo assets.

There are four logo variants:

1.  Horizontal icon + wordmark + tagline.

2.  Vertical stacked icon + wordmark + tagline.

3.  Wordmark + tagline.

4.  Symbol only.

Use the appropriate variant according to the available space and context.

Do not recreate, distort, stretch, rotate, recolor, or change the proportions of the logo.

Do not invent new brand elements.

**3.3 Colors and Typography**

Use the following initial RADAR visual identity:

**Color palette**

- Primary: \#35BDD1

- Accent: \#FFA62F

- Dark: \#000000

- General Background: \#FAF9F6

These are the initial default values. They must also be editable through the future Brand & Appearance Settings section in the Admin Panel.

Do not introduce additional primary or accent colors without a clear design requirement.

Additional neutral colors may be used where necessary for borders, secondary surfaces, disabled states, and readable text, but they must remain consistent with the main palette.

**Typography**

- Use Vazirmatn as the initial primary font.

- Support configurable font family and font weights.

- Font settings must be centrally managed.

- Typography changes must apply consistently across the entire public website.

**3.4 Layout and Responsiveness**

- The entire website must use RTL layout.

- All navigation, icons, arrows, tables, forms, and interactive elements must respect RTL direction.

- The website must be responsive across desktop, tablet, and mobile.

- Use a consistent grid system.

- Maintain consistent spacing, typography, and component behavior across pages.

- Build reusable components instead of implementing every page independently.

**3.5 Technical Consistency**

- Use reusable components for the header, footer, navigation, buttons, cards, forms, and content sections.

- Use consistent routing and page structures.

- Avoid duplicating code.

- Keep the implementation modular and maintainable.

- Use realistic placeholder content only where actual organizational information has not yet been provided.

- Do not fabricate addresses, contact details, partner organizations, statistics, testimonials, or achievements.

- Make it easy to replace placeholder content later.

- Ensure all navigation links and buttons have meaningful destinations or actions.

- Do not create decorative controls that do nothing.

**3.6 Centralized Visual Identity Architecture**

The website's visual identity must be implemented through a centralized design-token system.

Use CSS variables, theme configuration, or an equivalent maintainable approach.

At minimum, centralize:

- Primary color.

- Accent color.

- Dark color.

- General background color.

- Additional neutral colors where needed.

- Font family.

- Available font weights.

- Heading typography.

- Body typography.

- Logo assets and variants.

- Other global appearance settings that affect multiple pages.

All public website components must consume these shared variables and settings.

Do not hardcode brand colors, font families, or other global visual settings independently inside individual pages or components.

The goal is to allow an administrator to change the visual identity from one centralized settings interface without manually editing individual pages.

The initial implementation must use the default visual identity specified in this document.

The future Admin Panel must be able to modify these values and apply them globally.

**10. Development Instructions to Claude Code**

Do not redesign the overall project architecture without a clear technical reason.

Do not independently add new pages, features, business processes, or roles.

If a required organizational detail is missing:

- Use a clearly identifiable placeholder.

- Keep the content easy to update.

- Do not invent a factual replacement.

If a requirement is technically ambiguous:

- Prefer the simplest implementation consistent with the documented business logic.

- Do not introduce unnecessary complexity.

Prioritize:

1.  Correct structure.

2.  Correct navigation.

3.  Consistent design.

4.  Responsive implementation.

5.  Maintainable code.

6.  Future integration readiness.

The final result must be a coherent website, not a collection of unrelated page mockups.

Implement the public website in a way that preserves the possibility of integrating it with the company's private workspace and the wider RADAR platform in subsequent development phases.

The visual identity must be centrally configurable. Do not build the website in a way that requires editing individual pages or components whenever the organization changes its brand colors, typography, or logo.

<span dir="rtl">  
</span>
