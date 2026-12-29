# Streaming Conversational Web Application - High-Level Architecture

## 1. Problem

A public conversational web application must make the first page and composer usable almost immediately for anonymous users while supporting authenticated, personalized, and real-time experiences at very large scale.

The architecture must balance:

- Fast first paint and interactive time.
- Server-rendered HTML for first-time visitors.
- Anonymous access without a login wall.
- Streaming model responses.
- Large browser-side state and feature configuration.
- Route-scale code and CSS splitting.
- Abuse prevention and rate limiting.
- Observability from first byte through interactivity.
- Safe, gradual framework migration.

## 2. Goals and Non-Goals

### Goals

- Render a usable shell on the server.
- Stream HTML and data progressively.
- Start the composer before nonessential JavaScript loads.
- Support anonymous and authenticated request surfaces.
- Defer route and feature code until needed.
- Inline or preload critical state and styling.
- Stream model responses with SSE.
- Apply server-side experimentation and feature decisions.
- Protect anonymous inference from abuse.
- Preserve accessibility and keyboard/input behavior.

### Non-Goals

- Making every page offline-first.
- Virtualizing every message list.
- Requiring authentication before first prompt.
- Loading every route or feature at startup.
- Blocking render on every experiment/flag request.
- Building custom UI primitives where established ones suffice.

## 3. Architecture Overview

```mermaid
flowchart LR
    User[Browser user] --> Edge[Edge/CDN]
    Edge --> Bot[Abuse / Proof-of-Work Layer]
    Bot --> App[Web application server]

    subgraph AppServer["Application server"]
        App --> Router[Framework router]
        Router --> Shell[Streaming SSR shell]
        Router --> Loaders[Route loaders]
        Loaders --> Query[Server state / API]
        App --> Flags[Server-evaluated flags]
    end

    Shell --> Browser[Browser application]
    Query --> Browser
    Flags --> Browser

    Browser --> Composer[Composer]
    Browser --> Stream[Conversation stream client]
    Stream --> API[Conversation SSE API]
    API --> Model[Model generation service]
    Model --> API
    API --> Stream

    Browser --> RUM[Real-user monitoring]
    App --> RUM
```

The architecture uses a streaming server-rendered shell, route loaders, a small interactive client core, and a separate conversation API that streams model output using server-sent events.

## 4. Major Components

### 4.1 Edge and First-Hop Delivery

- CDN/edge serves static assets and HTML.
- Public assets use stable cache policies.
- First-party asset origins avoid unnecessary DNS/TLS connections.
- Edge policies identify bots and abuse patterns.
- HTML and critical assets use one response path.

### 4.2 Streaming Server Renderer

- Server renders the application shell immediately.
- Route loaders run in parallel with rendering.
- Suspense boundaries stream independently.
- Critical CSS and preload hints are available before nonessential code.
- Loader data may also carry server-generated client warm-up decisions.

### 4.3 Router and Route Architecture

The application uses framework route modules for:

- Conversation routes.
- Marketing and landing routes.
- Authenticated account routes.
- Route-specific code and CSS.

Marketing and product routes may share the same application shell and design system.

### 4.4 Anonymous Application Surface

Anonymous users receive:

- A real anonymous identity for rate limits and experiments.
- Anonymous read/data endpoints.
- A server-rendered shell and working composer.
- No blocking account or sign-in round trip.

### 4.5 Client State

- Query/cache state manages server data.
- Server-rendered data is replayed into the client cache.
- Route code loads only for the matched route.
- Nonessential state and feature data are deferred.

### 4.6 Conversation Streaming

- User prompt is sent to a conversation endpoint.
- Response is streamed over SSE/fetch.
- Browser increments the rendered answer as tokens arrive.
- Markdown and rich content are reparsed or incrementally updated.
- Scroll, input, cancellation, and retry behavior remain responsive.

### 4.7 Composer

The composer is the primary interactivity target:

- Server-rendered static placeholder is visible immediately.
- Rich editor hydrates after critical startup.
- Nonessential editor features load later.
- Input becomes usable before the full application bundle.

### 4.8 Abuse and Security

Anonymous access requires a hidden/prepaid abuse-check layer:

- Proof-of-work or browser challenge.
- Isolated anti-abuse SDK.
- Chat requirements prepared before submission.
- Server-side rate limits.
- Anonymous identity and regional policy.
- Final request checks before model execution.

### 4.9 Experimentation

- Server evaluates feature gates and experiment assignments.
- Relevant configuration is embedded in the initial document.
- Browser does not wait for a separate flag request.
- Loading strategy itself may be an experiment.
- Experiment events use first-party endpoints.

### 4.10 Observability

Measure:

- Time to first byte.
- HTML start and first frame.
- Composer time to first interaction.
- Route hydration.
- SSE first token.
- Stream completion.
- Browser errors and Web Vitals.
- Abuse-check and API latency.

## 5. First-Load Flow

```mermaid
sequenceDiagram
    actor User
    participant Edge
    participant App
    participant Loader
    participant Browser
    participant API

    User->>Edge: Open public URL
    Edge->>App: Route request
    App->>Loader: Resolve route and data
    App->>Browser: Stream critical HTML + CSS
    App->>Browser: Stream loader/data decisions
    Browser->>Browser: Apply theme before paint
    Browser->>Browser: Hydrate shell/composer
    Browser->>API: Prepaid abuse/rate checks
    Browser->>Browser: Load only critical route chunks
    User->>Browser: Submit prompt
    Browser->>API: POST conversation
    API-->>Browser: SSE token stream
```

## 6. Fast First Paint

- Inline critical theme scripts before CSS paint.
- Use system fonts for interface text.
- Load route-sized CSS.
- Render the shell and composer in HTML.
- Stream Suspense boundaries.
- Defer startup modules until composer is interactive.
- Keep critical route chunks small.
- Prefer same-origin assets.
- Avoid third-party DNS/TLS work for startup.

## 7. Response Rendering

Model output is a stream of incomplete markdown, code, tables, math, and widgets.

Rendering must:

- Incrementally parse growing content.
- Avoid layout jumps where practical.
- Recover from incomplete code fences or markup.
- Preserve scroll and cursor behavior.
- Defer expensive rich renderers until required.
- Provide accessible math and text alternatives.
- Keep cancellation and retry state predictable.

## 8. Reliability and Security

- A slow or failed optional boundary must not block the shell.
- Loader failures return route-appropriate fallback UI.
- Anonymous and authenticated APIs have explicit isolation.
- Abuse checks are prepared while the user is reading/typing.
- Model stream disconnects preserve partial output and retry state.
- Server state embedded in HTML is size-bounded and validated.
- Feature payloads are request-scoped and privacy reviewed.

## 9. Key Trade-offs

| Decision                 | Benefit                               | Cost/Risk                                  |
| ------------------------ | ------------------------------------- | ------------------------------------------ |
| Streaming SSR            | Fast useful first paint               | More server and hydration complexity       |
| Anonymous surface        | Removes login friction                | Abuse cost and rate-limit complexity       |
| Inline flags/state       | Avoids boot network request           | Larger HTML and per-request payload        |
| Deferred startup imports | Faster typing/interaction             | More lifecycle coordination                |
| Route CSS/JS splitting   | Smaller startup bytes                 | More chunk requests and loading edge cases |
| System fonts             | Fast, no font download                | Less visual brand control                  |
| SSE/fetch                | Simple incremental response transport | Retry/cancellation/proxy concerns          |

## 10. Evaluation

- First byte and first meaningful paint.
- Composer time-to-interactive.
- First model token latency.
- SSE completion and disconnect rate.
- Anonymous conversion to first prompt.
- Abuse challenge success and false-positive rate.
- Route bundle and CSS bytes.
- Feature-payload size.
- Client hydration errors.
- Real-user Web Vitals and server error rates.
