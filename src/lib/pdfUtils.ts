import * as pdfjsLib from 'pdfjs-dist';

// Set the worker source for v3.x
pdfjsLib.GlobalWorkerOptions.workerSrc = '//cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

export async function extractTextFromPdf(file: File): Promise<string> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    
    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      throw new Error("Failed to read PDF file - file appears to be empty");
    }
    
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    
    // Add timeout for PDF loading
    const pdf = await Promise.race([
      loadingTask.promise,
      new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error("PDF loading timed out after 30 seconds")), 30000)
      )
    ]);
    
    if (!pdf || pdf.numPages === 0) {
      throw new Error("PDF appears to be empty or corrupted");
    }
    
    const textParts: string[] = [];
    
    for (let i = 1; i <= pdf.numPages; i++) {
      try {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items
          .map((item: any) => item.str ?? '')
          .join(' ');
        textParts.push(pageText);
      } catch (pageError) {
        console.warn(`Failed to extract text from page ${i}:`, pageError);
        // Continue with other pages instead of failing completely
      }
    }
    
    const extractedText = textParts.join('\n\n').trim();
    
    if (!extractedText) {
      throw new Error("No text content found in PDF. The file may be image-based or password protected.");
    }
    
    return extractedText;
  } catch (error) {
    console.error("PDF extraction error:", error);
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("Failed to extract text from PDF");
  }
}
