-- Create document_content table to cache extracted text from materials
CREATE TABLE public.document_content (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID NOT NULL REFERENCES public.event_materials(id) ON DELETE CASCADE,
  extracted_text TEXT NOT NULL,
  summary TEXT,
  token_count INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Add index for faster lookups
CREATE INDEX idx_document_content_material_id ON public.document_content(material_id);

-- Enable RLS
ALTER TABLE public.document_content ENABLE ROW LEVEL SECURITY;

-- RLS policies for document_content
CREATE POLICY "IR users can manage document content"
ON public.document_content
FOR ALL
USING (
  is_ir_user(auth.uid()) AND 
  EXISTS (
    SELECT 1 FROM event_materials em
    JOIN events e ON e.id = em.event_id
    WHERE em.id = document_content.material_id
    AND e.organization_id = get_user_org_id(auth.uid())
  )
);

CREATE POLICY "Users can view document content for org events"
ON public.document_content
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM event_materials em
    JOIN events e ON e.id = em.event_id
    WHERE em.id = document_content.material_id
    AND e.organization_id = get_user_org_id(auth.uid())
  )
);

-- Add sample_questions column to personas for storing actual questions from transcripts
ALTER TABLE public.personas ADD COLUMN sample_questions JSONB DEFAULT '[]'::jsonb;

-- Add updated_at trigger for document_content
CREATE TRIGGER update_document_content_updated_at
BEFORE UPDATE ON public.document_content
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();