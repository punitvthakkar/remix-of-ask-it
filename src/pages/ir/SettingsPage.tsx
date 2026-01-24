import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Building2, Bell, Palette, Shield, Loader2, Bug, RotateCcw } from "lucide-react";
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
import { useTour, IR_DASHBOARD_TOUR } from "@/components/tour";
import type { Organization, AppRole } from "@/types/database";

export function SettingsPage() {
  const navigate = useNavigate();
  const { profile, user, roles, refreshProfile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { startTour, isTourCompleted } = useTour();
  const [isDevOpen, setIsDevOpen] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const [isResettingTour, setIsResettingTour] = useState(false);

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

  // Simply add the role if missing, then navigate
  const goToInterface = async (targetRole: AppRole) => {
    if (!user?.id) return;
    setIsSwitching(true);

    try {
      const hasRole = roles.includes(targetRole);
      
      if (!hasRole) {
        // Just add the role (user can have multiple)
        const { error } = await supabase
          .from("user_roles")
          .insert({ user_id: user.id, role: targetRole });

        if (error && !error.message.includes("duplicate")) throw error;
        await refreshProfile();
      }
      
      // Navigate to the interface
      if (targetRole === "executive") {
        navigate("/exec", { replace: true });
      } else {
        navigate("/ir", { replace: true });
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSwitching(false);
    }
  };

  const hasIRRole = roles.includes("ir_admin") || roles.includes("ir_member");
  const hasExecRole = roles.includes("executive");

  const resetTour = async () => {
    if (!user?.id) return;
    setIsResettingTour(true);
    try {
      await supabase
        .from("user_tour_progress")
        .delete()
        .eq("user_id", user.id)
        .eq("tour_id", "ir-dashboard");
      
      queryClient.invalidateQueries({ queryKey: ["tour-progress"] });
      toast({ title: "Tour reset! Navigate to the dashboard to see it again." });
    } catch (error: any) {
      toast({ title: "Error resetting tour", description: error.message, variant: "destructive" });
    } finally {
      setIsResettingTour(false);
    }
  };

  const restartTourNow = () => {
    navigate("/ir");
    // Small delay to ensure navigation completes before tour starts
    setTimeout(() => {
      startTour("ir-dashboard", IR_DASHBOARD_TOUR);
    }, 100);
  };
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
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Theme customization options coming soon...
              </p>
              
              <Separator />
              
              <div className="space-y-2">
                <Label>App Walkthrough</Label>
                <p className="text-sm text-muted-foreground mb-2">
                  Restart the interactive tour to learn about app features
                </p>
                <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={restartTourNow}
                  >
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Restart Tour Now
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={resetTour}
                    disabled={isResettingTour}
                  >
                    {isResettingTour && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Reset Tour Progress
                  </Button>
                </div>
              </div>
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
                  Your roles: <span className="font-mono">{roles.join(", ") || "none"}</span>
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant={hasIRRole ? "default" : "outline"}
                    disabled={isSwitching}
                    onClick={() => goToInterface("ir_admin")}
                  >
                    {isSwitching && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                    Go to IR
                  </Button>
                  <Button
                    size="sm"
                    variant={hasExecRole ? "default" : "outline"}
                    disabled={isSwitching}
                    onClick={() => goToInterface("executive")}
                  >
                    {isSwitching && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                    Go to Executive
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
