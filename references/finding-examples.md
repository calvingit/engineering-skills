# Calibration examples

- Confirmed blocker. A mandatory CSV export must preserve empty cells. The new writer drops falsy values before joining. For ["x", "", "z"] it produces x,z and shifts column three. Cite the filtering line and the export contract.
- Refuted. A helper indexes the first row. The only caller exits on an empty immutable snapshot before invoking it. Drop the claim unless another reachable caller exists.
- Uncertain. A new local date conversion depends on the business time zone. Two supported zones yield different invoice dates and no rule chooses one. Ask which zone governs the invoice. Do not assert the conversion is wrong.
- Non-blocking. A debug label truncates a long name in an optional diagnostic panel. The full value remains accessible and the owner explicitly accepts truncation for this release. Keep this separate from required behavior.
- Follow-up. F2 was closed because a worker serialized writes. A new parallel consumer invalidates that assumption. Reopen F2 with an interleaving that demonstrates loss. A different reviewer preferring a lock is insufficient.
