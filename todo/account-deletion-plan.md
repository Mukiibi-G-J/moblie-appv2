# In-app account deletion plan (App Review guideline 5.1.1(v))

Status: built on feature/account-deletion in both repos (30 days). Not deployed. The decisions below are still open.

## What exists today
- Admins can deactivate another user (`authentication/user_management_views.py`, `destroy`): sets `is_active=False`, `terminated=True`. It keeps the personal data, so by itself it is not deletion.
- `company/views.py` blocks deactivating your own account.
- `Company` has `auto_drop_schema = True`: deleting a Company row drops that tenant's whole schema. Never call it directly from a user request.
- `CustomUser.token_valid_after` can invalidate existing tokens.

## Proposed behaviour
1. Staff user: delete own login. Remove name, email, phone, avatar, PIN and push tokens; replace the unique email/username/phone with placeholders; set inactive and terminated; invalidate tokens. Sales and ledger entries stay, linked to the anonymised user.
2. Company owner / last admin: either transfer ownership first, or request deletion of the whole company.
3. Company deletion: cancel billing, lock access, grace period, then a background job deletes the tenant, except records the law requires keeping.

## Backend
- `POST /api/auth/delete-account/` with password re-check; reject while impersonating.
- Service function in one transaction, plus an audit record without personal data.
- Company deletion request model, scheduled job, and a fresh verified backup before any schema drop.
- Tests: staff, last admin, wrong password, impersonation, old token rejected, posted sales intact.

## Mobile
- Profile > Delete account: what is deleted, what is kept, password, final confirmation.
- Clear the local SQLite data and tokens, warn about unsynced offline sales, return to sign-in.

## Decisions needed
1. How long must sales/EFRIS records be kept? Confirm with URA or an accountant.
2. Grace period before a company is deleted (suggested: 30 days).
3. May staff delete their own login, or only the company owner's account signs up in the app?
4. Who receives company deletion requests?

## Also update
- Privacy policy: name the data collected and the deletion steps.
- App Store review notes: where to find Delete account.
