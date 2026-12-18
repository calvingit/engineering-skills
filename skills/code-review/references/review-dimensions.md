# Select only dimensions triggered by the change

| Signal | Trace | Counterevidence and stopping point |
| --- | --- | --- |
| Requirement or workflow | Map each affected acceptance criterion to a reachable path, including cancellation, partial failure and recovery | Compare baseline behavior and explicit exclusions. Distinguish missing requirements from missing implementation |
| UI or interaction | Trace input, loading, empty, success and error states, focus, accessibility and layout across supported contexts | Check actual captures or interactions where available. State what static inspection and tests cannot establish |
| Architecture or ownership | Trace dependency direction, state writers, duplicated rules and boundary contracts | Check enforced invariants and project rules. Require a specific failure or maintenance cost beyond stylistic preference |
| API or storage change | Old input, new reader, rollout order and rollback | Check version negotiation and migration guarantees for supported combinations |
| Async UI | Start, cancellation, disposal, late completion and supersession | Separate lifetime guards from ordering guarantees. Stop after checking all writers |
| Events and retries | Identity scope, ordering, duplicate delivery and crash between write and acknowledgement | Confirm transaction boundaries and deduplication lifetime |
| Access or privacy | Entry point, subject, object, check and output including logs | Verify enforcement on reachable paths before reporting missing local validation |
| Resource or performance | Actual cardinality, allocation lifetime, hot paths | Account for enforced limits and measurements. Do not extrapolate from syntax |
| Refactor or deletion | Public results, exceptions, side effects and implicit consumers | Compare observable behavior over supported inputs |
| Tests | Which bad implementation would still pass? | Check actual assertions and mandatory acceptance criteria before escalating |

For shared failure modes, present one minimal trace and list additional affected paths only if they change impact or remediation.
