# Gradual Framework Migration with Dual-Stack Routing - High-Level Architecture

## 1. Problem

A large web application must migrate from one frontend/server framework to another without a disruptive big-bang rewrite. The migration must preserve availability while route groups, shared code, adapters, hosting, and observability are moved incrementally.

In this architecture example, the legacy framework is **Next.js** and the target framework is **TanStack Start**. The framework names are included only to clarify the migration scenario.

The architecture must handle:

- A growing codebase while migration work proceeds.
- Both old and new frameworks serving live traffic.
- Route-by-route migration and rollback.
- Framework-specific hard navigations.
- Shared business logic across both frameworks.
- Deterministic testing under feature-based routing.
- Memory, bundle, and runtime constraints in the target platform.
- AI-assisted bulk migration with human review and automated guardrails.

## 2. Goals and Non-Goals

### Goals

- Run old and new implementations in parallel.
- Route each route group to exactly one framework.
- Migrate in coherent journey-based groups.
- Roll out gradually and roll back quickly.
- Preserve framework-agnostic product behavior.
- Keep framework-specific adapters thin.
- Keep routing and feature state deterministic for tests.
- Measure performance for both synthetic and real traffic.
- Prevent new framework-coupled code from expanding.
- Support AI-assisted migration with review and policy automation.

### Non-Goals

- A full feature-parity gate before traffic moves.
- One-time atomic cutover for every route.
- Cross-framework soft navigation for every transition.
- Sharing every framework runtime API.
- Eliminating framework differences for all future features.

## 3. Architecture Overview

```mermaid
flowchart LR
    U[User] --> Edge[Routing / Proxy Worker]

    Edge -->|Route group + rollout policy| Old[Legacy: Next.js]
    Edge -->|Route group + rollout policy| New[Target: TanStack Start]

    subgraph Shared["Framework-Agnostic Core"]
        Domain[Domain and UI Logic]
        Routes[Route Registry]
        Components[Portable Components]
        Policies[Compatibility Policies]
    end

    Old --> Adapters1[Legacy Platform Adapters]
    New --> Adapters2[Target Platform Adapters]
    Adapters1 --> Shared
    Adapters2 --> Shared

    Shared --> Tests[Parity / Smoke / E2E Tests]
    Shared --> Metrics[Performance and Error Metrics]
    Edge --> Metrics
```

The system uses a routing layer in front of both implementations. Each route group has an assigned implementation for a user/session and rollout policy. Both implementations consume a shared, framework-agnostic core and thin platform adapters.

## 4. Major Components

### 4.1 Routing/Proxy Worker

- Resolves route group and target framework.
- Applies rollout percentage and deterministic test overrides.
- Preserves framework stickiness within journey groups.
- Handles preview/internal environments.
- Performs fast rollback.
- Records selected implementation, route, and outcome.

### 4.2 Legacy (Next.js) and Target (TanStack Start) Applications

Both applications remain deployable and independently testable:

- They expose compatible route behavior.
- They share route and feature metadata.
- They are independently monitored.
- They can be switched without rebuilding the whole system.

### 4.3 Shared Framework-Agnostic Core

Contains most product behavior:

- Domain logic.
- Portable components.
- Route definitions and URL utilities.
- Shared state and validation.
- Shared test helpers.
- Common observability hooks.

Framework-specific APIs are kept outside this core.

### 4.4 Platform Adapters

Adapters map common interfaces to framework-specific APIs:

- Router/navigation.
- Server-side data loading.
- Authentication.
- Internationalization.
- Asset/image handling.
- Framework instrumentation.

Each framework implements the same adapter interface.

### 4.5 Route Registry

A central registry supplies:

- Route-to-framework mapping.
- Route-group membership.
- Migration status.
- Feature/rollout metadata.
- Soft-versus-hard navigation behavior.

Both frameworks consume the registry to keep behavior aligned.

### 4.6 Compatibility and Portability Guardrails

- Static import policy forbids framework imports in shared code.
- Lint rules enforce portable APIs and runtime boundaries.
- Automated checks flag new framework-coupled feature code.
- Framework-specific code is limited to a thin integration layer.

### 4.7 Migration Metrics and Agent Automation

- Deterministic scripts measure migration progress.
- Agents identify coherent migration batches.
- Agents implement repeated migration work.
- Automated review checks portability and compatibility.
- Human owners review behavior and production evidence.

## 5. Migration Strategy

```mermaid
flowchart TD
    Discover[Inventory routes and dependencies] --> Group[Create journey-based route groups]
    Group --> Extract[Extract shared framework-agnostic code]
    Extract --> Adapter[Create platform adapter interfaces]
    Adapter --> Port[Port route group]
    Port --> Verify[Parity, smoke, E2E verification]
    Verify --> Internal[Internal rollout]
    Internal --> Limited[Limited external rollout]
    Limited --> Expand[Incremental percentage rollout]
    Expand --> Complete[100% target framework]
    Complete --> Remove[Retire Next.js legacy app]
```

1. Inventory routes, framework APIs, and dependencies.
2. Group routes according to typical user journeys.
3. Extract shared logic and portable UI.
4. Introduce framework adapters.
5. Migrate coherent route groups.
6. Run parity and smoke tests.
7. Roll out internally, then externally.
8. Expand traffic gradually.
9. Retire the old implementation only after complete verification.

## 6. Route-Group Rollout

- One external rollout is active at a time.
- Internal testing precedes external rollout.
- Traffic begins at low percentages.
- Rollout expands after error/performance thresholds remain healthy.
- Route-group stickiness prevents repeated framework switching.
- Rollback returns the affected route group to the legacy implementation.

## 7. Navigation Behavior

Changing frameworks requires a hard document navigation and a new resource set. Navigations within one framework can use soft navigation and retain resources.

The route registry determines whether a transition is:

- Soft navigation within the selected framework.
- Hard navigation across frameworks.
- A same-framework transition that can preload route code/data.

Cross-framework navigation should be rare and visually smoothed where possible.

## 8. Deterministic Testing

Randomized feature flags are unsuitable for reproducible tests.

Tests override framework selection using internal, non-production parameters. The routing worker resolves the requested implementation explicitly, allowing:

- Old/new parity tests.
- Route-group smoke tests.
- Migration regression tests.
- Preview and internal environment verification.

## 9. Reliability and Failure Handling

- Fast rollback is mandatory for every route group.
- Error-rate and response-time monitoring drive rollout.
- Memory limits and bundle size are treated as first-class constraints.
- Worker/process isolation prevents one bad request from affecting all traffic.
- Static data is parsed lazily or in request scope where appropriate.
- Server bundles exclude browser-only modules.
- Memory use is measured before rollout and after major changes.

## 10. Observability

Monitor both implementations by:

- Route group.
- Framework selection.
- Response time and TTFB.
- Error rate.
- Core Web Vitals.
- Bundle and startup bytes.
- Worker memory.
- Hard-navigation count.
- Rollback event.

Synthetic and real-user metrics should both inform rollout decisions.

## 11. Key Trade-offs

| Decision                       | Benefit                                | Cost/Risk                                       |
| ------------------------------ | -------------------------------------- | ----------------------------------------------- |
| Dual-stack routing             | Incremental migration and rollback     | Temporary duplicate infrastructure and behavior |
| Journey-based route groups     | Fewer disruptive framework switches    | Larger, more coupled migration units            |
| Shared framework-agnostic core | Less duplicated migration work         | Requires strict boundaries and linting          |
| Thin platform adapters         | Isolate framework APIs                 | Adapter maintenance and interface constraints   |
| Gradual rollout                | Strong safety and feedback             | Longer migration and ongoing dual operation     |
| AI-assisted migration          | High throughput for repetitive changes | Requires automated checks and human review      |

## 12. Evaluation

- Route migration percentage.
- Framework-specific code percentage.
- Parity tests passed.
- Rollback tested.
- Error-rate delta.
- Response-time and Web Vitals delta.
- Hard-navigation frequency.
- Startup bundle and memory delta.
- Production incidents attributable to migration.
