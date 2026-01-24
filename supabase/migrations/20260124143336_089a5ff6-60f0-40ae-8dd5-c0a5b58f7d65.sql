-- Drop the restrictive SELECT policy
DROP POLICY IF EXISTS "Users can view their own organization" ON public.organizations;

-- Create a policy that allows users to view orgs they just created OR belong to
CREATE POLICY "Users can view their organization"
ON public.organizations
FOR SELECT
TO authenticated
USING (
  id = get_user_org_id(auth.uid()) 
  OR 
  NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND organization_id IS NOT NULL)
);