<!-- Source: Radar Acc Master Prompt V2 (general features added), split verbatim. Do not edit requirements here without recording the change in docs/decisions.md. -->

\# Global Platform Features — Implementation Guidelines

The following sections define global features that extend across multiple RADAR workspaces and platform modules.

For each global feature specification added below, you must:

1\. Treat the feature as a centralized platform capability, not an isolated feature belonging to a single workspace.

2\. Carefully review its requirements and identify all workspaces, modules, workflows, and user roles that need to interact with it.

3\. Implement all required interfaces, backend functionality, data structures, permissions, and integrations necessary for the feature to work correctly across the platform.

4\. Maintain consistency with the existing architecture, design system, database structure, and established workflows.

5\. Avoid duplicating functionality or creating independent implementations of the same feature across different workspaces.

6\. Respect role-based access control and ensure users can only access information and perform actions permitted by their responsibilities.

7\. Integrate with existing platform capabilities wherever applicable instead of creating parallel systems.

8\. Preserve existing functionality and avoid modifying unrelated modules or workflows.

9\. Consider future extensibility where explicitly required, but do not implement features marked as future requirements in the current version.

Each feature specification is authoritative for its own requirements and must be implemented in full. Do not treat it as a conceptual suggestion or merely a UI requirement.

The final implementation must provide a coherent, functional, and integrated platform-wide experience.

<span dir="rtl">  
</span>
