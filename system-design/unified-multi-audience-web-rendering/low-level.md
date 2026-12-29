# Unified Multi-Audience Web Rendering - Low-Level Design

## 1. Core Data Model

### Request Context

```text
RequestContext {
  request_id: string
  url: URL
  route_id: string
  audience: human | verified_crawler | preview_bot | unverified
  authenticated: boolean
  country: string
  feature_flags: map<string, boolean>
  rollout_variant: legacy | unified
  client_entry: logged_out | signed_in
}
```

### Route Definition

```text
RouteDefinition {
  route_id: string
  pattern: string
  loaders: Loader[]
  component: ReactComponent
  seo_component: ReactComponent
  render_mode: streaming | complete | metadata_only
  legacy_fallback: boolean
  required_feature_flags: string[]
}
```

### GraphQL Response Envelope

```text
GraphQLResponseEnvelope {
  request_id: string
  operation_name: string
  variables: object
  payload: object
  fetched_at: timestamp
  serialized_order: integer
}
```

### Crawler Parity Record

```text
CrawlerParityRecord {
  path: string
  old_status: integer
  new_status: integer
  redirect: string?
  title: string?
  description: string?
  canonical: string?
  robots: string?
  language_alternates: string[]
  structured_data_types: string[]
  result: match | mismatch
}
```

## 2. API and Route Interfaces

### Internal Route Contract

```text
GET /{route}
  - Edge determines audience and rollout variant.
  - Unified server resolves route.
  - Route loader requests required data.
  - Response adapter emits audience-specific HTML.
```

### Route Loader Interface

```typescript
interface RouteLoader {
  routeId: string;
  load(context: RequestContext): Promise<GraphQLEnvelope[]>;
  requiredFor(audience: Audience): boolean;
}
```

### Renderer Interface

```typescript
interface Renderer {
  render(context: RequestContext, data: GraphQLEnvelope[]): AsyncStream<string>;
}
```

## 3. Edge Routing

```text
resolve_backend(request):
    audience = classify_audience(request)
    route = route_catalog.match(request.url)

    IF route not exists:
        RETURN legacy

    IF rollout_feature_disabled(request, route):
        RETURN legacy

    IF request.country not in rollout_countries:
        RETURN legacy

    IF route.required_data unavailable:
        RETURN legacy

    RETURN unified
```

Audience verification should use verified network/IP signals rather than trusting a spoofable `User-Agent` header.

## 4. Rendering Selection

```text
select_render_strategy(request_context):
    IF is_verified_search_crawler(context):
        RETURN COMPLETE_DOCUMENT

    IF is_link_preview_bot(context):
        RETURN METADATA_ONLY

    IF context.authenticated:
        RETURN STREAMING_SIGNED_IN

    RETURN STREAMING_LOGGED_OUT
```

## 5. Streaming Human Response

1. Resolve route and user context.
2. Start independent GraphQL loaders.
3. Render page shell immediately.
4. Stream HTML boundaries as data resolves.
5. Emit each server GraphQL response once.
6. Continue rendering other boundaries.
7. Browser parses GraphQL responses and replays them into Relay.
8. Hydrate shell and boundaries independently.

Pseudocode:

```text
render_human(request):
    context = build_context(request)
    route = resolve_route(context)
    loaders = route.loaders.for_audience(HUMAN)

    response = start_stream(context)
    response.write(render_shell(route, context))

    async_request_set = start_all(loaders)
    FOR boundary in route.streaming_boundaries:
        data = await relevant_data(async_request_set)
        response.write(serialize_graphql_response_once(data))
        response.write(render_boundary(boundary, data))

    response.end()
```

## 6. Crawler Response

Crawler output waits for all route data and all Suspense boundaries:

```text
render_crawler(request):
    context = build_context(request)
    route = resolve_route(context)

    IF route.not_found:
        RETURN status(404, complete_error_document)

    IF route.redirect:
        RETURN status(redirect_status, redirect_target)

    data = await all(route.loaders)
    document = render_complete_document(route, data)
    document.include_canonical()
    document.include_language_alternates()
    document.include_structured_data()
    document.include_meta_tags()
    document.remove_client_only_state()
    document.remove_hydration_placeholders()

    RETURN document
```

Crawler output should stay under relevant crawler size limits. Remove duplicated structured-data values and client-only artifacts.

## 7. Link-Preview Response

```text
render_preview(request):
    route = resolve_route(request)
    required = route.preview_metadata_loaders
    data = await load_only(required)

    response = {
        title: build_title(route, data),
        description: build_description(route, data),
        image: build_card_image_url(route, data),
        canonical: build_canonical(route),
        language: build_language(route)
    }

    RETURN metadata_only_document(response)
```

The preview path must not load timeline or conversation bodies that are irrelevant to metadata.

## 8. GraphQL Response Reuse

The browser should receive server-fetched GraphQL data once:

```text
serialize_for_browser(envelopes):
    output = []
    FOR envelope in envelopes:
        output.append({
            operation: envelope.operation_name,
            variables: envelope.variables,
            payload: envelope.payload
        })
    RETURN JSON.stringify(output)
```

The browser replay algorithm:

```text
replay_server_responses(responses):
    store = RelayStore.empty()

    FOR response in responses:
        store.replay(response)

    retain_in_memory(response, TTL=30 seconds)
```

If a component requests data already replayed, it reuses the store rather than issuing an immediate request.

## 9. URL and SEO Policy

Shared route behavior must cover:

- Trailing punctuation cleanup.
- Language parameter normalization.
- Intent-link wrappers.
- Aliases and redirects.
- Canonical URLs.
- Robots tags.
- Social-card metadata.
- Structured data.
- Real 404 status codes.

Parity test:

```text
compare_crawler_responses(legacy, unified, path):
    compare_status
    compare_redirect
    compare_title
    compare_description
    compare_canonical
    compare_robots
    compare_language_alternates
    compare_structured_data_types
    compare_required_metadata_fields
```

## 10. Browser Startup Optimization

### Startup Chunk Strategy

Build startup modules into stable groups:

- Shared/runtime dependencies.
- Application code.
- Chunk manifest/naming code.

Avoid a large number of individually requested startup modules. Lazy-loaded chunks remain lazy.

### Stylesheet-First JavaScript

```text
on_stylesheet_loaded():
    load_entry_script()
    load_preloaded_chunks_required_by_server_html()
```

The trade-off is later script startup in exchange for improved first paint.

### Entry Points

- `logged_out_entry`
- `signed_in_entry`

Each entry imports only code required for that audience.

## 11. Worker Isolation

```text
worker_supervisor:
    FOR each rendering_worker:
        monitor event_loop_lag
        monitor memory_usage
        monitor active_request_count

        IF worker_exceeds_sustained_limit:
            replacement = start_worker()
            drain(worker)
            stop(worker)
```

The supervisor replaces a worker only after a sustained threshold, avoiding churn from transient spikes.

## 12. Card-Image Service

The Rust card-image service accepts the same route families as the legacy renderer:

- Post cards.
- Media previews.
- Subscription cards.
- Cashtag charts.
- Transaction cards.

Validation:

```text
generate_card(request):
    card = render_card(request)
    validate_dimensions(card)
    validate_format(card)
    RETURN card

verify_legacy_parity(request):
    old = replay_legacy_baseline(request)
    new = generate_card(request)
    RETURN pixel_compare(old, new)
```

## 13. Rollout State

```text
RolloutState {
  route_id: string
  country: string
  audience: human | crawler | preview
  new_app_percentage: integer
  feature_switch: enabled | disabled
  fallback_backend: legacy
  last_updated_at: timestamp
}
```

Feature switches should change routing without redeploying application code.

## 14. Monitoring

Record:

- Request audience and selected backend.
- Route and rollout variant.
- Time to first byte.
- Stream duration and errors.
- GraphQL operation count and duration.
- Worker event-loop delay.
- Worker memory.
- Client Core Web Vitals.
- Crawler parity mismatch.
- Rollback count.
- Legacy/new app request ratio.

Redact or avoid recording sensitive user/session data in performance traces.
