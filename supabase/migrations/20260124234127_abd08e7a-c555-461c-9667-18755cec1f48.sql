-- Delete duplicate entries, keeping only the most recent one per material_id
DELETE FROM document_content a
USING document_content b
WHERE a.material_id = b.material_id
  AND a.created_at < b.created_at;

-- Add unique constraint to prevent future duplicates
ALTER TABLE document_content 
ADD CONSTRAINT document_content_material_id_unique UNIQUE (material_id);