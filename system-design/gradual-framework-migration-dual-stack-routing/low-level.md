# Gradual Framework Migration with Dual-Stack Routing - Low-Level Design

The example migration is from **Next.js** to **TanStack Start**.

## 1. Data Model

### Route

```text
Route {
  id: string
  pattern: string
  group_id: string
  migration_status: legacy | migrating | target | retired
  target_backend: legacy | target
  supported_audiences: string[]
  soft_navigation_targets: string[]
}
```

### Route Group

```text
RouteGroup {
  id: string
  routes: string[]
  rollout_percentage: integer
  feature_flag: string
  sticky: boolean
  external_rollout_active: boolean
}
```

### Request Assignment

```text
RequestAssignment {
  request_id: string
  route_id: string
  group_id: string
  selected_backend: legacy | target
  assignment_reason: rollout | sticky | override | fallback
  sticky_key: string
  timestamp: timestamp
}
```

### Migration Metric

```text
MigrationMetric {
  name: string
  measured_value: integer
  target_value: integer
  owner: string
  last_measured_at: timestamp
}
```

## 2. Shared Interfaces

### Router Adapter

```typescript
interface RouterAdapter {
  usePathname(): string;
  navigate(path: string, options?: NavigationOptions): void;
  preloadRoute(path: string): Promise<void>;
  isHardNavigation(target: string): boolean;
}
```

### Server Data Adapter

```typescript
interface ServerDataAdapter {
  loadRouteData(context: RequestContext): Promise<RouteData>;
  loadServerMetadata(context: RequestContext): Promise<Metadata>;
}
```

### Authentication Adapter

```typescript
interface AuthenticationAdapter {
  getSession(context: RequestContext): Promise<Session | null>;
  requireSession(context: RequestContext): Promise<Session>;
}
```

## 3. Routing Worker

The routing worker resolves a route and then assigns a backend:

```text
resolve_backend(request):
    route = route_registry.find(request.url)

    IF route == null:
        RETURN fallback_backend

    group = route_group_registry.find(route.group_id)

    IF deterministic_override_exists(request):
        RETURN override_backend

    IF sticky_assignment_exists(request, group):
        RETURN sticky_backend

    IF rollout_disabled(group):
        RETURN legacy

    backend = weighted_assignment(request.sticky_key, group.rollout_percentage)
    persist_assignment(request, group, backend)
    RETURN backend
```

The sticky key should be stable for a user/session and must not cause predictable all-or-nothing cohort behavior.

## 4. Route Registry

The registry should be generated from application route metadata:

- Route pattern.
- Framework implementation.
- Route group.
- Rollout state.
- Preview/internal availability.
- Soft-navigation targets.

Example publication flow:

```text
publish_route_registry(application_routes):
    normalize_patterns(application_routes)
    validate_duplicate_routes(application_routes)
    attach_rollout_metadata(application_routes)
    publish_to_proxy(application_routes)
    publish_to_frameworks(application_routes)
```

## 5. Framework Stickiness

```text
resolve_sticky_backend(request, group):
    assignment = assignment_store.lookup(
        sticky_key=request.sticky_key,
        group_id=group.id
    )

    IF assignment exists:
        RETURN assignment.backend

    IF request.is_new:
        backend = rollout_assignment(request, group)
        assignment_store.create(...)
        RETURN backend

    RETURN legacy
```

When a user moves within the same route group, the selected framework remains stable.

## 6. Deterministic Overrides

Internal test parameters specify a backend:

```text
apply_test_override(request):
    override = parse_internal_test_parameters(request)

    IF override == "legacy":
        RETURN legacy

    IF override == "target":
        RETURN target

    RETURN null
```

Overrides must be unavailable or tightly restricted in production public traffic.

## 7. Shared Code Policy

Shared code must not import framework or runtime APIs:

```text
validate_shared_import(file):
    FOR import IN file.imports:
        IF import in forbidden_framework_packages:
            RETURN violation(file, import)

        IF import starts_with("node:"):
            RETURN violation(file, import)

    RETURN compliant
```

Allowed shared code should use framework-neutral interfaces.

## 8. Framework Adapter Wiring

```text
// Shared code
import { usePathname } from "@platform/router";

// Legacy adapter
export { usePathname } from "legacy-framework/navigation";

// Target adapter
export function usePathname(): string {
  return targetRouter.useLocation().pathname;
}
```

Framework adapters expose the same interface and contain only integration mapping.

## 9. Migration Automation

### Migration Metric Script

```text
measure_migration_metric(repository):
    files = scan_product_feature_files(repository)
    legacy_api_usages = count(files, forbidden_legacy_imports)
    framework_specific_lines = count_framework_specific_code(files)

    RETURN {
        legacy_api_usages,
        framework_specific_lines,
        portable_percentage
    }
```

### Agent Batch Planner

```text
plan_migration_batch(metric, repository):
    subset = find_coherent_portable_subset(repository)
    IF subset.size > MAX_BATCH_SIZE:
        subset = split_by_feature(subset)
    RETURN bounded_change_set(subset)
```

## 10. Compatibility Review

For each merged change:

1. Determine whether it adds feature code.
2. Scan framework imports.
3. Check shared-code boundaries.
4. Verify adapters remain thin.
5. Run relevant tests.
6. Explain violations to the author.

Small fixes to existing code may be exempt to avoid migration friction.

## 11. Rollout State

```text
RolloutState {
  group_id: string
  percentage: integer
  stage: internal | external_limited | external_full | complete
  error_rate_threshold: number
  latency_threshold_ms: integer
  rollback_backend: legacy
  last_advanced_at: timestamp
}
```

Only one external rollout should advance at a time.

## 12. Performance and Memory Controls

Before target-framework rollout:

- Measure baseline memory.
- Measure startup bundle bytes.
- Measure response times and Web Vitals.
- Compare with legacy implementation.
- Measure server bundle for browser-only code.

Runtime memory improvements include:

- Lazy parsing large static JSON.
- Excluding unused API fields.
- Removing browser-only modules from server bundles.
- Avoiding module-level large objects.
- Measuring Unicode/string memory characteristics.
- Reducing runtime bundle and static payload size.

## 13. Incident and Rollback

```text
rollback_route_group(group, reason):
    disable_target_rollout(group)
    set_backend(group, legacy)
    invalidate_cached_assignments(group)
    alert_owners(group, reason)
    record_rollback(group, reason)
```

A rollback should not require application redeployment.

## 14. Observability

Log and aggregate:

- Route group.
- Selected backend.
- Assignment reason.
- Response time.
- Error category.
- Framework-specific bundle size.
- Worker memory.
- Core Web Vitals.
- Rollback events.
- Hard-navigation count.

Avoid recording credentials, tokens, or private user content in routing traces.
