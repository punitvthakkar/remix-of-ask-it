
# Sign-In Flow Fix Plan

## Summary
The sign-in flow has significant timing and race condition issues that cause delays and repeated rendering. The core problems are:
1. Loading state is set to false before profile/roles finish loading
2. Redirect logic can't distinguish between "still loading" vs "no data exists"
3. Double-fetching from both auth listener and getSession

---

## Step 1: Fix AuthContext Loading State Management

**File:** `src/contexts/AuthContext.tsx`

**Problem:** `isLoading` is set to `false` immediately after auth state changes, before profile and roles are fetched.

**Solution:** Track loading state properly by:
- Adding a separate `isProfileLoading` state
- Only setting `isLoading` to false after BOTH auth AND profile/roles are ready
- Using a flag to prevent double-initialization from both `onAuthStateChange` and `getSession`

```text
Changes:
- Add `isProfileLoading` state variable
- Modify `fetchProfileAndRoles` to set this state
- Compute final `isLoading` as: authLoading OR isProfileLoading
- Add initialization flag to prevent double-fetching
```

---

## Step 2: Simplify LoginPage Redirect Logic

**File:** `src/components/auth/LoginPage.tsx`

**Problem:** The current logic tries to wait for profile/roles by checking if both are empty, but this is ambiguous.

**Solution:** Wait for `isLoading` to be definitively false (which now includes profile loading), then make clear redirect decisions:
- If user has roles → redirect based on role
- If user has profile but no roles → redirect to IR (edge case)
- If user has no profile → redirect to onboarding

```text
Changes:
- Remove the ambiguous "profile === null && roles.length === 0" check
- Rely on the improved `isLoading` which now waits for profile/roles
- Simplify redirect conditions
```

---

## Step 3: Add forwardRef to Skeleton and EventCard (Bonus Fix)

**Files:** 
- `src/components/ui/skeleton.tsx`
- `src/components/shared/EventCard.tsx`

**Problem:** Console warnings about function components not being given refs.

**Solution:** Wrap both components with `React.forwardRef` to eliminate warnings:

```text
Skeleton:
- Convert to forwardRef pattern
- Add displayName

EventCard:
- Convert to forwardRef pattern
- Forward ref to the Card component
- Add displayName
```

---

## Technical Details

### AuthContext Changes (Detailed)

```typescript
// Add new state
const [isInitialized, setIsInitialized] = useState(false);
const [isProfileLoading, setIsProfileLoading] = useState(false);

// Modify fetchProfileAndRoles
const fetchProfileAndRoles = async (authUser: User) => {
  setIsProfileLoading(true);
  try {
    // ... existing fetch logic
  } finally {
    setIsProfileLoading(false);
  }
};

// Modify useEffect
useEffect(() => {
  let initialized = false;
  
  const initAuth = async () => {
    if (initialized) return;
    initialized = true;
    
    const { data: { session } } = await supabase.auth.getSession();
    setSession(session);
    setUser(session?.user ?? null);
    
    if (session?.user) {
      await fetchProfileAndRoles(session.user);
    }
    
    setIsLoading(false);
    setIsInitialized(true);
  };

  const { data: { subscription } } = supabase.auth.onAuthStateChange(
    async (event, currentSession) => {
      // Only handle changes AFTER initial load
      if (!isInitialized) return;
      
      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      
      if (currentSession?.user) {
        await fetchProfileAndRoles(currentSession.user);
      } else {
        setProfile(null);
        setRoles([]);
      }
    }
  );

  initAuth();

  return () => subscription.unsubscribe();
}, []);

// Exposed loading state combines both
const combinedIsLoading = isLoading || isProfileLoading;
```

### LoginPage Changes (Detailed)

```typescript
useEffect(() => {
  // Wait for auth AND profile to finish loading
  if (authLoading) return;
  if (!user) return; // Not logged in, stay on login page
  
  // Now we're sure isLoading is false AND profile/roles are loaded
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname;
  
  if (from) {
    navigate(from, { replace: true });
  } else if (roles.includes('ir_admin') || roles.includes('ir_member')) {
    navigate('/ir', { replace: true });
  } else if (roles.includes('executive')) {
    navigate('/exec', { replace: true });
  } else if (!profile?.organization_id) {
    navigate('/onboarding', { replace: true });
  } else {
    // Has org but no recognized roles - unusual, default to IR
    navigate('/ir', { replace: true });
  }
}, [user, profile, roles, authLoading, navigate, location]);
```

---

## Expected Outcome

After these changes:
1. Sign-in will wait properly for profile and roles to load before redirecting
2. No more repeated re-renders of the login form
3. Clear, predictable redirect behavior
4. Console warnings about refs will be eliminated
5. Faster perceived login as the loading state accurately reflects readiness
