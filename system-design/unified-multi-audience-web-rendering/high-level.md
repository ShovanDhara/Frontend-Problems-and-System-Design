# Unified Multi-Audience Web Rendering - High-Level Architecture

## 1. Problem

The legacy web platform served people, search crawlers, and link-preview bots through three separate rendering stacks. Browser users received a client-rendered shell and waited for JavaScript and API round trips before seeing content. Crawlers and preview bots had dedicated server-rendered applications that drifted independently.

The redesign targets:

- One server and shared routing/rendering architecture.
- Fast first content on slow connections.
- Complete HTML for verified crawlers.
- Minimal metadata-only responses for link-preview bots.
- Progressive migration without downtime.
- Shared behavior with the existing application.
- Response-path performance, observability, and reliability.

## 2. Goals and Non-Goals

### Goals

- Single application server for human, crawler, and preview-bot audiences.
- Streaming server rendering for people.
- Complete, hydration-free crawler documents.
- Metadata-only link-preview responses.
- GraphQL data loading parallel with rendering.
- Shared route, URL, SEO, and redirect behavior.
- Gradual, reversible traffic migration.
- Response reuse from server to browser.
- Independent client entry points for logged-out and signed-in users.
- Performance instrumentation and regression testing.

### Non-Goals

- Immediate replacement of every signed-in route.
- Identical HTML delivery to all audiences.
- Replacing the legacy application before parity is established.
- A single static HTML path for dynamic, personalized signed-in pages.
- Removing all client-side navigation or GraphQL usage.

## 3. Architecture Overview

```mermaid
flowchart LR
    User[Human browser] --> Edge[Edge router]
    Crawler[Verified search crawler] --> Edge
    Preview[Link-preview bot] --> Edge

    Edge -->|Audience + route policy| Server[Unified web server]

    subgraph Unified["Unified rendering application"]
        Server --> Router[Route discovery / URL policy]
        Router --> Loader[Route GraphQL loaders]
        Router --> Renderer[Streaming React renderer]
        Loader --> GraphQL[Relay / GraphQL API]
        Renderer --> Adapter[Audience response adapter]
    end

    Adapter -->|Streaming HTML| User
    Adapter -->|Complete HTML + SEO| Crawler
    Adapter -->|Metadata/head only| Preview

    Renderer --> CDN[Asset CDN]
    Edge -->|Fallback| Legacy[Legacy rendering services]
    Server --> Images[Rust card-image service]
```

The unified server selects a response strategy based on verified requester identity and route requirements. The same application retains shared route/data behavior, but audience-specific response adapters control delivery.

## 4. Audience-Specific Request Paths

### 4.1 Human Visitors

1. Edge selects the unified application.
2. Route loaders begin required GraphQL requests.
3. Server streams the shell and page boundaries.
4. The response embeds GraphQL results received during rendering.
5. Browser hydrates the shell immediately and each Suspense boundary as its HTML arrives.
6. Client navigation preloads route code and data based on user intent.

### 4.2 Verified Search Crawlers

1. Edge verifies crawler identity using its IP/network signal.
2. Server waits for complete route rendering.
3. Server emits complete HTML, canonical/alternate URLs, structured data, status codes, redirects, and resolved Suspense boundaries.
4. Crawler response excludes hydration state and unnecessary client-only artifacts.

### 4.3 Link-Preview Bots

1. Edge identifies a preview bot.
2. Server loads only data needed for title, description, preview image, and related metadata.
3. Server skips timeline/body rendering.
4. Response is small and metadata-oriented.

An unverified requester claiming to be a crawler receives the logged-out human path.

## 5. Major Components

### 5.1 Edge Routing and Rollout Control

- Routes requests to legacy or unified application.
- Uses route availability and audience policy.
- Supports per-country feature switching.
- Enables immediate rollback to the legacy application.
- Publishes route configuration from the application to the edge.

### 5.2 Unified Application Server

- Fastify request handling.
- Route configuration and middleware assembly.
- Streaming React rendering.
- Graceful shutdown and metrics.
- Worker isolation for rendering faults.

### 5.3 Route Loader and GraphQL Layer

- Each route declares required data.
- Loaders begin GraphQL requests concurrently with rendering.
- Relay manages component data requirements and cache behavior.
- Server GraphQL responses are serialized once in the HTML stream.
- Browser replays responses into an initially empty Relay store.

### 5.4 Response Adapters

Adapters vary output by audience:

| Audience         | Rendering strategy        | Output                                                      |
| ---------------- | ------------------------- | ----------------------------------------------------------- |
| Human            | Streaming SSR + hydration | Shell, streamed boundaries, embedded GraphQL responses      |
| Verified crawler | Complete SSR              | Full HTML, SEO metadata, structured data, real status codes |
| Preview bot      | Head/data-only            | Title, description, preview image                           |

### 5.5 Browser and Asset Delivery

- Separate logged-out and signed-in entry points.
- Small startup entry graphs.
- Chunks grouped to reduce startup requests.
- Stylesheet loaded before nonessential JavaScript startup.
- WebP images and optimized catalogs.
- Intent-based route preloading.

### 5.6 Card-Image Service

- Rust-based preview-card renderer.
- Replaces JavaScript multi-process scaling.
- Supports deterministic record-and-replay baselines.
- Compares output with legacy service for pixel parity.

### 5.7 Observability and Performance

- Core Web Vitals from real visits.
- Lab performance CI for affected pull requests.
- Server worker event-loop and memory monitoring.
- Crawler parity checks.
- Regression comparison for key user journeys.

## 6. Server-Side Rendering Flow

```mermaid
sequenceDiagram
    actor Client
    participant Edge
    participant Server
    participant Loader
    participant GraphQL
    participant React

    Client->>Edge: Request URL
    Edge->>Edge: Verify audience / route / rollout
    Edge->>Server: Forward to unified app
    Server->>Loader: Resolve route requirements
    Loader->>GraphQL: Start required queries
    Server->>React: Render shell and Suspense boundaries
    GraphQL-->>Loader: Responses
    Loader-->>React: Streamed data
    React-->>Server: HTML stream
    Server-->>Client: Audience-specific streamed response
    Client->>Client: Parse/replay GraphQL + hydrate
```

## 7. Migration Strategy

The migration is a controlled, reversible cutover:

1. Preserve old applications as specifications.
2. Port URL cleanup, redirect, SEO, structured-data, and 404 behavior.
3. Build parity tests for old versus new responses.
4. Move verified crawler traffic first.
5. Retire old crawler SSR services after parity.
6. Expose logged-out pages on the unified app.
7. Test signed-in routes on an internal environment.
8. Roll signed-in traffic out by country.
9. Keep legacy routing and a feature switch for rollback.
10. Retire the legacy application after all routes and audiences move.

## 8. Reliability and Failure Isolation

- Worker threads isolate one stuck or memory-heavy render.
- Workers are replaced when event-loop or memory thresholds persist.
- Request deadlines prevent one slow upstream dependency from blocking all workers.
- Feature switches and edge routing provide fast rollback.
- Route-level fallback sends unknown/unavailable routes to legacy.
- Crawler parity tests catch SEO and status-code drift.
- Browser and server metrics compare old/new behavior.

## 9. Performance Principles

- Send first meaningful HTML before all data is complete.
- Begin independent upstream requests concurrently.
- Avoid serial guest-token and feature-flag requests.
- Serialize GraphQL responses once rather than normalized store records.
- Reuse server data in the browser.
- Delay nonessential JavaScript until required stylesheets load.
- Reduce startup chunk count and startup bytes.
- Preload route code/data on intent.
- Avoid unnecessary crawler and preview-bot work.

## 10. Trade-offs

| Decision                    | Benefit                     | Cost/Risk                                       |
| --------------------------- | --------------------------- | ----------------------------------------------- |
| One server/audience adapter | Removes drift; shared fixes | Complex audience behavior in one system         |
| Streaming SSR               | Faster first content        | Rendering/data stream cancellation complexity   |
| Complete crawler SSR        | SEO completeness            | Larger, more expensive responses                |
| Metadata-only preview       | Fast and small responses    | Requires strict route-specific metadata loaders |
| Gradual migration           | Safe rollback               | Temporary dual-stack operations                 |
| GraphQL response embedding  | Avoids browser re-fetch     | HTML size and cache/replay complexity           |
| Separate client entries     | Smaller logged-out bundle   | More entry-point build configuration            |

## 11. Evaluation

- Time to first post/profile content.
- First contentful paint and time to first byte.
- Browser JavaScript bytes before meaningful content.
- Core Web Vitals from real traffic.
- Crawler status, canonical, alternate, metadata, and structured-data parity.
- Preview-card pixel parity.
- Rollback success and traffic-shift safety.
- Worker health and upstream timeout behavior.
