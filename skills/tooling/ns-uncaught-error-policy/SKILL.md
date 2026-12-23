---
name: ns-uncaught-error-policy
description: Use when a NativeScript app that used to crash on JS errors now silently keeps running (9.1 behavior change), when configuring uncaughtErrorPolicy or runtimeOptions in nativescript.config.ts, or when removing discardUncaughtJsExceptions — 'report' (the new default) logs and fires Application.uncaughtErrorEvent without crashing, 'throw' restores native crashes for crash reporters, and where the key goes depends on the CLI version (runtimeOptions on 9.2+, top level on 9.1, never under ios/android).
license: Apache-2.0
metadata:
  author: NativeScript
  source: https://github.com/NativeScript/skills
---

# uncaughtErrorPolicy: why 9.1 apps stopped crashing

NativeScript 9.1 changed the default handling of uncaught JS errors. The new `uncaughtErrorPolicy` config takes:

* `'report'` (**default**) — log the error, fire `Application.uncaughtErrorEvent`, keep the app running.
* `'throw'` — after reporting, rethrow natively: the app crashes like pre-9.1.

Requires runtime 9.1+ on both platforms; older runtimes ignore the key and crash as before.

**Where the key goes depends on the NativeScript CLI that builds the app** (`ns --version`, on every machine and in CI):

```ts
// nativescript.config.ts, when every build uses CLI 9.2 or later
export default {
  id: 'org.example.app',
  runtimeOptions: {
    uncaughtErrorPolicy: 'throw',
  },
};
```

```ts
// nativescript.config.ts, when any build still uses CLI 9.1
export default {
  id: 'org.example.app',
  uncaughtErrorPolicy: 'throw',
};
```

CLI 9.2 still honors the top-level key but deprecates it, and prints `Runtime options belong under runtimeOptions in nativescript.config.(js|ts)`. CLI 9.1 does not know `runtimeOptions`: the policy silently falls back to `'report'`. If unsure, keep the top-level key. If both are set, CLI 9.2 uses `runtimeOptions`.

## Which one do you want?

* **Shipping with a crash reporter (Sentry/Crashlytics/etc.): use `'throw'`.** Under `'report'` the app keeps running past errors and native crash reporters see nothing — your dashboards go quiet while users hit broken states.
* Under `'report'`, own the reporting yourself:

```ts
import { Application } from '@nativescript/core';

Application.on(Application.uncaughtErrorEvent, (args) => {
  reportToBackend(args.error);
});
```

* To handle individual promise rejections instead of the global policy: `globalThis.addEventListener('unhandledrejection', (e) => e.preventDefault())`.

## The traps

1. **Placement**: a value nested under `ios: { }` or `android: { }` has no effect and no warning, on any CLI version. To check a build, look for a top-level `uncaughtErrorPolicy` in the generated app `package.json` (Android: `platforms/android/app/src/main/assets/app/package.json`).
2. **A leftover `discardUncaughtJsExceptions: true` defeats `'throw'`**, wherever the policy is set: it routes errors to `discardedErrorEvent`, skips the fatal log, and suppresses the rethrow — hiding errors from crash reporters even though you asked for `'throw'`. Remove the legacy key when adopting the policy. (`discardUncaughtJsExceptions: false` is ignored — it does not restore crash-on-uncaught by itself.)
3. **Diagnosis pattern**: "our app used to crash here, now it just logs and limps" after a 9.1 upgrade is this default change, not a fix in your code. Decide the policy deliberately.

Event wiring, for completeness: the runtimes call `global.__onUncaughtError` → `Application.uncaughtErrorEvent` and `global.__onDiscardedError` → `Application.discardedErrorEvent`.

Verified 2026-12: key placement by running CLI 9.2.0's config-to-package.json code on each variant, and by reading the CLI 9.1.2 source. Policy values, default and the discardUncaughtJsExceptions interaction read from the @nativescript/core 9.2.2 and iOS runtime 9.2.0 sources. Crash-reporter behavior under each policy is untested; verify with your reporter.
