# Select only dimensions triggered by the change

| Signal | Trace | Counterevidence and stopping point |
| --- | --- | --- |
| API or storage change | Old input, new reader, rollout order and rollback | Check version negotiation and migration guarantees for supported combinations |
| Async UI | Start, cancellation, disposal, late completion and supersession | Separate lifetime guards from ordering guarantees. Stop after checking all writers |
| Events and retries | Identity scope, ordering, duplicate delivery and crash between write and acknowledgement | Confirm transaction boundaries and deduplication lifetime |
| Access or privacy | Entry point, subject, object, check and output including logs | Verify enforcement on reachable paths before reporting missing local validation |
| Resource or performance | Actual cardinality, allocation lifetime, hot paths | Account for enforced limits and measurements. Do not extrapolate from syntax |
| Refactor or deletion | Public results, exceptions, side effects and implicit consumers | Compare observable behavior over supported inputs |
| Tests | Which bad implementation would still pass? | Check actual assertions and mandatory acceptance criteria before escalating |

For shared failure modes, present one minimal trace and list additional affected paths only if they change impact or remediation.
