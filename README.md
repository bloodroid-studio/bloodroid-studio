# <img src="web/mark.svg" width="32" alt=""> Bloodroid Studio

Bloodroid Studio is a desktop IDE for Android. A sandboxed Electron interface connects to a native backend written in Blood.

Edit Java, Kotlin and XML, search unsaved changes, check diagnostics and preview layouts offline, even without the Android SDK.

## Install

[View all releases](../../releases)

| Platform | Download | Run |
|----------|----------|-----|
| **Windows x64** | [Bloodroid-Studio-x64.7z](../../releases) | Extract the entire archive to a short local ASCII path such as `C:\Bloodroid` → launch `Bloodroid Studio.exe` |
| **Linux x64** | [bloodroid-studio-Linux-x64.run](../../releases) | `chmod +x` → run installer |
| **macOS Apple Silicon** | [Bloodroid-Studio-macOS-arm64.dmg](../../releases) | Open DMG → drag to Applications |
| **macOS Intel** | [Bloodroid-Studio-macOS-x64.dmg](../../releases) | Open DMG → drag to Applications |

Use ASCII project paths too. The Bash terminal is Linux-only.

**Preview builds.** The macOS apps are signed ad hoc and lack Apple notarization. Both packages were checked on Linux. Testing on Mac hardware is pending, and Gatekeeper may block launch. The Windows build is unsigned and has only been tested under Wine. Only open builds you trust.

![Editing the Orbit XML layout alongside its live preview](docs/workspace.png)

## Faster builds · Bloodroid Studio 0.3.2

Kotlin and Java apps build faster in 0.3.2. Kotlin compiles incrementally in a short-lived build helper that exits when the build ends, resources link with aapt2, Gradle build files are read natively, and apps with several modules build without Gradle.

| Measurement | 0.3.1 | 0.3.2 |
| --- | ---: | ---: |
| Kotlin app: rebuild after a code edit | 5.43 s | 4.03 s |
| Kotlin app: clean build | 5.41 s | 4.32 s |
| Kotlin app: first build | 9.21 s | 8.39 s |
| Kotlin app: first build without the compiler class archive | 9.21 s | 9.89 s |
| Java app: rebuild after a code edit | 1.37 s | 1.16 s |
| Kotlin app: rebuild after an XML edit | 914 ms | 403 ms |
| Build with nothing changed | 99 ms | 13 ms |
| Peak memory of the build tools (Kotlin edit) | 270 MiB | 246 MiB |
| Idle memory with a project open | 238.5 MiB | 238.7 MiB |
| Build tools left in memory after a build | None | None |

The same builds limited to 2 CPU cores and 4 GiB of memory:

| Measurement | 0.3.1 | 0.3.2 |
| --- | ---: | ---: |
| Kotlin app: rebuild after a code edit | 5.72 s | 4.03 s |
| Kotlin app: clean build | 5.78 s | 4.38 s |
| Kotlin app: first build | 10.40 s | 9.20 s |
| Kotlin app: first build without the compiler class archive | 10.40 s | 10.59 s |
| Java app: rebuild after a code edit | 1.42 s | 1.23 s |
| Kotlin app: rebuild after an XML edit | 904 ms | 405 ms |
| Build with nothing changed | 97 ms | 13 ms |
| Peak memory of the build tools (Kotlin edit) | 284 MiB | 245 MiB |
| Idle memory with a project open | 238.9 MiB | 239.5 MiB |
| Build tools left in memory after a build | None | None |

The results are means of five interleaved rounds on one shared four-core Ubuntu 24.04 VM, with a 4 GiB cap per run and generated sample apps. The 0.3.1 baseline includes apply-on-save and QR pairing. Java peak memory and whole-app idle memory stayed within run-to-run variation. Results can vary on other hardware and larger projects.

Setup prepares the Kotlin compiler class archive when it installs a component and at least 2 GiB of memory is free. After a Studio, JDK or Kotlin upgrade, the archive is unavailable until Setup next installs a component. The first build of a new Kotlin project took longer without the archive in both CPU configurations shown above.

Linux testing covered the new build stages, debugger and Logcat. Deployment was tested on an Android 15 emulator. Physical phones were outside the release test coverage. Projects with custom Gradle logic may still need Gradle.

Also new: a live Logcat panel, a native debugger for Kotlin and Java, and deployment that checks what is installed and installs only once.

## Large projects · Bloodroid Studio 0.3.1

Projects of any size now open. The 10,000-file limit is gone. Studio saves its index to disk, rereads only changed files, and indexes in the background while you keep editing.

| Measurement | 0.3.0 | 0.3.1 |
| --- | ---: | ---: |
| Largest project that opens | 10,000 files | No limit. Tested with 100,000 files |
| First index of Thunderbird for Android (8,695 files) | 14.2 s | 1.33 s |
| Index memory for 22.8 MB of resource XML | 6,375 MiB | 84 MiB |
| First index of 100,000 files | Not possible | 37 s · 104 MiB |
| Repeat pass over 100,000 unchanged files | Not possible | 0.43 s |

![Editing a Kotlin file in a 100,000-file project while the status bar shows indexing in progress](docs/images/large-project/editing-while-indexing.png)

Measured on one four-core Linux VM. The 100,000-file project is synthetic. Windows 0.2.0 does not include this engine.

## Benchmarks · Bloodroid Studio 0.2.0

We opened Orbit, a small Java app, in Bloodroid Studio 0.2.0 and Android Studio Rabbit 3 (2026.2.3 Patch 1) on the same Ubuntu 24.04 x64 VM. We ran one IDE at a time. Each result is the median of three trials, except for unpacked size, measured once.

| Metric | Bloodroid Studio | Android Studio | Δ vs Android Studio |
| --- | ---: | ---: | ---: |
| Java editor ready, warm | 251.59 ms | 5,263.68 ms | −95.22% |
| Java editor ready, cold | 304.60 ms | 6,802.78 ms | −95.52% |
| Idle memory (PSS) | 252.15 MiB | 1,967.23 MiB | −87.18% |
| CPU during cursor movement (% of one core) | 5.416% | 64.577% | −91.61% |
| Unpacked IDE only | 279.49 MB | 3,748.08 MB | −92.54% |
| Gradle clean build | 1,018.43 ms | 1,018.78 ms | −0.03% |

For cold starts, we reset the IDE profile or cache and kept OS caches warm. Unpacked size excludes the SDK, Gradle and the project.

**Gradle build times were nearly identical.** We ran the same external offline build with each IDE open, without the Android Gradle Plugin. These results cover one small project and may differ on larger apps.

## Run your first app

1. Choose **New project** to create a Java or Kotlin timer in an empty folder, or **Open project** to work in an existing folder.
2. Open **Manage tools** or **Studio setup**. Select **Java & XML** or **Kotlin & XML** and review missing tools and SDK terms. ADB connects to devices. Building also requires a JDK and Android SDK.
3. Edit `app/src/main/res/layout/activity_main.xml`. The preview approximates Android rendering. Check the result on a device.
4. Select **Build**. Only trust projects you have reviewed. Build scripts can run commands with your permissions. Find the signed debug APK in `app/build/outputs/apk/debug/`.
5. Enable USB debugging and authorize a trusted computer, or start a virtual device. Select the target and choose **Run**. Use **Logcat** for logs or **Debug** for Kotlin and Java breakpoints, stepping, variables and expressions.

## Project support

- **Direct builds** use the Blood builder for generated single-module projects with standard scripts. It supports local class JARs and Maven dependencies resolved natively from Google Maven and Maven Central.
- **Gradle** takes precedence when a project has a wrapper. For custom builds without one, install **Gradle compatibility**. Studio runs `:app:assembleDebug` and expects the standard debug APK. Other modules, flavors or renamed outputs may need a separate Gradle workflow.

## License

Bloodroid Studio is licensed under the Apache License 2.0. Packages include third-party notices.
