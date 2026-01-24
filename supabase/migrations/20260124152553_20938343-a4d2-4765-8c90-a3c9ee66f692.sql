-- Drop existing policy and recreate with proper INSERT/UPDATE/DELETE policies
DROP POLICY IF EXISTS "IR users can manage custom personas" ON public.personas;

-- Allow IR users to insert new personas
CREATE POLICY "IR users can insert personas"
ON public.personas
FOR INSERT
TO authenticated
WITH CHECK (
  is_preset = false 
  AND organization_id = get_user_org_id(auth.uid()) 
  AND is_ir_user(auth.uid())
);

-- Allow IR users to update their org's custom personas
CREATE POLICY "IR users can update personas"
ON public.personas
FOR UPDATE
TO authenticated
USING (
  is_preset = false 
  AND organization_id = get_user_org_id(auth.uid()) 
  AND is_ir_user(auth.uid())
)
WITH CHECK (
  is_preset = false 
  AND organization_id = get_user_org_id(auth.uid()) 
  AND is_ir_user(auth.uid())
);

-- Allow IR users to delete their org's custom personas
CREATE POLICY "IR users can delete personas"
ON public.personas
FOR DELETE
TO authenticated
USING (
  is_preset = false 
  AND organization_id = get_user_org_id(auth.uid()) 
  AND is_ir_user(auth.uid())
);