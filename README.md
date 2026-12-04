---
modified: 2026-12-04T16:16:46+00:00
created: 2026-12-03T09:19:37+00:00
---
Let's explore different ways of handling and propagating errors. We will look at several different languages, libraries and approaches.

- vanilla TS
- go
- effect-ts

The example will be a classic http service architecture using mocked dependencies. We serve a "hello world" response (or an error) on port 8080. The request flows through the following layers:

- router
- route-handler
- viewmodel construction
	- calls external-service that might fail
	- calls internal-service that might fail
- renderer (pure)

The services called by the viewmodel are dependency injected and can return errors. Their implementations rely on "libraries" that may define error/return shapes not under our control.

## Vanilla TS

For the vanilla experience:
- throw Errors and chain causes
- catch and log at the edge of the application i.e. the router
- try-catch in dependencies to wrap 3rd-party errors into Errors under our control

What does this look like?

We can define our error types by extending JS `Error`

```ts
export class NotFoundError extends Error {
  override name = "NotFoundError";
}
```

`Error` takes optional `message` and `cause` when constructed. So in our services we can translate upstream errors, provide context via messages and preserve the upstream error as the cause.

```ts
    let record: UserRecord | null;
    try {
      record = store.findById(userId);
    } catch (error) {
      if (error instanceof UserStoreError && error.code === "CONNECTION_LOST") {
        throw new UnavailableError("user store unavailable", { cause: error });
      }
      throw error;
    }
```

We can match on error classes to change behaviour.
```ts
const statusFor = (error: unknown): number => {
  if (error instanceof NotFoundError) return 404;
  if (error instanceof WeAreHavingProblemsError) return 503;
  return 500;
};
```

When we log an `Error` we get the nested causes and stacktraces.
```
GET /hello/world?fail=external-timeout&fail=internal-connection-lost -> 503 WeAreHavingProblemsError: cannot render hello page for user world
    at handleHello (file:///home/hff/work/learning/error-propagation/vanilla-ts/src/route-handler.ts:23:13)
    at async file:///home/hff/work/learning/error-propagation/vanilla-ts/src/router.ts:31:14
    at async Server.<anonymous> (file:///home/hff/work/learning/error-propagation/vanilla-ts/src/main.ts:21:28) {
  [cause]: UnavailableError: user store unavailable
      at Object.getDisplayName (file:///home/hff/work/learning/error-propagation/vanilla-ts/src/services/user-service.ts:15:15)
      at buildHelloViewModel (file:///home/hff/work/learning/error-propagation/vanilla-ts/src/viewmodel.ts:20:22)
      ... 6 lines matching cause stack trace ...
      at HTTPParser.parserOnHeadersComplete (node:_http_common:125:17) {
    [cause]: UserStoreError: connection to user store lost
        at UserStore.findById (file:///home/hff/work/learning/error-propagation/vanilla-ts/src/libs/user-store.ts:31:13)
        at Object.getDisplayName (file:///home/hff/work/learning/error-propagation/vanilla-ts/src/services/user-service.ts:12:22)
        at buildHelloViewModel (file:///home/hff/work/learning/error-propagation/vanilla-ts/src/viewmodel.ts:20:22)
        at handleHello (file:///home/hff/work/learning/error-propagation/vanilla-ts/src/route-handler.ts:19:29)
        at dispatch (file:///home/hff/work/learning/error-propagation/vanilla-ts/src/router.ts:23:10)
        at file:///home/hff/work/learning/error-propagation/vanilla-ts/src/router.ts:31:20
        at Server.<anonymous> (file:///home/hff/work/learning/error-propagation/vanilla-ts/src/main.ts:21:34)
        at Server.emit (node:events:514:28)
        at parserOnIncoming (node:_http_server:1293:12)
        at HTTPParser.parserOnHeadersComplete (node:_http_common:125:17) {
      code: 'CONNECTION_LOST'
    }
  }
}
```

I see several issues with this approach:
- signatures have no indication if and how a function can fail
- implicit coupling over long distance between matching on `Error` types and where they are produced
- stacktraces feel like noise
- nesting/functionality ratio is too high for my taste

Before we try tackling some of these issues in TypeScript, let's look at approaches in other languages.

## Go -- error basics

In Go the convention is that functions that can fail return two values, happy and unhappy path are distinguished using `nil`. The err needs to be checked before you proceed to use the value.

```go
value, err := thisMightFail(input)
if err != nil {
	return "oh bugger"
}
return fmt.Sprintf("success: %d", value)
```

If we have a function that itself can return an error, we can add context to any errors that function handles with `fmt.Errorf` and `%w`.

```go
if err != nil {
	return nil, fmt.Errorf("failed to percolate %s: %w", thingToPercolate, err) 
}
```

## Types of error context

Before we dive deeper into Go errors and how the example app uses them, let's discuss "context" in the context of errors.

Whenever a function encounters an error condition or has to handle an error it has received, we have an opportunity to provide additional context. Depending on what or who is consuming the error that context should take on different shapes. I propose the following three context types:

- messages: consumed by humans
- sentinels: consumed by branching code
- structured data: consumed by code that needs more than a union

Of course humans will still be reading sentinels and structured data, just as machines can interpret messages. The above boundaries arise from ergonomics.

We could instruct branching code by doing string comparisons against *messages*, but then the compiler can't protect us from typos or changes to the message across files/libraries. Similarly we could instruct branching code by inspecting *structured data*, but in my experience, switching on *sentinels* is more legible. The most common use case I've encountered for *structured data* is being able to triage and query errors from collected logs.

In all three context types we should be able to pass along upstream errors.
## An aside about some assumptions

This exploration is making the assumption that we log only once per request, at the outside of the application. The alternative is to make a correlation ID of some form available to our logging. Without such an ID piecing together log messages ranges from painful to impossible.

We can't mention correlation IDs without talking about *tracing*. I have only used tracing during local development in PREreview, where we use the built-in OTEL tooling of effect-ts and the `grafana/otel-lgtm` container image. The power of tracing to tie context together through a call stack and even across different applications is undeniable. I strongly recommend reading Jeremy Morrell's blog post [OpenTelemetry Tracing in 200 lines of code](https://jeremymorrell.dev/blog/minimal-js-tracing) and concur with the sentiment of "spans are fancy log lines".

I feel tracing is a progressive enhancement. Once we start paying attention to our errors and providing useful context with them, tracing becomes a natural extension. However the power to quickly `grep` or `jq` a bunch of logs will let us go far before we find ourselves reaching for tracing.

## Context in vanilla TS and Go

What do the three types of context look like in vanilla TS and Go?

```ts
// MESSAGES
new Error("Failed to fold the socks")
new Error("Can't find the keys", {cause: findError})

// SENTINELS
class UserStoreError extends Error {
  override name = "UserStoreError"
}

new UserStoreError("Failed to retrieve user", {cause: dbError})

if (error instanceof UserStoreError) return 503

// STRUCTURED DATA
Object.assign(  // also works with plain Error if we don't need the sentinel
  new UserStoreError("Failed to retrieve user", {cause: dbError}),
  {userId}
)  // TS infers this as UserStoreError & {userId: string}
// instead of using Object.assign we could also extend the UserStoreError constructor to take userId
```

The ergonomics of having to either `Object.assign` or specify a custom constructor feel a bit naff to me, but otherwise pretty straightforward.

```go
// MESSAGES
errors.New("failed to fold the socks")
fmt.Errorf("can't find the keys: %w", findError)

// SENTINELS
var ErrUserNotFound = errors.New("user not found")

fmt.Errorf("failed to get user: %w: %v", ErrUserNotFound, dbErr)

if errors.Is(err, userstore.ErrUserNotFound) {return 404}
```

There are a lot of Go idioms and details to unpack regarding sentinels before we look at structured data. The go.dev blog post accompanying the introduction of `%w` in 1.13 includes an important note on [when to wrap](https://go.dev/blog/go1.13-errors#whether-to-wrap) an error. If we were to use `%w` instead of `%v` to pass along the `dbErr`, it becomes part of the public interface of our `userstore` package. Consumers of it could e.g. use `errors.Is` to switch on database sentinels. We should probably consider this to be leaking implementation details to our consumers.

Our JavaScript approach suffers from the same issue, but it is less immediate. In Go `errors.Is` scans the entire tree of wrapped errors. In JavaScript we'd need to implement this ourselves as `instanceof` only looks at the outer object.

For structured data in Go, it is worth mentioning that adding context through string interpolation is a very common pattern.

```go
fmt.Errorf("failed to get user %q: %w: %v", userId, ErrUserNotFound, dbErr)
```

```go
// STRUCTURED DATA
type UserStoreError struct {
	UserId int
}
func (err *UserStoreError) Error() string {
	return fmt.Sprintf("user store error for userId %d", err.UserId)
}

fmt.Errorf("failed to get user: %w: %v", &UserStoreError{UserId: 23423423}, dbErr)

var storeErr *UserStoreError
if errors.As(err, &storeErr) {return storeErr.UserId}
// alternatively if we don't need access to the data, we can still use .Is
if _, ok := errors.AsType[*UserStoreError](err); ok {return 503}
```

Several things going on here. In TypeScript we implemented sentinels and structured data errors in a similar way using objects. In Go, if we want a sentinel we use package level error values (`var ErrX = errors.New(...)`). If we want structured data we implement `Error() string` for our type. Naming convention is that error values start with `Err` and error types end with `Error` (go.dev/wiki/Errors). Error values are checked with `.Is` and error types with `.As/.AsType`. 

## Moaaar types

Comparing the Go and TS throw/catch code I see some nice things:
- intentional messages instead of stack traces
- function signatures are explicit about possibly failing

However, the signatures don't tell use _how_ a function can fail. The type is just `error`. Having been exposed the the pattern matching capabilities of e.g. Elm, matching in Go feels a little clunky at times.

So lets look at effect-ts. The concept is the type of `Effect`:

```
         ┌─── Represents the success type
         │        ┌─── Represents the error type
         │        │      ┌─── Represents required dependencies
         ▼        ▼      ▼
Effect<Success, Error, Requirements>
```
Taken from https://effect.website/docs/v4/getting-started/the-effect-type

Our functions are now able to express _how_ they can fail.

```ts
const buildHelloViewModel: (userId: string) => Effect.Effect<{
    greeting: string;
    name: string;
},
NotFoundError | UnavailableError | UpstreamError,
GreetingService | UserService>
```

We can match on, transform and add context with `Effect.catchTags` and similar methods:

```ts
Effect.catchTags({
NotFoundError: (cause) =>
  Effect.fail(new HelloNotFoundError({ message: `no hello page for user ${userId}`, cause })),
UpstreamError: weAreHavingProblems,
UnavailableError: weAreHavingProblems,
})
```

By individually matching on error types the compiler can help us identify where we need to handle new errors as we introduce them.

To define these various errors we use `Data.TaggedError`:
```ts
export class UpstreamError extends Data.TaggedError("UpstreamError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}
```

Pattern matching, exhaustiveness checks, explicit function signatures -- what's not to love about this?
## Solving for habitability
In practice I have found that with with explicitly typed errors you can easily end some un-habitable patterns:
- code is littered with error definitions
- either mountains of error transformations or huge error lists in type signatures
- everything transformed to small set of globally shared error types leading to long range coupling and overloaded concepts e.g. Unavailable

I think we can avoid these patters by asking: Does code need to branch depending on the type of error?

If the answer is no, don't introduce new error types. Be particularly careful at public interfaces. A consumer should not be allowed to switch behaviour based on errors arising from implementation details. If our `UserStore` is returning `RedisDisconnected` errors we have a leaky abstraction.

At this point it is worth refining our error context types. I would argue that we only need to distinguish between _sentinels_ (for code behaviour) and _messages_ (for humans/observability). Either can be augmented with _structured data_ as needed.

For _sentinels_ in effect-ts we keep using `Data.TaggedError` (or `Schema.TaggedError` if need to be persisted e.g. when using effect `Workflow`):

```ts
class NoSuchElement extends Data.TaggedError("NoSuchElement")<>{}
new NoSuchElement()

// with structured data
class NoSuchElement extends Data.TaggedError("NoSuchElement")<{id: number}>{}
new NoSuchElement({id: 42})
```

For _messages_ I suggest having a general purpose `AppError` or similar to carry context.
```ts
class AppError extends Data.TaggedError("AppError")<>{
	readonly message: string
	readonly data?: Record<string, unknown>
	readonly cause?: unknown
}{}
Effect.mapError(dbError => new AppError({message: "failed to get user", data: {userId}, cause: dbError}))
```

Taking inspiration from Rust's [anyhow crate](https://docs.rs/anyhow/latest/anyhow/) we can extend `AppError` with some useful methods.
```ts
class AppError extends Data.TaggedError("AppError")<{
	readonly message: string
	readonly data?: Record<string, unknown>
	readonly cause?: unknown
}>{
	static context =
      (message: string, data?: Record<string, unknown>) =>
      <A, E, R>(self: Effect.Effect<A, E, R>): Effect.Effect<A, AppError, R> =>
        Effect.mapError(self, cause => new AppError({ message, data, cause }))
		
    static fail = (message: string, data?: Record<string, unknown>) =>
      Effect.fail(new AppError({ message, data }))
}
```

These make it easy to a) hide implementation details from consumers while and b) raise new failure cases without boilerplate while adding context for observability.

```ts
Effect.fn(function*(userId: string) {
  const userService = yield* UserService;

  if (userId.length > 42) {
    return yield* AppError.fail("Invalid userId", { userId })
  }

  return yield* pipe(
    userId,
    userService.getDisplayName,
    AppError.context("failed to get display name for user", { userId })
  )
})
```

## Further Reading

### Go errors
- https://go.dev/wiki/LearnErrorHandling
- https://www.digitalocean.com/community/tutorials/how-to-add-extra-information-to-errors-in-go
- https://oscarchou.com/posts/golang/handle-multiple-errors-in-go
- https://web.archive.org/web/20230314141135/https://middlemost.com/failure-is-your-domain/ (from 2018, so principles hold but we have better implementation patterns now)

### Tracing
- https://jeremymorrell.dev/blog/minimal-js-tracing
- https://www.dash0.com/knowledge/opentelemetry-tracing
