# Assurance

*A cross-platform application to analyze and synchronize the contents of file system directories.*

> **Year Implemented: 2015 (V2: 2026)** 
The motivation for Assurance was to gain greater familiarity with many of the popular technologies in the Java ecosystem at the time.
> 
> The first version of Assurance shipped in 2015 as a pure Java application with an AWT/Swing UI. The second version of the application re-imagines Assurance with modern desktop UI technolgies. Assurance 2.0 keeps the Java/Spring/Hibernate engine while adding an Electron + React desktop shell that talks to the engine over WebSocket JSON-RPC. The Swing UI remains bundled with the application and can be used when the engine is started directly without `--headless`.

## What Assurance is

At its core, Assurance compares directories and can synchronize them according to scan definitions you configure. The **2.0** codebase is split:

| Area | Location | Role |
|------|----------|------|
| Engine | [`engine/`](engine/) | Java application: Spring, Hibernate, H2, file comparison and merge logic. In production it runs **headless** and exposes JSON-RPC over WebSockets. |
| Desktop UI | [`ui/`](ui/) | Electron (Electron Forge + Webpack), React, TypeScript. Spawns the engine as a child process and drives it via IPC. |

## Documentation

| Document | Audience |
|----------|----------|
| [**Developer getting started**](docs/dev-getting-started.md) | Prerequisites, one-time engine build, running the UI, H2 database layout, packaging (`package-engine` + `yarn make`), UI tests, troubleshooting, environment variables. |
| [**IPC contract**](docs/ipc-contract.md) | JSON-RPC methods and notifications between the UI and the engine—useful when changing either side. |
| [**AGENTS.md**](AGENTS.md) | Guidance for AI coding agents (Cursor, Claude Code, etc.) working in this repository. |

Maven resolves engine dependencies (Spring 6, Hibernate 6, JUnit, H2, Jackson, Apache Commons, and others) automatically; you do not need to install those libraries separately.

## Prerequisites (2.0)

For day-to-day development of the Electron app against a locally built engine:

- **JDK 17+** (Temurin or another distribution with `jlink` for production packaging)
- **Maven 3.8+**
- **Node.js 18+** and **Yarn Classic (1.x)**

Some **legacy Maven profiles** in [`engine/pom.xml`](engine/pom.xml) still use **Apache Ant** and the Oracle **AppBundler** JAR to produce a macOS `.app` from `mvn package`; that path is separate from the **recommended** 2.0 flow in [Developer getting started](docs/dev-getting-started.md) (`package-engine` + Electron Forge).

## Quick start (from source)

Full detail, path variants, and smoke tests: [**Developer getting started**](docs/dev-getting-started.md).

**1. Build the engine once** (repeat after Java changes):

```bash
cd engine
mvn package -Pdevelopment -DskipTests
mvn dependency:copy-dependencies -DoutputDirectory=target/dependency_libs
```

**2. Run the UI**:

```bash
cd ui
yarn install   # first time only
yarn start
```

**3. Run tests**:

```bash
# Java engine
cd engine
mvn test

# UI (Jest); see dev-getting-started for Playwright e2e
cd ui
yarn test
```

## CI/CD

Releases are tagged `vX.Y.Z`. A push or merge to `main` deploys and publishes nothing.

Every pull request and every push to `main` ends in one check, `ci-ok`. On Linux it builds, tests and bundles the Java engine, then lints, type-checks, tests and packages the desktop app. The engine, UI and end-to-end tests run, and the check says how many ran in each. The coverage of the engine and UI tests is shown in the run and on the pull request. The bundled engine must answer a handshake, and the packaged app must open its window and reach its engine. `ci-ok` is red when a step fails or a job is skipped, and merging to `main` needs a pull request with a green `ci-ok`.

### Security checks

`ci-ok` also covers the job `security`, which reports on:

- the Java, TypeScript, JavaScript and workflow code, read by CodeQL;
- the packages of `ui/yarn.lock` and of `engine/pom.xml`. Maven resolves the
  latter in a job of its own, `maven-packages`. Packages of test scope are not
  read from the `pom.xml`; Dependabot alerts cover them;
- the shell scripts and the workflows;
- on a pull request, what GitHub's dependency review knows about the packages
  that the change adds.

Secrets are checked by GitGuardian on pull requests and on pushes, and GitHub's
push protection refuses a push that holds a secret it recognises.

| When | What it compares with |
|---|---|
| Pull request | The base branch: only what the change brings counts as new. |
| Push to `main` | The commit before the push, and the baseline for CodeQL. |
| Mondays, and by hand (`security.yml`) | The baseline. All findings of `main` are listed. |

The check turns red for a new finding of high, critical or unknown severity.
For CodeQL that is a high or critical security severity, or the level error on a
rule without one. Other findings are listed only. It is also red when a scan
cannot run or be read, when an accepted finding has expired, and when
GitGuardian does not report success. A push to `main` without a pull request is
red until it has been scanned, see
[a push without a pull request](https://github.com/shelterbelt/ci-workflows#a-push-without-a-pull-request).

Maven Central sometimes refuses a runner for too many requests (HTTP 429). The
check is red then, and re-running the failed jobs is the way out.

To accept a finding, add an entry to the list `accepted` in
`.github/security-accept.json`. The report of a red run offers the line to paste:

```json
{"id": "<rule or advisory>", "path": "<file>", "package": "<package, if one>", "reason": "<why it is acceptable>", "expires": "YYYY-MM-DD"}
```

The reason and the date are required, and after the date the check is red again.
The entry may be part of the pull request that brings the finding in. Dismissing
an alert in GitHub's Security tab does not turn the check green.

`.github/security-baseline.json` holds what was there when the scans came in.
For CodeQL it holds alert numbers only. Those findings do not turn the check
red; the summary of the weekly run lists them.

### Dependency updates

Renovate reads `renovate.json` and, once it is switched on for this repository,
looks for new versions weekly: the Maven packages and plugins of
`engine/pom.xml`, the npm packages of `ui/`, the runner images and the GitHub
Actions. It proposes a version after it has been out for seven days. A security
fix that GitHub raises an alert for can come at any time, without that wait.

| Update | What happens |
|---|---|
| Patch and minor versions of Maven packages and plugins, except H2 and Hibernate | One pull request for all of them, which merges itself when `ci-ok` is green |
| Patch and minor versions of the npm packages of `ui/` (yarn) | Waits for you, in one pull request. A security fix has its own |
| Hibernate, any version | Waits for you |
| Major versions, and minor versions of a `0.x` package | Waits for you |
| H2, the database engine, any version | Waits for you |
| GitHub Actions, Java, Node and runner images | Waits for you |

"Waits for you" includes security fixes.

The bot leaves a pull request alone once someone else has committed to it; merging it is then up to you.

**A merge deploys and publishes nothing.**

H2 waits because it writes the database of every installation. H2 2.2, 2.4 and
2.6 cannot open a database written by 2.1.214, the version in use, and the tests
start from an empty database, so `ci-ok` stays green. Merge such an update only
together with a migration for existing databases, like the one from 1.4.

Hibernate waits because the engine checks the database against its mapping when
it starts (`hbm2ddl.auto=validate`), and the tests use no database of an existing
installation. Before you merge such an update, start the engine with a copy of
one.

yarn updates wait because yarn 1 cannot keep to the seven days for a package
that an update brings in: a release of a few hours can come with it. Look at what
`ui/yarn.lock` gains before you merge.

A fix in an npm package that only another package needs does not arrive by
itself, because yarn 1 cannot raise such a package. To fix one, add an entry
under `resolutions` in `ui/package.json`.

### Left out

| Step | Why |
|---|---|
| Deployment | Assurance is a desktop application, so there is no server to deploy to. |
| Signed installers | The project has no signing certificates set up. |
| Installers built in CI | Not yet: each platform needs its own packaging run. |
| Minimum coverage | Coverage is reported without a required level. |

## License

Assurance is released under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).

See [`LICENSE.txt`](LICENSE.txt) for the full license text.

## Acknowledgments

Assurance includes a modified version of the `com.ibatis.common.jdbc.ScriptRunner` class from the Apache iBATIS project (the lineage that became [MyBatis](https://mybatis.org/)).

## IDE

Use any current Java IDE (IntelliJ IDEA, VS Code with Java extensions, Cursor, etc.) plus a TypeScript-aware editor for `ui/`. Legacy Spring Tool Suite project metadata may still exist under `engine/` for historical compatibility.

## Disclaimers

Assurance has been validated most thoroughly on macOS. Windows and Linux builds are supported in 2.0 via Electron Forge, but real-world compatibility has only been minimally varified.

**AI Acknowledgement:** The original version 1.x implementation was completely coded by hand. AI tooling and agents where used extensively to implement version 2.x of this project.

*Copyright © 2015–2026 [Mark Johnson](https://www.markallenjohnson.com)*
