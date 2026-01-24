import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, HelpCircle, Users } from "lucide-react";

export function LibraryPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const currentTab = location.pathname.includes("/personas")
    ? "personas"
    : location.pathname.includes("/questions")
    ? "questions"
    : "documents";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Library</h1>
        <p className="text-muted-foreground">
          Browse Q&A bank, personas, and event documents
        </p>
      </div>

      <Tabs
        value={currentTab}
        onValueChange={(value) => {
          if (value === "documents") navigate("/ir/library");
          else navigate(`/ir/library/${value}`);
        }}
      >
        <TabsList>
          <TabsTrigger value="documents" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Documents
          </TabsTrigger>
          <TabsTrigger value="questions" className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4" />
            Q&A Bank
          </TabsTrigger>
          <TabsTrigger value="personas" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Personas
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <Outlet />
    </div>
  );
}
