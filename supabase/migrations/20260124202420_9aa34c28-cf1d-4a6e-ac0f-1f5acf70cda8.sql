-- Drop the existing restrictive SELECT policy
DROP POLICY IF EXISTS "Users can view profiles in their organization" ON public.profiles;

-- Create a new policy that allows users to view their OWN profile (for onboarding)
-- AND view profiles in their organization (for team features)
CREATE POLICY "Users can view their own profile or org profiles"
ON public.profiles
FOR SELECT
USING (
  user_id = auth.uid() 
  OR organization_id = get_user_org_id(auth.uid())
);