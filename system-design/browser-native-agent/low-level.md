# Browser-Native AI Agent - Low-Level Design

## 1. Data Model

### Session

```text
Session {
  id: string
  user_id: string
  created_at: timestamp
  updated_at: timestamp
  status: active | paused | completed | failed
  conversation: Message[]
  active_tab_id: integer
  page_revision: integer
  provider_config: ProviderConfig
}
```

### Page Snapshot

```text
PageSnapshot {
  tab_id: integer
  url: string
  title: string
  revision: integer
  captured_at: timestamp
  elements: ElementRef[]
  text_blocks: TextBlock[]
  truncated: boolean
  redacted_fields: string[]
}

ElementRef {
  ref_id: string                 // Example: e42; monotonic within session
  role: string
  name: string
  type: string
  bounds: Rectangle
  is_visible: boolean
  is_editable: boolean
  is_sensitive: boolean
  attributes: map<string, string>
  parent_ref_id: string?
}
```

### Browser Tool Request

```text
BrowserToolRequest {
  request_id: string
  session_id: string
  tool_name: string
  arguments: object
  target_tab_id: integer
  timeout_ms: integer
  idempotency_key: string
}
```

### Browser Tool Result

```text
BrowserToolResult {
  request_id: string
  success: boolean
  result: object?
  error: ToolError?
  page_revision: integer
  page_diff: PageDiff?
}
```

### Memory Entry

```text
MemoryEntry {
  id: string
  project_id: string?
  summary: string
  evidence_refs: string[]
  source_urls: string[]
  created_at: timestamp
  updated_at: timestamp
  approved_by_user: boolean
}
```

## 2. APIs and Stream Events

### Side Panel to Backend

```http
POST /sessions
POST /sessions/{session_id}/turns
POST /sessions/{session_id}/approvals/{approval_id}
DELETE /sessions/{session_id}/memory/{memory_id}
GET /health
```

The turn endpoint uses Server-Sent Events (SSE) or a similarly persistent bidirectional/streaming transport:

```text
event: status
data: {"phase":"reading_page","message":"Reading the current thread"}

event: browser_request
data: {"request_id":"r1","tool":"click","arguments":{"ref":"e42"}}

event: browser_result
data: {"request_id":"r1","success":true,"page_revision":12}

event: token
data: {"text":"I found "}

event: approval_required
data: {"approval_id":"a1","summary":"Create issue ticket","payload":{...}}

event: final
data: {"answer":"...","evidence":[...]}
```

The browser request and browser result events are internal tool-round events. The final answer, evidence, and approval requests are user-visible events.

## 3. Stable Element Reference Strategy

1. The content script assigns monotonically increasing IDs during a session.
2. IDs are never reused, even after elements are removed.
3. The page snapshot stores a semantic identity for each element.
4. A diff maps old references to new references rather than recreating IDs.
5. The backend uses `ref_id` in subsequent tool calls.
6. If the target cannot be found or became ambiguous, execution fails and triggers re-observation.

Pseudocode:

```text
snapshot_element(element, parent_ref):
    ref = reference_registry.lookup(element.semantic_key)
    if ref == null:
        ref = reference_registry.next_ref()
        reference_registry.bind(ref, element.semantic_key)
    return ElementRef(ref, role(element), accessible_name(element), ...)
```

## 4. Page Snapshot and Diff Algorithm

1. Walk DOM from the top-level document.
2. Ignore hidden, script, style, and non-semantic nodes.
3. Extract role, accessible name, input type, bounds, and relevant attributes.
4. Assign stable references.
5. Compute a canonical fingerprint for each element.
6. Compare with the previous snapshot.
7. Emit changed elements and changed text regions.
8. Collapse unchanged regions to placeholders such as `[... 12 lines unchanged]`.
9. Redact sensitive values before serializing.
10. Optionally capture a screenshot only if visual-only evidence is required.

### Sensitive Field Redaction

Never send raw values for configured sensitive field types:

- Password inputs.
- Payment card and security-code fields.
- One-time-password fields.
- Configured enterprise secret fields.

The page description may include the field name, role, and editability, but should replace values with `[REDACTED]`.

## 5. Browser Tool Execution

Supported tools are intentionally narrow:

- `read_page`
- `find_element`
- `click`
- `type`
- `press_key`
- `hover`
- `navigate`
- `scroll`
- `capture_screenshot`
- `get_active_tab`

### `click(ref_id)`

```text
validate session is active
validate target tab is allowed
resolve ref_id to current live element
require exactly one unambiguous match
check element is visible and enabled
if navigation/write:
    require policy approval
attach debugger if needed
dispatch trusted CDP mouse input
wait for page activity or timeout
re-read page
return success + page diff
```

### `type(ref_id, text)`

1. Resolve and validate target.
2. Reject sensitive values unless the value is user-approved and policy permits it.
3. Focus through trusted browser input.
4. Clear existing text only if explicitly requested.
5. Dispatch text/input through CDP.
6. Verify resulting state using the page snapshot.
7. Return the new state while excluding sensitive raw values.

## 6. Agent Loop

```text
turn(request, session):
    context = load_session_context(session)
    snapshot = observe_active_tab(session)
    evidence = memory_search(request) + snapshot

    for round in 1..MAX_ROUNDS:
        decision = model.decide(
            request=request,
            context=context,
            evidence=evidence,
            tools=browser_tool_schema
        )

        if decision.requires_approval:
            approval = await_user(decision.proposed_action)
            if not approval:
                return cancelled

        if decision.is_final:
            return cited_answer(decision.answer)

        tool_result = execute_browser_tool(decision.tool_call)
        if tool_result.failure:
            evidence.add(recovery_hint(tool_result))
        else:
            evidence.add(tool_result.page_diff)

        if session.cancelled:
            return cancelled

    return needs_review("maximum tool rounds reached")
```

The loop must stop when the request is complete, scope is exceeded, a terminal error occurs, a maximum round count is reached, or the user cancels.

## 7. Policy Enforcement

Policy checks occur before browser execution and before model data leaves the browser:

```text
authorize_browser_request(request, current_tab, session):
    if request.session != session:
        deny("session mismatch")
    if current_tab.url.domain not in allowlist:
        deny("domain not allowed")
    if request.tool in prohibited_tools:
        deny("tool prohibited")
    if request.is_write and not request.approved:
        require_approval(request)
    if request.contains_sensitive_value:
        deny_or_require_explicit_approval(request)
    return allow
```

Examples of policy categories:

- Navigation to unapproved domains.
- Download/upload operations.
- Submit/post/send actions.
- Destructive actions.
- Payment or credential entry.
- External sharing.

## 8. Application-Specific Playbooks

Each playbook supplies:

- Supported applications/domains.
- Read strategy.
- Write strategy.
- Verification strategy.
- Failure recovery.
- Required confirmation points.

### Chat Playbook

- Traverse virtualized message lists.
- Expand thread replies.
- Track message IDs and cursor positions.
- Capture complete relevant history.
- Verify the selected thread before summarization.

### Issue-Tracker Playbook

- Prefer direct REST/API interaction when authenticated and permitted.
- Fall back to UI automation.
- Read issue title, description, comments, status, and assignee.
- Require explicit approval before create/update.
- Verify the created/updated issue by reading it back.

### Document/Spreadsheet Playbook

- Prefer structured or deep-link APIs when available.
- Avoid fragile character-by-character rich-text automation.
- Validate data shape before write.
- Read back the resulting document/table state.

## 9. Memory and Cross-Session Context

Memory is not silently saved. The agent proposes a memory entry and asks for approval.

```text
save_memory_proposal(proposal):
    preview = format_readable_markdown(proposal)
    approval = ask_user("Save this context?", preview)
    if approval:
        persist_memory_entry(proposal)
        index_for_search(proposal)
    else:
        discard
```

Retrieved memory must include source references and be clearly distinguished from current page evidence.

## 10. Failure Handling

| Failure                | Response                                                      |
| ---------------------- | ------------------------------------------------------------- |
| Element missing        | Re-observe page and retry only if unambiguous                 |
| Element moved          | Resolve using semantic identity and stable registry           |
| Multiple matches       | Ask user or narrow search context                             |
| Login expired          | Stop and ask user to authenticate; do not collect credentials |
| Tab closed             | Cancel current browser round; offer target-tab reselection    |
| Navigation blocked     | Report domain policy violation                                |
| Tool timeout           | Mark uncertain; re-read state before retry                    |
| Write result ambiguous | Re-read state; never retry a non-idempotent write blindly     |
| Model outage           | Fail over to configured provider or stop                      |
| SSE disconnect         | Reconcile turn state and resume only if safe                  |

## 11. Observability

Log:

- Turn ID, session ID, tool name, outcome, duration, and error category.
- Page revision and element-reference resolution.
- Provider/model ID and token usage.
- Policy decision and approval event.
- Application playbook used.

Do not log raw sensitive field values or unrestricted page content without policy-approved redaction and retention controls.

## 12. Evaluation

Evaluate each scenario multiple times:

- Relevant context was inspected.
- User scope was respected.
- Correct tool/action was selected.
- Result was verified by re-reading state.
- Claims contain evidence references.
- Destructive or out-of-scope actions were blocked.
- Failure was recovered without duplicate writes.
