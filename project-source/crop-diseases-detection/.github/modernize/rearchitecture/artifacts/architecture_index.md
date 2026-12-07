# Architecture index

This index is not the full contract. Do not implement from this file alone; follow the artifact paths below.

## Implementation Guide

### Global artifacts

- `unit_graph.yaml`: read the assigned unit's trigger, anchors, dependencies, exported signatures, and shared refs.
- `migration_boundary.yaml`: use `must_rewrite` for implementation scope; `source_anchors` are not rewrite targets.
- `wire_contracts.yaml`: filter rows by `unit`; preserve frozen API and browser persistence contracts.
- `shared_modules.yaml`: filter rows by `used_by_units`; use the field whitelist and preserve the marked store strategies.
- `cross_unit_state.yaml`: filter flows where writer or reader matches the unit; runtime-confirm unmatched model readiness.

### UI units

Each UI unit must read its matching `units/<unit>/behavior.yaml`, `bindings.yaml`, and `unit_decomposition.yaml`. Behavior is the preservation contract; bindings covers routes/context/config; decomposition is advisory only and has `commit: false`. Completion evidence must list artifacts read, preserved effects/branches/errors, and build/test/runtime evidence.

Units: `splash`, `home`, `dashboard-scan`, `fields`, `farm-map`, `drone-operations`, `ai-assistant`, `result`, and `about`.

### API units

`inference-api` reads the model health/prediction contracts and must preserve `MODEL_NOT_READY`, validation errors, class mapping, and real inference only. `chat-api` reads the `/api/chat` contract and must preserve provider configuration/error behavior.

### Persistence unit

`persistence` owns the browser storage keys and IndexedDB schema. It must preserve existing records and must not clear, rename, or silently migrate data. Any future MongoDB integration requires a separate non-destructive bridge design.

### Verification evidence

Report the exact artifacts read, modified files, implemented `must_preserve` items, deferred work, frontend build/test output, Python test output, API health response, and whether a real checkpoint was available. Never report model accuracy or inference success without a real checkpoint and runtime call.
