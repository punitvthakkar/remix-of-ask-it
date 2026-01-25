

# Fix: Sign-In Flow for Returning Users

## Problem Summary

When you sign in, you are taken to the **onboarding page** even though you are a **fully onboarded returning user** with:
- An organization (org_id: `a390af4c-...`)
- Two roles: `ir_admin` and `executive`

The root cause is a **race condition** in the AuthContext where the `LoginPage` redirect logic fires **before** the profile and roles are fully loaded from the database.

## Technical Root Cause Analysis

```text
┌─────────────────────────────────────────────────────────────────────┐
│ CURRENT BROKEN FLOW                                                 │
├─────────────────────────────────────────────────────────────────────┤
│ 1. User clicks "Sign In"                                            │
│ 2. Supabase auth succeeds → user object exists                      │
│ 3. AuthContext sets user, then calls fetchProfileAndRoles()        │
│    └─ But this is async and SLOW (network latency)                  │
│ 4. LoginPage useEffect sees: user=exists, profile=null, roles=[]    │
│    └─ Condition: !profile?.organization_id → TRUE                   │
│    └─ Redirects to /onboarding IMMEDIATELY                          │
│ 5. Profile/roles finally load... but user is already on /onboarding │
└─────────────────────────────────────────────────────────────────────┘
```

The issue is in `AuthContext.tsx` line 138 where `fetchProfileAndRoles` is wrapped in `setTimeout(..., 0)`. This schedules the fetch **after** the current execution context, but doesn't block `isLoading` from becoming false.

## Solution

Implement a proper loading state that only becomes `false` **after** both authentication AND profile/roles are fully loaded.

### Step 1: Fix AuthContext Loading State

**File:** `src/contexts/AuthContext.tsx`

**Changes:**
1. Add an `isInitialized` state that tracks whether the **first complete load** is done
2. Keep `isLoading` true until profile and roles are fetched during initial auth
3. For the `onAuthStateChange` listener (which handles subsequent sign-ins), await the profile fetch before proceeding

```text
Before:
- isLoading = isAuthLoading || isProfileLoading
- Problem: isAuthLoading becomes false immediately after user is set

After:
- isLoading only becomes false after BOTH:
  a) Auth user is loaded
  b) Profile AND roles are fetched (if user exists)
```

### Step 2: Simplify LoginPage Redirect Logic

**File:** `src/components/auth/LoginPage.tsx`

The redirect logic is correct but the problem is timing. Once AuthContext is fixed, this logic will work:

```text
if (authLoading) return;  ← Now waits for profile/roles too
if (!user) return;        ← Stay on login page

// At this point, profile and roles are GUARANTEED to be loaded
if (roles.includes('ir_admin') || roles.includes('ir_member')) → /ir
else if (roles.includes('executive')) → /exec
else if (!profile?.organization_id) → /onboarding  ← Only true for NEW users
else → /ir
```

### Step 3: Fix RoleGuard for Onboarding Route

**File:** `src/components/auth/RoleGuard.tsx`

Add special handling for the onboarding route. Currently, `RoleGuard` with `requireAuth={true}` (for `/onboarding`) doesn't check if the user is ALREADY onboarded:

```text
Current: Anyone authenticated can access /onboarding
Fixed: Only users WITHOUT org_id can access /onboarding
       Users WITH org_id get redirected to their dashboard
```

This prevents fully onboarded users from accidentally landing on the onboarding page.

## Implementation Details

### AuthContext Changes

```typescript
// Key change: await profile fetch before setting loading to false
const initAuth = async () => {
  const { data: { session } } = await supabase.auth.getSession();
  setSession(session);
  setUser(session?.user ?? null);

  if (session?.user) {
    await fetchProfileAndRoles(session.user);  // AWAIT this
  }
  
  setIsAuthLoading(false);  // Only now set loading false
};
```

### RoleGuard Changes for Onboarding

```typescript
// Add redirect for already-onboarded users trying to access /onboarding
if (requireAuth && !allowedRoles && user && profile?.organization_id && roles.length > 0) {
  // User is fully onboarded but trying to access /onboarding
  if (roles.includes('ir_admin') || roles.includes('ir_member')) {
    return <Navigate to="/ir" replace />;
  }
  return <Navigate to="/exec" replace />;
}
```

## Expected Result After Fix

```text
┌─────────────────────────────────────────────────────────────────────┐
│ FIXED FLOW FOR RETURNING USERS                                      │
├─────────────────────────────────────────────────────────────────────┤
│ 1. User clicks "Sign In"                                            │
│ 2. LoginPage shows loading spinner (authLoading = true)             │
│ 3. Supabase auth succeeds                                           │
│ 4. AuthContext fetches profile + roles                              │
│ 5. authLoading becomes false ONLY AFTER profile/roles loaded        │
│ 6. LoginPage sees: roles=['ir_admin','executive'], profile.org=set  │
│ 7. Redirect to /ir (first matching role)                            │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│ FIXED FLOW FOR NEW USERS                                            │
├─────────────────────────────────────────────────────────────────────┤
│ 1. User signs up / signs in for first time                          │
│ 2. LoginPage shows loading spinner                                  │
│ 3. AuthContext fetches profile (exists) + roles (empty)             │
│ 4. profile.organization_id = null, roles = []                       │
│ 5. Redirect to /onboarding                                          │
└─────────────────────────────────────────────────────────────────────┘
```

## Files to Modify

| File | Change |
|------|--------|
| `src/contexts/AuthContext.tsx` | Fix loading state to await profile/roles |
| `src/components/auth/LoginPage.tsx` | Minor cleanup of redirect logic |
| `src/components/auth/RoleGuard.tsx` | Add guard to redirect onboarded users away from /onboarding |

## Custom Rule Definition

Per your request for "custom" onboarding trigger:
- **New user** = a user with EITHER `organization_id = null` OR `roles.length = 0`
- **Returning user** = a user with BOTH `organization_id` set AND at least one role assigned

This ensures that if onboarding partially fails (e.g., org created but role not assigned), the user will be sent back to onboarding to complete setup.

