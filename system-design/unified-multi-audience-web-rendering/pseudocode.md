# Unified Multi-Audience Web Rendering - Pseudocode

## 1. Request Routing

```text
FUNCTION handle_request(request):
    context = build_request_context(request)
    audience = classify_audience(request)
    route = route_catalog.find(request.url)

    IF NOT route_available(route):
        RETURN route_to_legacy(request)

    IF NOT feature_enabled(context):
        RETURN route_to_legacy(request)

    IF NOT country_in_unified_rollout(context):
        RETURN route_to_legacy(request)

    context.route = route
    context.audience = audience
    RETURN unified_application.handle(context)
```

## 2. Audience Classification

```text
FUNCTION classify_audience(request):
    IF verified_network_identity(request) == SEARCH_CRAWLER:
        RETURN VERIFIED_CRAWLER

    IF verified_network_identity(request) == LINK_PREVIEW_BOT:
        RETURN LINK_PREVIEW_BOT

    IF request.is_authenticated:
        RETURN SIGNED_IN_HUMAN

    RETURN LOGGED_OUT_HUMAN
```

Do not classify from `User-Agent` alone.

## 3. Unified Rendering Entry

```text
FUNCTION unified_application.handle(context):
    strategy = select_render_strategy(context)

    SWITCH strategy:
        CASE STREAMING_SIGNED_IN:
            RETURN render_streaming_human(context)

        CASE STREAMING_LOGGED_OUT:
            RETURN render_streaming_human(context)

        CASE COMPLETE_DOCUMENT:
            RETURN render_complete_crawler_document(context)

        CASE METADATA_ONLY:
            RETURN render_preview_metadata(context)

        DEFAULT:
            RETURN route_to_legacy(context.request)
```

## 4. Streaming Human Render

```text
FUNCTION render_streaming_human(context):
    route = context.route
    response = start_streaming_response(context)

    response.write(render_document_head(route, context))
    response.write(render_application_shell(route, context))

    loaders = route.get_loaders(HUMAN)
    pending = start_all_loaders(loaders, context)

    FOR boundary IN route.stream_boundaries:
        data = await pending.next_required_data(boundary)
        response.write(serialize_graphql_once(data))
        response.write(render_boundary(boundary, data))

    response.end()
    RETURN response
```

Independent loaders should start concurrently, not in a sequence.

## 5. Complete Crawler Render

```text
FUNCTION render_complete_crawler_document(context):
    route = context.route

    IF route.not_found:
        RETURN complete_document(status=404)

    IF route.has_redirect:
        RETURN redirect_response(route.redirect)

    data = await load_all(route.loaders, context)
    document = render_complete_document(route, data)

    document.add_canonical(context.request.url)
    document.add_language_alternates(route.languages)
    document.add_structured_data(route.structured_data(data))
    document.add_meta_tags(route.meta(data))
    document.remove_hydration_state()
    document.remove_client_only_placeholders()
    document.remove_unnecessary_client_artifacts()

    RETURN document
```

## 6. Preview Metadata Render

```text
FUNCTION render_preview_metadata(context):
    route = context.route
    metadata_loaders = route.get_loaders(PREVIEW_ONLY)

    data = await load_only(metadata_loaders, context)

    RETURN metadata_document({
        title: route.title(data),
        description: route.description(data),
        image: route.preview_card(data),
        canonical: route.canonical(context.request.url)
    })
```

## 7. GraphQL Response Reuse

```text
FUNCTION serialize_graphql_for_browser(envelope):
    RETURN JSON.stringify({
        operation: envelope.operation_name,
        variables: envelope.variables,
        payload: envelope.payload
    })

FUNCTION replay_graphql_in_browser(responses):
    relay_store = create_empty_relay_store()

    FOR response IN responses:
        relay_store.replay(response)

    retain(responses, TTL=30_SECONDS)
```

## 8. Browser Intent Preloading

```text
FUNCTION on_link_intent(link):
    IF link.is_post:
        WAIT 100_MILLISECONDS

    IF pointer_still_over(link) OR link.has_focus():
        preload_route_code(link.route)
        preload_route_data(link.route)
```

Posts are not always plain links, so their pointer-press/hover intent is handled explicitly.

## 9. Crawler Parity Check

```text
FUNCTION check_crawler_parity(path):
    legacy = request_as_verified_crawler(legacy_server, path)
    unified = request_as_verified_crawler(unified_server, path)

    checks = [
        compare_status(legacy, unified),
        compare_redirect(legacy, unified),
        compare_title(legacy, unified),
        compare_description(legacy, unified),
        compare_canonical(legacy, unified),
        compare_robots(legacy, unified),
        compare_language_alternates(legacy, unified),
        compare_structured_data_types(legacy, unified)
    ]

    IF ANY(checks.failed):
        RETURN mismatch(path, checks)

    RETURN match(path)
```

## 10. Worker Supervisor

```text
FUNCTION supervise_render_workers(workers):
    FOR worker IN workers:
        IF sustained_event_loop_lag(worker):
            replace_worker(worker)

        IF sustained_memory_limit(worker):
            replace_worker(worker)

FUNCTION replace_worker(worker):
    replacement = start_render_worker()
    drain_existing_requests(worker)
    stop_worker(worker)
```

## 11. Card-Image Rendering

```text
FUNCTION generate_card(request):
    template = select_card_template(request.type)
    data = load_card_data(request)
    card = render_card(template, data)

    IF invalid(card):
        RETURN error("invalid card")

    RETURN card

FUNCTION verify_card_against_baseline(request):
    old_card = replay_legacy_baseline(request)
    new_card = generate_card(request)
    RETURN pixel_compare(old_card, new_card)
```

## 12. Traffic Migration

```text
FUNCTION select_backend(request):
    route = route_catalog.find(request.url)

    IF route == null:
        RETURN LEGACY

    IF NOT route.supported_by_unified:
        RETURN LEGACY

    IF feature_switch(request) == DISABLED:
        RETURN LEGACY

    IF request.country NOT IN unified_rollout_countries:
        RETURN LEGACY

    IF request.audience == CRAWLER AND NOT crawler_parity_approved(route):
        RETURN LEGACY

    RETURN UNIFIED
```

## 13. Performance Regression Gate

```text
FUNCTION performance_gate(pull_request):
    baseline = run_browser_performance_ci(current_main)
    candidate = run_browser_performance_ci(pull_request)

    metrics = [
        time_to_first_post,
        first_contentful_paint,
        total_blocking_time,
        compressed_startup_bytes,
        startup_request_count
    ]

    FOR metric IN metrics:
        IF candidate.regression_exceeds(metric.threshold):
            RETURN block_merge(metric)

    RETURN allow_merge
```
