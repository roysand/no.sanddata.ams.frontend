# Backlog: PowerUser role and Admin password reset (API spec 025)

Status: the API side is built on the API branch `feature/025-power-user-role` (spec 025, written 2026-12-16), and not
deployed yet. The web app needs the screens below. Run `speckit-specify` on this note when the API is live, and
remove or update the note then.

The full API contract is in the API repo: `specs/025-power-user-role/contracts/endpoints.md`. The rules and the
gate are in `AuthenticationGuide.md` there.

## What changes in the API

- **Three roles.** Every account has `User`; `PowerUser` and `Admin` are added on top, so `roles` can be
  `["User"]`, `["User", "PowerUser"]` or `["User", "Admin"]` (plus PowerUser too). Admin does not imply PowerUser:
  check for either.
- **A PowerUser** creates locations (they become the owner) and sets up the locations they own. A plain User only
  sees the locations they are linked to. `POST /api/locations`, `POST /api/meters` and `PUT /api/meters/{id}` now
  answer 403 to a plain User.
- **Who must change their password.** An account an Admin created, or whose password an Admin set, has
  `mustChangePassword: true`. Until it changes its own password, every call except these three answers 403
  `Auth.PasswordChangeRequired`:
  - `GET /api/auth/me`;
  - `POST /api/auth/refresh`;
  - `PUT /api/users/{own id}/password`.

  An Admin reset also ends the user's sessions: old access tokens get 401 and old refresh tokens fail.
- **E-mail changes are Admin only.** A non-Admin sending a changed `email` in `PUT /api/users/{id}` gets 400
  `User.EmailAdminOnly`. The name can still be changed by everyone.

## What the web app needs

1. **Create user: a role picker.** `POST /api/users` takes `role: "User" | "PowerUser"` (optional, default User).
   `CreateUserDialog.tsx` is the place. Tell the Admin the user must change the password at the first sign-in.
2. **A PowerUser switch on the user list.** `PUT` / `DELETE /api/users/{id}/roles/power-user`, both 204.
   - DELETE answers 409 `User.OwnsLocations` when the user owns a location and isn't an Admin. Show that the
     owner links must be moved first.
   - Linking a plain User as **owner** (`PUT /api/users/{id}/locations/{locationId}`) now answers 409
     `User.NotPowerUser`.
3. **Set password (Admin).** A dialog on the user list: `PUT /api/users/{id}/password` with only `newPassword`.
   - Explain that the user must change it at the next sign-in, and is signed out everywhere now.
   - For another Admin the API answers 403 `User.AdminPasswordReset`: hide or disable the action for Admins.
4. **"Change your password" screen.** Show it when:
   - login, refresh or `/api/auth/me` answers `mustChangePassword: true`;
   - or any call answers 403 with code `Auth.PasswordChangeRequired` (read `code` in the error body).

   The screen asks for the current password (the one the Admin gave) and a new one, and calls
   `PUT /api/users/{own id}/password`. After success the same token works again: re-read `/api/auth/me`, no new
   sign-in. Nothing else of the app should load before this, since every other call is refused.
5. **PowerUser setup pages, for own locations.** These used to be under the Admin pages; the owner routes below
   take the same bodies, so the existing Admin dialogs can probably be reused with another URL.

   | What | Owner route | Reuse |
   |---|---|---|
   | Create a location | `POST /api/locations` | `AddLocationDialog.tsx` |
   | Name, address, price zone, Norgespris agreement | `PUT /api/locations/{id}` (`zone`, `hasNorgesPriceAgreement` new, optional) | |
   | Pricing (grid tariff, markup, monthly fee, flags) | `GET` / `PUT /api/locations/{id}/pricing` | `EditLocationPricingDialog.tsx` |
   | Grid tariffs to pick from | `GET /api/grid-tariffs` | |
   | Meters: add, comment, off/on | `POST /api/meters`, `PUT /api/meters/{id}`, `PUT /api/meters/{id}/active` `{ isActive }` | `AddMeterDialog.tsx` |
   | Water heater: settings, connect, key expiry, remove | `GET /api/locations/{id}/water-heater/settings`, `PUT` / `DELETE /api/locations/{id}/water-heater`, `PUT …/water-heater/key-expiry` | `ConnectWaterHeaterDialog.tsx`, `KeyExpiryDialog.tsx`, `RemoveWaterHeaterDialog.tsx` |
   | High Demand on/off | `PUT` / `DELETE /api/locations/{id}/water-heater/high-demand` | |
   | Include the EV charger | `PUT /api/locations/{id}/ev-charger/include` | |
   | Viewers | `GET /api/locations/{id}/members`, `POST /api/locations/{id}/viewers` `{ email }`, `DELETE /api/locations/{id}/viewers/{userId}` | `LocationAccessList.tsx` |

   - A viewer of the location gets 403 on these, anyone else 404. Show the setup only to owners and Admins.
   - Adding a viewer: 404 `User.NotFound` when no active account has that e-mail, 409 `Location.AlreadyLinked`
     when they already have access. Removing an owner is 403 `Location.OwnerLinkAdminOnly`.
   - Connecting the EV charger stays Admin only (one Zaptec login for the whole system).
6. **Profile: name only for non-Admins.** Make the e-mail field read-only unless the caller is an Admin.

## Open questions for the spec

- Where the PowerUser's setup lives: the same Admin pages filtered to own locations, or a new "My locations" area.
- Whether a plain User should see a hint that an Admin can make them a PowerUser.
