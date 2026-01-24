import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Building2, Bell, Palette, Shield, Loader2, Bug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { Organization, AppRole } from "@/types/database";

export function SettingsPage() {
  const navigate = useNavigate();
  const { profile, user, roles, refreshProfile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isDevOpen, setIsDevOpen] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);

  const { data: organization, isLoading } = useQuery({
    queryKey: ["organization", profile?.organization_id],
    queryFn: async () => {
      if (!profile?.organization_id) return null;
      const { data, error } = await supabase
        .from("organizations")
        .select("*")
        .eq("id", profile.organization_id)
        .single();

      if (error) throw error;
      return data as Organization;
    },
    enabled: !!profile?.organization_id,
  });

  const [orgName, setOrgName] = useState("");
  const [notifications, setNotifications] = useState({
    emailDigest: true,
    sessionReminders: true,
    eventUpdates: true,
  });

  const updateOrganization = useMutation({
    mutationFn: async () => {
      if (!profile?.organization_id) throw new Error("No organization");
      const { error } = await supabase
        .from("organizations")
        .update({ name: orgName })
        .eq("id", profile.organization_id);

      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Organization updated" });
      queryClient.invalidateQueries({ queryKey: ["organization"] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Initialize form when org loads
  useState(() => {
    if (organization) {
      setOrgName(organization.name);
    }
  });

  const switchRole = async (newRole: AppRole) => {
    if (!user?.id) return;
    setIsSwitching(true);

    try {
      // Get current roles to find the one to update
      const { data: existingRoles } = await supabase
        .from("user_roles")
        .select("id")
        .eq("user_id", user.id)
        .limit(1);

      if (existingRoles && existingRoles.length > 0) {
        // Update existing role
        const { error: updateError } = await supabase
          .from("user_roles")
          .update({ role: newRole })
          .eq("id", existingRoles[0].id);

        if (updateError) throw updateError;
      } else {
        // Insert new role if none exists
        const { error: insertError } = await supabase
          .from("user_roles")
          .insert({ user_id: user.id, role: newRole });

        if (insertError) throw insertError;
      }

      await refreshProfile();
      
      toast({ title: `Switched to ${newRole} role` });
      
      // Navigate to appropriate dashboard
      if (newRole === "executive") {
        navigate("/exec", { replace: true });
      } else {
        navigate("/ir", { replace: true });
      }
    } catch (error: any) {
      toast({
        title: "Error switching role",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSwitching(false);
    }
  };

  const currentRole = roles.includes("ir_admin")
    ? "ir_admin"
    : roles.includes("ir_member")
    ? "ir_member"
    : roles.includes("executive")
    ? "executive"
    : "none";


  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Manage your organization and preferences
        </p>
      </div>

      <Tabs defaultValue="organization" className="space-y-4">
        <TabsList>
          <TabsTrigger value="organization" className="flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            Organization
          </TabsTrigger>
          <TabsTrigger value="notifications" className="flex items-center gap-2">
            <Bell className="h-4 w-4" />
            Notifications
          </TabsTrigger>
          <TabsTrigger value="appearance" className="flex items-center gap-2">
            <Palette className="h-4 w-4" />
            Appearance
          </TabsTrigger>
          <TabsTrigger value="security" className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Security
          </TabsTrigger>
        </TabsList>

        <TabsContent value="organization" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Organization Details</CardTitle>
              <CardDescription>
                Update your organization's information
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isLoading ? (
                <div className="h-20 bg-muted animate-pulse rounded-lg" />
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="org-name">Organization Name</Label>
                    <Input
                      id="org-name"
                      value={orgName || organization?.name || ""}
                      onChange={(e) => setOrgName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org-logo">Logo URL</Label>
                    <Input
                      id="org-logo"
                      placeholder="https://example.com/logo.png"
                      defaultValue={organization?.logo_url || ""}
                    />
                  </div>
                  <Button
                    onClick={() => updateOrganization.mutate()}
                    disabled={updateOrganization.isPending}
                  >
                    {updateOrganization.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Save Changes
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>
                Choose what notifications you receive
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Email Digest</Label>
                  <p className="text-sm text-muted-foreground">
                    Receive a daily summary of activity
                  </p>
                </div>
                <Switch
                  checked={notifications.emailDigest}
                  onCheckedChange={(checked) =>
                    setNotifications({ ...notifications, emailDigest: checked })
                  }
                />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Session Reminders</Label>
                  <p className="text-sm text-muted-foreground">
                    Get reminded before scheduled practice sessions
                  </p>
                </div>
                <Switch
                  checked={notifications.sessionReminders}
                  onCheckedChange={(checked) =>
                    setNotifications({
                      ...notifications,
                      sessionReminders: checked,
                    })
                  }
                />
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Event Updates</Label>
                  <p className="text-sm text-muted-foreground">
                    Notifications about event changes
                  </p>
                </div>
                <Switch
                  checked={notifications.eventUpdates}
                  onCheckedChange={(checked) =>
                    setNotifications({ ...notifications, eventUpdates: checked })
                  }
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="appearance" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>
                Customize the look and feel
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Theme customization options coming soon...
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Security</CardTitle>
              <CardDescription>
                Manage security settings and access
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>SSO Configuration</Label>
                <p className="text-sm text-muted-foreground">
                  Google OAuth is configured for this organization
                </p>
              </div>
              <Separator />
              <div className="space-y-2">
                <Label>Session Management</Label>
                <Button variant="outline">View Active Sessions</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Hidden dev tools - triple click to reveal */}
      <div className="mt-12 pt-8 border-t border-dashed border-muted">
        <Collapsible open={isDevOpen} onOpenChange={setIsDevOpen}>
          <CollapsibleTrigger asChild>
            <button className="flex items-center gap-2 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors">
              <Bug className="h-3 w-3" />
              <span>Dev Tools</span>
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-4">
            <Card className="border-dashed">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Role Switcher</CardTitle>
                <CardDescription className="text-xs">
                  Test different user experiences
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  Current role: <span className="font-mono">{currentRole}</span>
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant={currentRole === "ir_admin" ? "default" : "outline"}
                    disabled={isSwitching || currentRole === "ir_admin"}
                    onClick={() => switchRole("ir_admin")}
                  >
                    {isSwitching && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                    IR Admin
                  </Button>
                  <Button
                    size="sm"
                    variant={currentRole === "executive" ? "default" : "outline"}
                    disabled={isSwitching || currentRole === "executive"}
                    onClick={() => switchRole("executive")}
                  >
                    {isSwitching && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                    Executive
                  </Button>
                </div>
              </CardContent>
            </Card>
          </CollapsibleContent>
        </Collapsible>
      </div>
    </div>
  );
}
