/**
 * PDF text extraction utilities
 * Backup implementation using pdf2json for Node.js compatibility
 */

import PDFParser from "pdf2json";

export interface PDFPage {
  page: number;
  text: string;
}

/**
 * Extract text from PDF using pdf2json (Node.js friendly)
 */
export function extractTextFromPDF(pdfPath: string): Promise<{
  pages: PDFPage[];
  numPages: number;
}> {
  return new Promise((resolve, reject) => {
    const pdfParser = new PDFParser();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    pdfParser.on("pdfParser_dataError", (errData: any) => {
      const error =
        errData instanceof Error ? errData : errData.parserError || errData;
      reject(error);
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    pdfParser.on("pdfParser_dataReady", (pdfData: any) => {
      try {
        const pages: PDFPage[] = [];

        // Extract text from each page
        if (pdfData.Pages) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          pdfData.Pages.forEach((page: any, index: number) => {
            const texts: string[] = [];

            // Extract text from all text elements on the page
            if (page.Texts) {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              page.Texts.forEach((textItem: any) => {
                if (textItem.R) {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  textItem.R.forEach((run: any) => {
                    if (run.T) {
                      // Decode URI-encoded text
                      const decodedText = decodeURIComponent(run.T);
                      texts.push(decodedText);
                    }
                  });
                }
              });
            }

            // Join all text with spaces
            const pageText = texts.join(" ").replace(/\s+/g, " ").trim();

            pages.push({
              page: index + 1,
              text: pageText,
            });
          });
        }

        resolve({
          pages,
          numPages: pages.length,
        });
      } catch (error) {
        reject(error);
      }
    });

    // Load PDF file
    pdfParser.loadPDF(pdfPath);
  });
}
