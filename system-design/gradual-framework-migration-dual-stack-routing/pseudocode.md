# Gradual Framework Migration with Dual-Stack Routing - Pseudocode

The example migration is from **Next.js** to **TanStack Start**.

## 1. Routing Request

```text
FUNCTION handle_request(request):
    route = route_registry.find(request.url)

    IF route == null:
        RETURN serve_fallback(request)

    group = route_group_registry.get(route.group_id)

    backend = resolve_backend(request, route, group)
    record_assignment(request, route, group, backend)

    IF backend == LEGACY:
        RETURN legacy_application.handle(request)

    RETURN target_application.handle(request)
```

## 2. Backend Selection

```text
FUNCTION resolve_backend(request, route, group):
    override = read_deterministic_test_override(request)
    IF override != null:
        RETURN override

    IF sticky_assignment_exists(request, group):
        RETURN get_sticky_backend(request, group)

    IF NOT group.rollout_enabled:
        RETURN LEGACY

    backend = weighted_assignment(
        sticky_key=request.sticky_key,
        percentage=group.rollout_percentage
    )

    save_sticky_assignment(request, group, backend)
    RETURN backend
```

## 3. Route Registry Publication

```text
FUNCTION publish_route_registry(application_routes):
    normalized = normalize_route_patterns(application_routes)
    validate_no_duplicate_patterns(normalized)
    validate_route_groups(normalized)

    registry = attach_feature_and_rollout_metadata(normalized)
    proxy.publish(registry)
    both_frameworks.publish(registry)
```

## 4. Shared Code Enforcement

```text
FUNCTION validate_shared_code(file):
    FOR import IN file.imports:
        IF import.module IN forbidden_framework_modules:
            RETURN violation(
                file=file,
                reason="shared code depends on framework"
            )

        IF import.module starts_with("node:"):
            RETURN violation(
                file=file,
                reason="shared code depends on runtime"
            )

    RETURN compliant
```

## 5. Platform Adapter

```text
FUNCTION use_pathname():
    RETURN platform_router_adapter.use_pathname()
```

The adapter implementation differs per framework, but shared code uses one interface.

## 6. Navigation Classification

```text
FUNCTION classify_navigation(current_route, target_route):
    IF current_route.backend != target_route.backend:
        RETURN HARD_NAVIGATION

    IF target_route in current_route.preloadable_targets:
        RETURN SOFT_NAVIGATION_WITH_PRELOAD

    RETURN SOFT_NAVIGATION
```

## 7. Migration Batch Planning

```text
FUNCTION plan_migration_batch(repository, metric):
    candidates = find_coherent_features_without_migration(metric)

    IF candidates.size > MAX_BATCH_SIZE:
        candidates = split_by_feature_boundary(candidates)

    FOR candidate IN candidates:
        ensure_shared_code_boundary(candidate)
        ensure_adapter_requirements(candidate)

    RETURN candidates
```

## 8. Migration Review Automation

```text
FUNCTION review_migration_change(pull_request):
    IF NOT is_feature_or_large_change(pull_request):
        RETURN exempt

    violations = scan_for_framework_coupling(pull_request)

    IF violations.not_empty:
        RETURN block_with_actionable_guidance(violations)

    IF relevant_tests_failed(pull_request):
        RETURN block

    RETURN approved
```

## 9. Rollout

```text
FUNCTION roll_out_route_group(group):
    IF external_rollout_active():
        RETURN queued(group)

    internal_pass = run_internal_validation(group)
    IF NOT internal_pass:
        RETURN blocked

    FOR percentage IN [1, 5, 10, 25, 50, 100]:
        update_rollout_percentage(group, percentage)
        wait_for_observation_window(group)

        IF error_or_latency_regression(group):
            rollback_route_group(group)
            RETURN failed

    mark_group_complete(group)
    RETURN completed
```

Only one external rollout advances at a time.

## 10. Memory Regression Check

```text
FUNCTION validate_runtime_memory(application, route_group):
    baseline = measure_worker_memory(baseline_build)
    candidate = measure_worker_memory(candidate_build)

    IF candidate.memory_limit_risk:
        RETURN block

    IF candidate.heap_growth_unbounded:
        RETURN block

    IF candidate.large_static_json_at_module_scope:
        RETURN require_lazy_or_request_scope_parse

    IF candidate.server_bundle_contains_browser_only_code:
        RETURN require_server_exclusion

    RETURN approved
```

## 11. Rollback

```text
FUNCTION rollback_route_group(group, reason):
    set_route_group_backend(group, LEGACY)
    disable_target_rollout(group)
    invalidate_sticky_assignments(group)
    alert_owners(group, reason)
    record_rollback(group, reason)
```

## 12. Performance Gate

```text
FUNCTION performance_gate(change):
    synthetic_before = run_synthetic_metrics(baseline)
    synthetic_after = run_synthetic_metrics(change)

    real_user_before = query_real_user_metrics(window)
    real_user_after = query_real_user_metrics(window)

    IF synthetic_after.regression_exceeds_threshold:
        RETURN block

    IF real_user_after.error_or_latency_regression:
        RETURN rollback_or_block

    RETURN allow
```

## 13. Migration Completion

```text
FUNCTION complete_migration(route_group):
    IF NOT all_routes_verified(route_group):
        RETURN blocked

    IF NOT performance_thresholds_met(route_group):
        RETURN blocked

    IF NOT rollback_tested(route_group):
        RETURN blocked

    set_rollout_percentage(route_group, 100)
    mark_route_group_migrated(route_group)
    retire_legacy_route_handlers(route_group)
```
