# Browser-Native AI Agent - High-Level Architecture

## 1. Problem

Knowledge work is distributed across browser tabs and applications. A request often requires reading context from one authenticated application and performing an action in another. Copying text manually is slow, error-prone, and loses provenance.

The system must:

- Operate in the user's existing authenticated browser.
- Read structured page information without requiring users to recreate sessions.
- Perform browser actions while keeping the user in control.
- Handle sensitive enterprise data safely.
- Support multiple models and agent frameworks.
- Keep context across sessions and make retained memory inspectable.
- Support application-specific workflows that generic UI automation cannot reliably handle.

## 2. Goals and Non-Goals

### Goals

- Cross-tool browser workflows from a single side-panel request.
- Semantic page observation using an accessibility-oriented DOM snapshot.
- Stable element references and incremental page diffs.
- Trusted input through Chrome DevTools Protocol (CDP).
- Streaming, human-visible agent progress.
- Human review before consequential writes.
- Local session persistence and user-controlled memory.
- Model-provider independence and failover.
- Domain scoping, redaction, and explicit security boundaries.
- Application-specific playbooks for difficult enterprise tools.

### Non-Goals

- General-purpose remote computer control.
- Treating arbitrary web content as trusted instructions.
- Replacing every product API with UI automation.
- Autonomous submission of consequential actions without approval.
- A browser-wide unrestricted network proxy.

## 3. Architecture Overview

```mermaid
flowchart LR
    U[User] --> SP[Chrome Side Panel]

    subgraph Browser["Browser Layer"]
        SP --> SW[Extension Service Worker]
        SW --> CS[Content Script / DOM Walker]
        SW --> CDP[Debugger/CDP Input]
        CS --> SNAP[Semantic Snapshot + Stable Refs]
        SW --> HITL[Action/Decision Transparency]
    end

    subgraph Local["Reasoning Layer on User Machine"]
        API[FastAPI Backend]
        ORCH[Agent Orchestrator]
        MODEL[Model Gateway]
        POLICY[Policy / Approval Engine]
        MEMORY[Local Session & Memory Store]
        PLAY[Application Playbooks]
    end

    SP <-->|Single SSE stream| API
    API --> ORCH
    ORCH --> POLICY
    ORCH --> MODEL
    ORCH --> PLAY
    ORCH <--> MEMORY
    SW <-->|Tool request/result over stream| ORCH
    MODEL -->|Approved enterprise endpoint| PROVIDER[Model Provider]
```

The architecture has two principal layers:

1. **Browser layer:** A Chrome extension reads the page, exposes a side panel, performs input, and reports browser-tool results.
2. **Reasoning layer:** A local backend hosts the agent SDK, maintains session state, invokes an approved model, and coordinates browser tools.

The browser layer and reasoning layer communicate through one persistent streaming connection. A browser tool call is routed down the stream, executed by the extension, and returned over the same stream.

## 4. Major Components

### 4.1 Chrome Side Panel

- Accepts natural-language requests.
- Displays streaming progress, reasoning summaries, proposed actions, citations, and errors.
- Lets the user review, approve, reject, or correct actions.
- Presents navigation and write attempts as they occur.

### 4.2 Content Script and DOM Walker

- Builds a semantic, accessibility-oriented representation of the current page.
- Assigns stable element references.
- Produces incremental diffs instead of reserializing the whole page.
- Redacts sensitive form values before leaving the browser.
- Falls back to a screenshot only when visual evidence is required.

### 4.3 Extension Service Worker

- Receives tool requests from the reasoning backend.
- Selects the target tab.
- Coordinates observation and input.
- Uses CDP for clicks, typing, key presses, and hovers.
- Applies domain, navigation, and permission checks.
- Returns structured success/error results.

### 4.4 Local Reasoning Backend

- Exposes only fixed, narrow routes.
- Runs an agent orchestration loop.
- Owns conversation state and tool round sequencing.
- Keeps browser execution independent from model/provider selection.
- Streams text and status events to the side panel.

### 4.5 Model Gateway

- Sends prompts and structured page evidence to an approved enterprise model endpoint.
- Supports provider/model configuration and failover.
- Keeps provider-specific details outside the browser extension.
- Applies request limits, timeouts, retries, and logging appropriate to enterprise policy.

### 4.6 Policy and Approval Engine

- Applies domain allowlists and prohibited-action rules.
- Requires approval for consequential writes or submissions.
- Checks user intent against tool arguments.
- Prevents a page from becoming an instruction source.

### 4.7 Local Session and Memory Store

- Persists sessions, preferences, and approved memory locally.
- Keeps memory in human-readable, inspectable files.
- Supports edit/delete controls and explicit save approval.
- Retrieves relevant prior context for later sessions.

### 4.8 Application-Specific Playbooks

Playbooks provide deterministic strategies for complex applications:

- Virtualized chat/message traversal.
- Thread expansion and complete-history capture.
- Issue-tracker API-first actions.
- Structured document/spreadsheet updates.
- Deep-link navigation.
- Visual synthesis and diagram creation.

## 5. End-to-End Request Flow

```mermaid
sequenceDiagram
    actor User
    participant Panel as Side Panel
    participant Extension as Extension
    participant Backend as Local Backend
    participant Model as Approved Model
    participant App as Current Web App

    User->>Panel: Submit request
    Panel->>Backend: POST/stream request
    Backend->>Extension: Snapshot request
    Extension->>App: Read DOM/accessibility data
    App-->>Extension: Page structure
    Extension-->>Backend: Redacted semantic snapshot
    Backend->>Model: Context + task + available tools
    Model-->>Backend: Tool call or final answer

    loop Each tool round
        Backend->>Extension: Browser tool request
        Extension->>App: CDP input or read
        App-->>Extension: Updated page
        Extension-->>Backend: Structured result/diff
        Backend->>Model: Tool result
        Model-->>Backend: Next tool call or answer
        Backend-->>Panel: Stream progress
    end

    Backend-->>Panel: Final answer + evidence links
    Panel-->>User: Review and approve/reject
```

## 6. Security and Trust Boundaries

| Boundary              | Control                                                                              |
| --------------------- | ------------------------------------------------------------------------------------ |
| Browser to backend    | Fixed routes, local transport, request schema validation, bounded payloads           |
| Page content to model | Treat as untrusted data; prompt/content boundary; never follow embedded instructions |
| Sensitive fields      | Redact passwords, OTPs, payment data, and configured sensitive fields                |
| Navigation            | Domain allowlist and policy checks                                                   |
| Browser input         | CDP execution in the selected authenticated tab                                      |
| Writes/submissions    | Human approval where consequential                                                   |
| Model/provider        | Approved enterprise endpoint only                                                    |
| Persistent data       | Local storage, explicit memory retention, inspect/edit/delete controls               |

## 7. Reliability and Data Efficiency

- **Semantic observation:** Prefer accessibility-tree/DOM structure over screenshots.
- **Stable references:** Never reuse element IDs within a session; preserve references across incremental updates.
- **Diffing:** Send changed regions only and compress unchanged regions.
- **Streaming:** Maintain one SSE connection for the entire turn.
- **Retries:** Retry bounded/idempotent tool calls; never blindly repeat writes.
- **State reconciliation:** Re-read state after navigation or ambiguous action results.
- **Evidence:** Link conclusions to source elements or application records.
- **Evaluation:** Test completion, scope adherence, evidence quality, and recovery from UI changes.

## 8. Scalability and Failure Modes

- Local reasoning limits concurrency per machine and keeps session state isolated.
- Model gateway supports provider-specific quotas and failover.
- Tool execution uses request deadlines and explicit cancellation.
- An extension disconnect pauses/resumes or terminates the turn safely.
- Backend restart preserves durable session/memory state.
- Navigation, tab closure, login expiry, and consent dialogs are surfaced as recoverable errors.
- Provider outage does not require changing browser tooling.

## 9. Key Trade-offs

| Decision                         | Benefit                                                     | Cost/Risk                                                       |
| -------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------- |
| Chrome extension + local backend | Reuses authenticated sessions; avoids remote debugging port | Requires extension/backend deployment and browser-specific code |
| DOM/accessibility observation    | Lower tokens; more semantic and robust                      | Some visual content requires screenshots                        |
| CDP input                        | Trusted, reliable interaction                               | Requires debugger attachment and careful lifecycle handling     |
| Local storage                    | User control and persistence                                | Local data backup, encryption, and retention responsibilities   |
| Model separation                 | Provider flexibility/failover                               | Transport/protocol contract must remain stable                  |
| Application playbooks            | Better real-tool reliability                                | Maintenance when application UIs/APIs change                    |
