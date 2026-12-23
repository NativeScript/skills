---
name: ns-upgrade
description: Use when upgrading an existing or legacy NativeScript app to 9.2 (from 9.1, 9.0, 8.x, 7.x or tns-core-modules 6.x), choosing between ns update and ns migrate, or when an upgraded app fails with "Manifest merger failed", "android:exported needs to be explicitly specified", "Failed to find '~@nativescript/theme/css/core.css'", NG6008, "Cannot call .tap() on a plugin that has not yet been defined", ERR_WORKER_PATH, TS2417 on static new(), or builds with Xcode 27 but crashes at launch in UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption because Info.plist has no UIApplicationSceneManifest.
license: Apache-2.0
metadata:
  author: NativeScript
  source: https://github.com/NativeScript/skills
---

# Upgrade a NativeScript app to 9.2

1. **Pick the route from `@nativescript/core` in package.json.** 9.x → `ns update`. Older, or `tns-core-modules` → `ns migrate`, **then** `ns update`: CLI 9.2.0's `ns migrate` stops at core `~9.1.0`.
2. **"Migration complete" and a green build are not proof.** Neither command edits `App_Resources`. Launch the app on both platforms.
3. **Commit before each command.** Both delete `hooks/`, `platforms/`, `node_modules/` and `package-lock.json`, and share one `.migration_backup/`. Git-ignore that folder. If `hooks/` holds your own scripts, restore them from git.

## Route A: 9.x → 9.2

Needs Node 22.12+ (also in CI and `.nvmrc`).

```bash
npm install -g nativescript@latest
ns update --no-define-config
ns clean
npx tsc --noEmit
ns run ios
ns run android
```

`ns update` moves core, types, webpack and the iOS/Android runtimes, and adds `nativescript` to devDependencies. It leaves `@nativescript/angular`, `nativescript-vue`, `@nativescript/vite`, `@nativescript/theme` and plugins alone; bump those yourself. TypeScript 5.4 still typechecks, so TypeScript 6 can wait.

`--no-define-config` keeps the config readable by older CLIs. Switch with `ns update --define-config` once every teammate and CI run CLI 9.2.

## Required: UIScene in Info.plist

Built with Xcode 27, an app without this key builds, then crashes at launch on iOS 27. The crash report names `UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption`. Add to `App_Resources/iOS/Info.plist`:

```xml
<key>UIApplicationSceneManifest</key>
<dict>
  <key>UIApplicationPreferredDefaultSceneSessionRole</key>
  <string>UIWindowSceneSessionRoleApplication</string>
  <key>UIApplicationSupportsMultipleScenes</key>
  <false/>
</dict>
```

Core supplies the scene delegate; do not declare one. In scene mode, code that reads the launch event or app delegate callbacks may need `ns-multi-window`.

## What 9.2 breaks

| Look for | Change to |
|---|---|
| `IPHONEOS_DEPLOYMENT_TARGET` below 15.0 in `build.xcconfig` | `15.0` or higher |
| `new Worker('resize')` (throws `ERR_WORKER_PATH`) | `new Worker(new URL('./resize', import.meta.url))` |
| `@NativeClass({ protocols: [P] })` (iOS throws), `exposedMethods` | `@NativeClass({ ios: { protocols: [P] } })`, same for `exposedMethods` |
| `@NativeClass({ interfaces: [I] })` | `@NativeClass({ android: { interfaces: [I] } })` |
| `static new(): Foo { return <Foo>super.new(); }` (TS2417) | delete it; `Foo.new()` is already typed |
| `__nativeRequire`, `__requireOverride` on Android | `createRequire` from `ns:module` |
| comments or trailing commas in `package.json` | strict JSON, or the app fails at boot |
| code relying on `var` globals from `bundle.js` | assign to `globalThis` |
| `readTextSync()` parsing that assumes LF on Android | handle CRLF and the trailing newline |

Bare globals, `static ObjCProtocols`, `@JavaProxy` and `@Interfaces` still work with a deprecation warning. Leave them for a separate change.

The CLI also prints `Runtime options belong under runtimeOptions`. That is a deprecation, not a failure. Move the keys it lists (`android.v8Flags` → `runtimeOptions.v8Flags`) only once every teammate and CI run CLI 9.2: CLI 9.1 silently ignores `runtimeOptions`.

**Vite projects:** use `vite` 8.4.3+, `@nativescript/vite` 8.4+, CLI 9.2 and both 9.2 runtimes together. Keep the config a plain object, not a function. Angular imports `angularConfig` from `@nativescript/vite-angular`; Solid needs Solid 2. Webpack projects can stay on webpack: do not combine a bundler switch with the upgrade.

**Coming from 9.0:** uncaught JS errors no longer crash the app by default since 9.1; see `ns-uncaught-error-policy`.

## Route B: 8.x, 7.x, 6.x → 9.2

```bash
git switch -c upgrade-ns-9
npm install -g nativescript@latest
ns migrate
git add -A && git commit -m "ns migrate"
ns update --no-define-config
git add -A && git commit -m "ns update"
```

`ns migrate` creates `nativescript.config.ts` and `webpack.config.js`, rewrites `tns-core-modules` and `nativescript-angular` imports, and moves to TypeScript 6. A customized `webpack.config.js` without `webpack.init(` is replaced: port your changes from `.migration_backup/`. Then fix what it leaves behind:

* **Android `minSdkVersion 17`** → `Manifest merger failed : uses-sdk:minSdkVersion 17 cannot be smaller than version 21`. Set `minSdkVersion 24` in `App_Resources/Android/app.gradle`.
* **`android:exported needs to be explicitly specified for element <activity#com.tns.NativeScriptActivity>`** → add `android:exported="true"` to that activity in `AndroidManifest.xml`.
* **`Failed to find '~@nativescript/theme/css/core.css'`** → remove the `~` from `@import` in `.css` files: `@import "@nativescript/theme/css/core.css";`. Upgrading the theme package does not fix it.
* **No typings** → if `@nativescript/types` is missing: `npm i -D @nativescript/types@~9.2.0` and reference it from `references.d.ts`.
* **Angular `NG6008: Component X is standalone, and cannot be declared in an NgModule`** → add `standalone: false` to every component, directive and pipe declared in an NgModule. Convert to standalone later.
* **Plugins** → replace unscoped `nativescript-*` plugins with maintained `@nativescript/*` or `@nativescript-community/*` versions. Check each one; the CLI does not.
* Apply the UIScene block and the 9.2 table above too.

### Vue 2

`ns migrate` pairs `nativescript-vue ~3.0.0` (Vue 3) with the Vue 2 template compiler, and the build stops with `Cannot call .tap() on a plugin that has not yet been defined`. Choose one:

* **Stay on Vue 2 for now.** Merge this into package.json, delete `node_modules` and the lockfile, and reinstall. The override is needed because `@nativescript/webpack` ships the Vue 3 `vue-loader`.

```json
{
  "dependencies": { "nativescript-vue": "~2.9.3" },
  "devDependencies": {
    "nativescript-vue-template-compiler": "~2.9.3",
    "vue-loader": "^15.11.1",
    "vue-template-compiler": "~2.7.16"
  },
  "overrides": { "vue-loader": "$vue-loader" }
}
```

* **Move to Vue 3:** `nativescript-vue ^3.1.2`, remove `nativescript-vue-template-compiler`, and port the app code (`new Vue({...}).$start()` → `createApp(Home).start()`).

Verified 2026-12: macOS, Xcode 27.2, iOS 27.2 simulator, Node 26, NativeScript CLI 9.2.0, core 9.2.2, runtimes 9.2.0, webpack 5.0.44. Stock 9.1 and 8.0 TypeScript apps: upgraded, built and launched on the simulator, crashing without the UIScene block and running with it; the 9.1 app also built for Android. Stock 6.5 apps: TypeScript built for Android; Angular and Vue 2 bundled only. The "What 9.2 breaks" table (except the deployment target) and the Vite notes come from the 9.2 release notes. Untested: running on Android, physical devices, the Vue 3 port, Vite upgrades, 7.x apps.
