from __future__ import annotations

import io
import re

from pypdf import PdfReader

MAX_PDF_BYTES = 10 * 1024 * 1024  # 10 MB cap (safe for Cloud Run & G50-80 memory)
MAX_PDF_PAGES = 25
MAX_EXTRACTED_CHARS = 12_000


class PDFExtractionError(ValueError):
    """Raised when an uploaded PDF cannot be safely parsed into lesson text."""


def _normalize_text(raw: str) -> str:
    cleaned = raw.replace("\x00", " ")
    cleaned = re.sub(r"[ \t]+", " ", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def extract_pdf_text(file_bytes: bytes, filename: str = "lesson.pdf") -> tuple[str, int, str]:
    """Extract bounded plain text from an uploaded PDF without writing raw bytes to disk.

    Returns (extracted_text, total_pages_read, short_summary_snippet).
    """
    if not file_bytes:
        raise PDFExtractionError("The uploaded PDF file is empty.")
    if len(file_bytes) > MAX_PDF_BYTES:
        raise PDFExtractionError("PDF is too large. Please upload a file under 10 MB.")
    if not file_bytes[:1024].lstrip().startswith(b"%PDF"):
        raise PDFExtractionError("That file does not look like a valid PDF document.")

    try:
        reader = PdfReader(io.BytesIO(file_bytes))
    except Exception as exc:
        raise PDFExtractionError(f"Could not read '{filename}'. Please try a different PDF.") from exc

    if reader.is_encrypted:
        try:
            decrypted = reader.decrypt("")
        except Exception:
            decrypted = 0
        if not decrypted:
            raise PDFExtractionError(
                "This PDF is password-protected. Please upload an unlocked study PDF."
            )

    total_pages = len(reader.pages)
    if total_pages == 0:
        raise PDFExtractionError("This PDF has no readable pages.")

    chunks: list[str] = []
    pages_read = 0
    total_chars = 0

    for page in reader.pages[:MAX_PDF_PAGES]:
        pages_read += 1
        try:
            page_text = page.extract_text() or ""
        except Exception:
            page_text = ""
        normalized = _normalize_text(page_text)
        if not normalized:
            continue
        remaining = MAX_EXTRACTED_CHARS - total_chars
        if remaining <= 0:
            break
        snippet = normalized[:remaining]
        chunks.append(f"[Page {pages_read}]\n{snippet}")
        total_chars += len(snippet)

    combined = "\n\n".join(chunks).strip()
    if len(combined) < 40:
        raise PDFExtractionError(
            "No selectable text was found in this PDF (it may be scanned images only). "
            "Please upload a text-based PDF."
        )

    # Compact preview snippet for Mission Fact File fallback
    flat = re.sub(r"\[Page \d+\]\s*", "", combined)
    flat = re.sub(r"\s+", " ", flat).strip()
    preview = flat[:260] + ("..." if len(flat) > 260 else "")
    return combined, total_pages, preview
