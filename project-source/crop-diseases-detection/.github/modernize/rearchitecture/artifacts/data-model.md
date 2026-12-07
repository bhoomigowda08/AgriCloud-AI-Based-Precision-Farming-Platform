# Existing data model

The application currently persists client-side records rather than server-side database entities.

## Entities

- Crop scan/history record: inspection/scan identifier, crop, disease, confidence, model, timestamp, image references, status, and optional location/quality data; stored in localStorage and some scan documents in IndexedDB.
- Farm record: farm identifier, name, owner/location metadata, boundary coordinates, and fields/sectors; stored in localStorage.
- Field record: field identifier, farm association, name, crop, area, boundary and sector grid; stored in localStorage.
- Sector record: sector identifier, field association, crop/inspection status and optional latest inspection details; nested in field/farm records.
- Drone mission record: mission identifier, route/waypoints, timing, distance, status and telemetry; stored in localStorage.
- Edge statistics: processing counts/quality/latency telemetry; stored in localStorage.
- IndexedDB scan document: scan identifier, createdAt, crop, disease, confidence, treatment, prevention, execution tier, quality score, bandwidth saved, latency, and optional image overlays.

## Relationships

Farm has many fields; field has many sectors; an accepted inspection references farm, field, and sector IDs. Drone missions reference route/field context. The backend prediction result is the source of disease/confidence values; client persistence records the result without overwriting previous scans.

## Transaction boundaries

Browser writes are individual localStorage replacements of a JSON collection and IndexedDB `put` transactions per scan document. There is no database transaction spanning prediction, history, farm, and sector records. The backend performs read-only model inference for a request and does not persist prediction records.

## Key-entity preservation rule

Do not clear or rename existing localStorage keys, IndexedDB databases, object stores, fields, or API payload fields during branding/UI work.
