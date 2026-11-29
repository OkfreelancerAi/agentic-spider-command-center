# BTMX Matrix Nexus implementation contract

## Current UI and 3D topology
The Matrix page contains a React Three Fiber scene with eight visual nodes and explicit directed relationships:
SPIDER → RESEARCH → RISK → APPROVAL → AUDIT → VAULT, with Base and Solana read-only monitors feeding Risk.

The scene is a topology visualization only. Node health, CPU, queue size and task counts must be populated from authenticated worker heartbeats before being presented as live telemetry.

## Reputation points
BTMX is a non-financial, non-transferable reputation score. Point values are policy defaults in `lib/btmx/types.ts`; award points only after a proof has been independently validated and the award event has been durably recorded. No token, transfer, redemption, sale, yield or monetary value is implemented.

## Proof registry
A proof record must bind a user, task, canonical payload hash, evidence URL, verifier identity, verification status and timestamp. Store append-only audit events and enforce uniqueness on (task_id, user_id, proof_hash). A hash proves only that a payload matches a fingerprint; it does not prove the evidence is true.

## Backend boundary
The existing application is Next.js. The FastAPI backend in the proposed architecture is not currently present. Do not label API or worker features live until a backend, durable database, authenticated telemetry and worker deployment are configured.

## Obsidian
Vault folders are proposed as Agents, Jobs, Proofs, Knowledge, Research and Community. Export sanitized Markdown notes; never export secrets, credentials, private keys or unredacted personal data.

## Approval workflow
Task Found → User Completes → Proof Submitted → Validator Review → Human/authorized acceptance → Points Awarded → Vault Updated.
Bug bounty submissions must follow each program's scope and disclosure rules. No autonomous exploit execution or disclosure.
