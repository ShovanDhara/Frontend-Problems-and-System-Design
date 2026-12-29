# Streaming Conversational Web Application - Pseudocode

## 1. Initial Request

```text
FUNCTION handle_initial_request(request):
    context = build_request_context(request)
    route = route_registry.resolve(request.url)

    IF route == null:
        RETURN not_found_document(context)

    response = start_streaming_response(context)
    response.write(render_critical_head(route, context))
    response.write(apply_theme_before_paint(context))
    response.write(render_application_shell(route, context))

    loaders = start_route_loaders(route, context)
    feature_payload = evaluate_feature_payload(context)
    response.write(embed_feature_payload(feature_payload))

    FOR boundary IN route.suspense_boundaries:
        data = await loaders.next_for(boundary)
        response.write(serialize_for_browser(data))
        response.write(render_boundary(boundary, data))

    response.end()
    RETURN response
```

## 2. Critical Boot

```text
FUNCTION boot_browser_application():
    apply_saved_theme_before_paint()
    critical_modules = load_entry_and_matched_route_modules()

    hydrate_application_shell(critical_modules)
    hydrate_composer(critical_modules)

    IF composer_is_interactive():
        mark_composer_interactive()
        schedule_deferred_startup_modules()
```

## 3. Deferred Startup

```text
FUNCTION defer_noncritical_startup():
    IF composer_touched_or_interactive():
        load_optional_composer_features()
        load_next_likely_route()
        load_noncritical_rich_renderers()
```

No startup module required for basic typing should remain behind a later network dependency.

## 4. Route and Data Loading

```text
FUNCTION start_route_loaders(route, context):
    pending = empty_pending_set()

    FOR loader IN route.loaders:
        pending.add(loader.load(context))

    RETURN pending
```

Loaders run concurrently rather than sequentially.

## 5. Browser Cache Replay

```text
FUNCTION replay_server_state(envelopes):
    cache = create_empty_query_cache()

    FOR envelope IN envelopes:
        cache.seed(
            operation=envelope.operation,
            variables=envelope.variables,
            payload=envelope.payload
        )

    RETURN cache
```

## 6. Anonymous Preparation

```text
FUNCTION prepare_anonymous_turn(request):
    identity = get_or_create_anonymous_identity(request)

    challenge = verify_browser_challenge(identity)
    sandbox_check = run_isolated_abuse_check(identity)
    rate_limit = check_anonymous_rate_limit(identity)

    IF challenge.failed:
        RETURN require_new_challenge

    IF sandbox_check.failed:
        RETURN deny

    IF rate_limit.exceeded:
        RETURN throttled

    requirements = create_chat_requirements(identity)
    RETURN prepared(requirements)
```

## 7. Submit Conversation

```text
FUNCTION submit_prompt(composer, prompt, context):
    prepared = prepare_anonymous_turn(context)
    IF prepared.failed:
        RETURN prepared.error

    request = create_conversation_request({
        prompt: prompt,
        conversation_id: composer.conversation_id,
        client_context: collect_safe_viewport_context()
    })

    stream = post_sse_request("/conversation", request)
    RETURN render_conversation_stream(stream)
```

## 8. Stream Rendering

```text
FUNCTION render_conversation_stream(stream):
    output = empty_answer()

    FOR event IN stream.events():
        SWITCH event.type:
            CASE "start":
                output.message_id = event.message_id
                output.state = streaming

            CASE "delta":
                output = append_delta(output, event.text)
                output.dom = render_incremental_markdown(output)
                preserve_scroll_and_focus(output)

            CASE "done":
                output.state = complete
                finalize_accessibility(output)
                RETURN output

            CASE "error":
                output.state = failed
                preserve_partial_output(output)
                RETURN output

    RETURN incomplete_stream(output)
```

## 9. Incremental Markdown

```text
FUNCTION render_incremental_markdown(answer):
    combined_text = answer.previous_text + answer.pending_delta
    parsed = parse_markdown_incrementally(combined_text)

    reconcile_dom(answer.dom, parsed)
    load_rich_renderers_if_needed(parsed)

    RETURN parsed
```

Rich renderer loading must not block text or basic markdown rendering.

## 10. Feature Payload

```text
FUNCTION evaluate_feature_payload(context):
    payload = {
        feature_gates: evaluate_feature_gates(context),
        dynamic_configs: evaluate_dynamic_configs(context),
        experiment_layers: evaluate_experiments(context),
        loading_strategy: select_loading_strategy(context)
    }

    validate_payload_schema(payload)
    return_bounded_payload(payload)
```

## 11. Route Chunk Selection

```text
FUNCTION select_startup_chunks(route, context):
    chunks = [
        critical_runtime,
        matched_route_entry,
        composer_core
    ]

    IF route.requires_feature:
        chunks.append(route.feature_chunks)

    RETURN only_required(chunks)
```

Nonessential route and rich-feature chunks are loaded later.

## 12. Failure Recovery

```text
FUNCTION recover_stream(stream_error, partial_answer):
    IF stream_error.retryable:
        preserve_partial_answer(partial_answer)
        retry_from_safe_boundary(partial_answer)
        RETURN

    mark_stream_failed(partial_answer)
    offer_manual_retry(partial_answer)
```

## 13. Performance Measurement

```text
FUNCTION record_performance(request, route):
    record({
        request_id: request.id,
        route_id: route.id,
        time_to_first_byte,
        html_start_timestamp,
        first_frame_timestamp,
        composer_interactive_timestamp,
        first_model_token_timestamp,
        stream_end_timestamp,
        core_web_vitals,
        abuse_check_latency,
        feature_payload_size
    })
```
