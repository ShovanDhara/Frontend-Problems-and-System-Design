# Streaming Conversational Web Application - Low-Level Design

## 1. Request and Route Models

### Request Context

```text
RequestContext {
  request_id: string
  url: URL
  route_id: string
  authenticated: boolean
  anonymous_id: string?
  locale: string
  region: string
  feature_payload: FeaturePayload
  experiment_assignments: map<string, string>
}
```

### Route Definition

```text
RouteDefinition {
  id: string
  pattern: string
  loaders: RouteLoader[]
  shell_component: Component
  suspense_boundaries: Boundary[]
  client_entry: string
  css_chunks: string[]
  js_chunks: string[]
}
```

### Feature Payload

```text
FeaturePayload {
  feature_gates: map<string, boolean>
  dynamic_configs: map<string, object>
  experiment_layers: map<string, object>
  loading_strategy: LoadingStrategy
}
```

## 2. Server Response

The initial response contains:

- Critical inline theme script.
- Critical CSS.
- Server-rendered shell.
- Route loader data.
- Feature payload.
- Preload hints for critical chunks.
- Streaming Suspense boundaries.

HTML and loader data may use separate streams while being delivered in the same response lifecycle.

## 3. Streaming Server Render

```text
render_request(context):
    response = create_stream(context)
    route = route_registry.resolve(context.url)

    response.write(render_head(route, context))
    response.write(render_theme_bootstrap(context))
    response.write(render_shell(route, context))

    pending = start_route_loaders(route, context)

    FOR boundary IN route.suspense_boundaries:
        data = await pending.next_for(boundary)
        response.write(serialize_loader_data(data))
        response.write(render_boundary(boundary, data))

    response.end()
```

Critical shell HTML should be flushed before slower route data completes.

## 4. Server-to-Browser State Replay

Server-fetched data is serialized once and replayed into the browser cache:

```text
ServerDataEnvelope {
  request_id: string
  operation: string
  variables: object
  payload: object
  fetched_at: timestamp
}
```

Browser:

```text
replay_server_state(envelopes):
    cache = create_empty_query_cache()

    FOR envelope IN envelopes:
        cache.seed(envelope.operation, envelope.variables, envelope.payload)

    RETURN cache
```

The browser should not immediately refetch server-fetched data unless it is stale or invalidated.

## 5. Critical Boot Sequence

Startup should prioritize the composer:

1. Parse critical HTML.
2. Apply theme before first paint.
3. Load critical route entry and React runtime.
4. Hydrate shell and composer.
5. Mark composer interactive.
6. Defer remaining startup imports.
7. Load rich editor and optional features on demand.

```text
boot_application():
    apply_theme_before_paint()
    critical = load_critical_entry_modules()
    hydrate_shell(critical)
    hydrate_composer(critical)

    mark_composer_interactive()
    schedule_deferred_modules()
```

## 6. Route Chunk Strategy

- Module-preload only critical entry/runtime/matched-route modules.
- Load route chunks after matched-route hydration or user intent.
- Split rich features such as code editing, math, canvas, and dialogs.
- Keep a slim conversation entry for first-time visitors.
- Split CSS per route/component.
- Avoid nonessential third-party origins.

## 7. CSS Strategy

- Inline critical CSS or ensure it is render-blocking.
- Use semantic design-token variables.
- Apply theme variables before paint.
- Serve route-sized CSS chunks.
- Load feature CSS only with its feature.
- Prefer system fonts for interface text.
- Download optional brand or math fonts only when required.

## 8. Composer Lifecycle

```text
composer_boot():
    static_placeholder = render_server_placeholder()
    static_placeholder.visible = true

    rich_editor = await load_rich_editor_when_required()
    hydrate_over(static_placeholder, rich_editor)

    IF composer_interactive:
        mark_first_interaction_ready()
        schedule_noncritical_composer_features()
```

The server placeholder must remain visually stable while the rich editor hydrates.

## 9. Conversation Stream

### Request

```http
POST /conversation
Content-Type: application/json
Accept: text/event-stream
```

### Response

```text
event: start
data: {"conversation_id":"...","message_id":"..."}

event: delta
data: {"text":"partial markdown"}

event: done
data: {"message_id":"...","usage":{...}}
```

Client state machine:

```text
ConversationState {
  idle
  preparing
  streaming
  cancelling
  complete
  failed
}
```

## 10. Streaming Markdown Rendering

Incremental rendering must tolerate incomplete syntax:

```text
render_delta(previous_output, delta):
    combined = append(previous_output, delta)
    parsed = incremental_markdown_parser(combined)
    reconcile_dom(previous_output.dom, parsed)
    preserve_scroll(previous_output.scroll_state)
    preserve_input_focus()
    RETURN parsed
```

Rich renderers are loaded only when detected:

- Code editor.
- Math renderer.
- Chart or map.
- Canvas-specific widgets.
- Embedded media.

## 11. Anonymous and Abuse Flow

```text
prepare_anonymous_request(request):
    identity = get_or_create_anonymous_identity(request)
    challenge = verify_or_create_browser_challenge(identity)
    sandbox_checks = run_isolated_abuse_sdk(identity)
    rate_limit = check_anonymous_rate_limit(identity)

    IF challenge.failed OR sandbox_checks.failed:
        RETURN denied

    IF rate_limit.exceeded:
        RETURN throttled

    RETURN prepared_requirements
```

The final conversation request verifies requirements again and applies server-side enforcement.

## 12. Feature Flag Payload

Flags are evaluated before initial HTML:

```text
build_feature_payload(context):
    payload = {
        feature_gates: evaluate_gates(context),
        dynamic_configs: evaluate_configs(context),
        experiments: evaluate_experiments(context),
        loading_strategy: select_loading_strategy(context)
    }

    RETURN bounded_and_validated(payload)
```

Avoid readable flag names when exposing unreleased product details is a risk.

## 13. Observability

Record:

- Request ID and route.
- Anonymous/authenticated mode.
- TTFB and HTML-stream duration.
- Composer interactive timestamp.
- First SSE token latency.
- Stream duration and disconnect reason.
- Abuse challenge outcome.
- Feature assignment.
- JS/CSS chunk load failures.
- Client hydration errors.
- Core Web Vitals.

Do not log raw prompts, private conversation content, or auth credentials in normal performance traces.

## 14. Failure Handling

| Failure                            | Response                                    |
| ---------------------------------- | ------------------------------------------- |
| Slow route loader                  | Stream shell; render boundary fallback      |
| Hydration mismatch                 | Log; reconcile or replace affected boundary |
| Missing critical chunk             | Retry bounded; show recoverable error       |
| Abuse challenge failure            | Explain retry; do not submit prompt         |
| SSE disconnect                     | Preserve partial answer; offer retry/resume |
| Model error                        | Return stream error and preserve draft      |
| Feature payload invalid            | Use safe defaults; record schema error      |
| Optional rich renderer unavailable | Render accessible plain/markdown fallback   |
