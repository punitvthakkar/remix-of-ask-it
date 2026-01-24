import { useState, useEffect } from "react";
import { ExternalLink, Download } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

interface DocumentViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document: {
    name: string;
    file_path: string;
    file_type?: string;
  } | null;
  bucket?: string;
}

export function DocumentViewer({
  open,
  onOpenChange,
  document,
  bucket = "decks",
}: DocumentViewerProps) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Fetch signed URL when dialog opens
  useEffect(() => {
    if (open && document) {
      setLoading(true);
      setSignedUrl(null);
      
      supabase.storage
        .from(bucket)
        .createSignedUrl(document.file_path, 3600)
        .then(({ data, error }) => {
          if (error) {
            console.error("Error creating signed URL:", error);
            setSignedUrl(null);
          } else {
            setSignedUrl(data?.signedUrl || null);
          }
        })
        .catch((err) => {
          console.error("Failed to get signed URL:", err);
          setSignedUrl(null);
        })
        .finally(() => {
          setLoading(false);
        });
    } else if (!open) {
      setSignedUrl(null);
    }
  }, [open, document, bucket]);

  const isPdf = document?.file_type?.toLowerCase().includes("pdf") ?? 
    document?.name.toLowerCase().endsWith(".pdf");

  const handleDownload = async () => {
    if (!document) return;
    
    const { data, error } = await supabase.storage
      .from(bucket)
      .download(document.file_path);

    if (error || !data) {
      console.error("Download error:", error);
      return;
    }

    const url = URL.createObjectURL(data);
    const a = window.document.createElement("a");
    a.href = url;
    a.download = document.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl h-[90vh] flex flex-col p-0">
        <div className="px-6 py-4 border-b flex-shrink-0">
          <div className="flex items-center justify-between">
            <DialogTitle className="truncate pr-4">{document?.name}</DialogTitle>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleDownload}>
                <Download className="h-4 w-4 mr-2" />
                Download
              </Button>
              {signedUrl && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(signedUrl, "_blank")}
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Open in new tab
                </Button>
              )}
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-hidden flex items-center justify-center">
          {loading ? (
            <div className="text-muted-foreground">Loading document...</div>
          ) : signedUrl ? (
            isPdf ? (
              <iframe
                src={signedUrl}
                className="w-full h-full border-0"
                title={document?.name}
              />
            ) : (
              <div className="text-center p-8">
                <p className="text-muted-foreground mb-4">
                  Preview not available for this file type.
                </p>
                <Button onClick={handleDownload}>
                  <Download className="h-4 w-4 mr-2" />
                  Download File
                </Button>
              </div>
            )
          ) : (
            <div className="text-muted-foreground">Failed to load document</div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}