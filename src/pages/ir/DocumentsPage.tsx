import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText, Upload, Search, FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/shared/EmptyState";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface StorageFile {
  name: string;
  id: string;
  updated_at: string;
  created_at: string;
  last_accessed_at: string;
  metadata: Record<string, any>;
}

export function DocumentsPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  const { data: documents, isLoading, refetch } = useQuery({
    queryKey: ["documents", profile?.organization_id],
    queryFn: async () => {
      if (!profile?.organization_id) return [];
      
      const { data, error } = await supabase.storage
        .from("documents")
        .list(profile.organization_id);

      if (error) throw error;
      return data as StorageFile[];
    },
    enabled: !!profile?.organization_id,
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile?.organization_id) return;

    setIsUploading(true);
    try {
      const filePath = `${profile.organization_id}/${Date.now()}_${file.name}`;
      const { error } = await supabase.storage
        .from("documents")
        .upload(filePath, file);

      if (error) throw error;
      toast({ title: "Document uploaded successfully" });
      refetch();
    } catch (error: any) {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const filteredDocuments = documents?.filter((doc) =>
    doc.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getFileIcon = (name: string) => {
    const ext = name.split(".").pop()?.toLowerCase();
    return <FileText className="h-8 w-8 text-muted-foreground" />;
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return "Unknown size";
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    return `${(kb / 1024).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search documents..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div>
          <input
            type="file"
            id="doc-upload"
            className="hidden"
            accept=".pdf,.doc,.docx,.pptx,.xlsx"
            onChange={handleUpload}
          />
          <Button asChild disabled={isUploading}>
            <label htmlFor="doc-upload" className="cursor-pointer">
              <Upload className="mr-2 h-4 w-4" />
              Upload Document
            </label>
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      ) : !filteredDocuments?.length ? (
        <EmptyState
          icon={FolderOpen}
          title="No documents yet"
          description="Upload your first document to get started"
          action={
            <Button asChild>
              <label htmlFor="doc-upload" className="cursor-pointer">
                <Upload className="mr-2 h-4 w-4" />
                Upload Document
              </label>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredDocuments.map((doc) => (
            <Card key={doc.id} className="hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="flex items-center gap-4 p-4">
                {getFileIcon(doc.name)}
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">
                    {doc.name.replace(/^\d+_/, "")}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(doc.created_at), "MMM d, yyyy")}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
