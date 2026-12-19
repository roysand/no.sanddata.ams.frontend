# Data Model: Download the Bill as an Excel Invoice

Nothing is stored. In-memory shapes only.

| Shape           | Fields                                               | Notes                                                                                |
| --------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Press arguments | `locationId`, `locationName`, `month` (`yyyy-MM`)    | Taken at the moment of the press, so a later month step does not change the request. |
| Download state  | idle, busy (`isPending`), error (`ApiError` message) | From the mutation; the error is cleared by `reset()` at the next press.              |
| File name       | `ams-invoice-<slug>-<yyyy-MM>.xlsx`                  | `slug` from `locationSlug(name)`.                                                    |
| Answer          | `Blob` (xlsx) or the API's JSON error                | The gateway returns the blob only for a successful answer.                           |

Button rules: disabled while the bill loads, when the month has no readings, and while a request runs.
