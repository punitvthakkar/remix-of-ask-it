import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Loader2, Building2, Users, Briefcase } from 'lucide-react';
import { toast } from 'sonner';
import { AppRole } from '@/types/database';

type OnboardingStep = 'role' | 'organization';

export function OnboardingPage() {
  const [step, setStep] = useState<OnboardingStep>('role');
  const [selectedRole, setSelectedRole] = useState<'ir' | 'executive' | ''>('');
  const [organizationName, setOrganizationName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const handleRoleSubmit = () => {
    if (!selectedRole) {
      toast.error('Please select a role');
      return;
    }
    setStep('organization');
  };

  const handleOrganizationSubmit = async () => {
    if (!organizationName.trim()) {
      toast.error('Please enter your organization name');
      return;
    }

    if (!user) {
      toast.error('Not authenticated');
      return;
    }

    setIsLoading(true);

    try {
      // Create organization
      const { data: org, error: orgError } = await supabase
        .from('organizations')
        .insert({ name: organizationName.trim() })
        .select()
        .single();

      if (orgError) throw orgError;

      // Update profile with organization
      const { error: profileError } = await supabase
        .from('profiles')
        .upsert(
          {
            user_id: user.id,
            organization_id: org.id,
            email: user.email ?? '',
            full_name:
              (user.user_metadata?.full_name as string | undefined) ??
              (user.user_metadata?.name as string | undefined) ??
              null,
            avatar_url: (user.user_metadata?.avatar_url as string | undefined) ?? null,
          },
          { onConflict: 'user_id' }
        );

      if (profileError) throw profileError;

      // Assign role
      const role: AppRole = selectedRole === 'ir' ? 'ir_admin' : 'executive';
      const { error: roleError } = await supabase
        .from('user_roles')
        .insert({ user_id: user.id, role });

      if (roleError) throw roleError;

      await refreshProfile();

      toast.success('Welcome to Now Prepare!');
      
      // Navigate to appropriate dashboard
      if (selectedRole === 'ir') {
        navigate('/ir', { replace: true });
      } else {
        navigate('/exec', { replace: true });
      }
    } catch (error) {
      console.error('Onboarding error:', error);
      toast.error('Failed to complete setup. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">
            {step === 'role' ? 'Select Your Role' : 'Your Organization'}
          </CardTitle>
          <CardDescription>
            {step === 'role'
              ? 'Choose how you will use Now Prepare'
              : 'Enter your company information'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === 'role' ? (
            <div className="space-y-6">
              <RadioGroup
                value={selectedRole}
                onValueChange={(value) => setSelectedRole(value as 'ir' | 'executive')}
                className="space-y-4"
              >
                <div className="flex items-start space-x-4 rounded-lg border p-4 hover:bg-accent cursor-pointer">
                  <RadioGroupItem value="ir" id="ir" className="mt-1" />
                  <Label htmlFor="ir" className="flex-1 cursor-pointer">
                    <div className="flex items-center gap-2 font-medium">
                      <Users className="h-5 w-5 text-primary" />
                      IR Team Member
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Manage investor events, create Q&A banks, review executive practice
                      sessions, and provide coaching feedback.
                    </p>
                  </Label>
                </div>

                <div className="flex items-start space-x-4 rounded-lg border p-4 hover:bg-accent cursor-pointer">
                  <RadioGroupItem value="executive" id="executive" className="mt-1" />
                  <Label htmlFor="executive" className="flex-1 cursor-pointer">
                    <div className="flex items-center gap-2 font-medium">
                      <Briefcase className="h-5 w-5 text-primary" />
                      Executive
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Practice for investor meetings with AI personas, review briefing
                      materials, and track your preparation progress.
                    </p>
                  </Label>
                </div>
              </RadioGroup>

              <Button
                onClick={handleRoleSubmit}
                disabled={!selectedRole}
                className="w-full"
                size="lg"
              >
                Continue
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="organization">Organization Name</Label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="organization"
                    placeholder="Acme Corporation"
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    className="pl-9"
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => setStep('role')}
                  disabled={isLoading}
                  className="flex-1"
                >
                  Back
                </Button>
                <Button
                  onClick={handleOrganizationSubmit}
                  disabled={!organizationName.trim() || isLoading}
                  className="flex-1"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Setting up...
                    </>
                  ) : (
                    'Get Started'
                  )}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
