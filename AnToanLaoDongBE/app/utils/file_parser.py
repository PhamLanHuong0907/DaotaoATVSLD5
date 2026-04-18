import os
import math

from PyPDF2 import PdfReader
from docx import Document as DocxDocument
from openpyxl import load_workbook


class ParseResult:
    """Result of file parsing with page-level granularity."""

    def __init__(self, pages: list[str], page_count: int | None = None):
        self.pages = pages
        self.page_count = page_count or len(pages)

    @property
    def full_text(self) -> str:
        return "\n\n".join(self.pages)

    @property
    def total_chars(self) -> int:
        return sum(len(p) for p in self.pages)

    def get_chunks(self, max_chars_per_chunk: int = 30000) -> list[str]:
        """
        Split pages into chunks, each under max_chars_per_chunk.
        Keeps whole pages together - never splits mid-page.
        """
        chunks = []
        current_chunk_parts = []
        current_size = 0

        for page in self.pages:
            page_len = len(page)

            # If a single page exceeds the limit, it becomes its own chunk
            if page_len > max_chars_per_chunk:
                # Flush current chunk first
                if current_chunk_parts:
                    chunks.append("\n\n".join(current_chunk_parts))
                    current_chunk_parts = []
                    current_size = 0
                # Split the large page into sub-chunks by paragraphs
                for sub in _split_large_text(page, max_chars_per_chunk):
                    chunks.append(sub)
                continue

            # Adding this page would exceed limit -> flush current chunk
            if current_size + page_len > max_chars_per_chunk and current_chunk_parts:
                chunks.append("\n\n".join(current_chunk_parts))
                current_chunk_parts = []
                current_size = 0

            current_chunk_parts.append(page)
            current_size += page_len

        # Flush remaining
        if current_chunk_parts:
            chunks.append("\n\n".join(current_chunk_parts))

        return chunks


def _split_large_text(text: str, max_chars: int) -> list[str]:
    """Split a very large text block by paragraphs, keeping under max_chars."""
    paragraphs = text.split("\n")
    chunks = []
    current = []
    current_size = 0

    for para in paragraphs:
        if current_size + len(para) > max_chars and current:
            chunks.append("\n".join(current))
            current = []
            current_size = 0
        current.append(para)
        current_size += len(para)

    if current:
        chunks.append("\n".join(current))
    return chunks


class FileParser:
    MIME_PDF = "application/pdf"
    MIME_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    MIME_DOC = "application/msword"
    MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    MIME_XLS = "application/vnd.ms-excel"
    MIME_TXT = "text/plain"

    @staticmethod
    def extract(file_path: str, mime_type: str) -> ParseResult:
        """Extract text from file, returning page-level results."""
        if mime_type == FileParser.MIME_PDF:
            return FileParser._extract_pdf(file_path)
        elif mime_type in (FileParser.MIME_DOCX, FileParser.MIME_DOC):
            return FileParser._extract_docx(file_path)
        elif mime_type in (FileParser.MIME_XLSX, FileParser.MIME_XLS):
            return FileParser._extract_xlsx(file_path)
        elif mime_type.startswith("text/"):
            return FileParser._extract_txt(file_path)
        else:
            raise ValueError(f"Unsupported file type: {mime_type}")

    # Keep backward-compatible method
    @staticmethod
    def extract_text(file_path: str, mime_type: str) -> tuple[str, int | None]:
        result = FileParser.extract(file_path, mime_type)
        return result.full_text, result.page_count

    @staticmethod
    def _extract_pdf(file_path: str) -> ParseResult:
        reader = PdfReader(file_path)
        pages = []
        for i, page in enumerate(reader.pages):
            text = page.extract_text()
            if text and text.strip():
                pages.append(f"[Trang {i + 1}]\n{text}")
        return ParseResult(pages=pages, page_count=len(reader.pages))

    @staticmethod
    def _extract_docx(file_path: str) -> ParseResult:
        doc = DocxDocument(file_path)
        # Group paragraphs into "pages" of ~2000 chars each (DOCX has no real pages)
        all_paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]

        pages = []
        current_page = []
        current_size = 0
        page_num = 1

        for para in all_paragraphs:
            current_page.append(para)
            current_size += len(para)
            if current_size >= 2000:
                pages.append(f"[Phần {page_num}]\n" + "\n\n".join(current_page))
                current_page = []
                current_size = 0
                page_num += 1

        if current_page:
            pages.append(f"[Phần {page_num}]\n" + "\n\n".join(current_page))

        return ParseResult(pages=pages)

    @staticmethod
    def _extract_xlsx(file_path: str) -> ParseResult:
        wb = load_workbook(file_path, read_only=True)
        pages = []
        for sheet_name in wb.sheetnames:
            ws = wb[sheet_name]
            rows_text = []
            for row in ws.iter_rows(values_only=True):
                cells = [str(cell) if cell is not None else "" for cell in row]
                line = " | ".join(cells).strip()
                if line and not all(c in "| " for c in line):
                    rows_text.append(line)
            if rows_text:
                pages.append(f"[Sheet: {sheet_name}]\n" + "\n".join(rows_text))
        wb.close()
        return ParseResult(pages=pages)

    @staticmethod
    def _extract_txt(file_path: str) -> ParseResult:
        with open(file_path, "r", encoding="utf-8") as f:
            text = f.read()
        # Split into ~2000 char chunks
        chunk_size = 2000
        pages = []
        for i in range(0, len(text), chunk_size):
            chunk = text[i:i + chunk_size]
            if chunk.strip():
                pages.append(chunk)
        return ParseResult(pages=pages if pages else [text])

    @staticmethod
    def get_mime_type(filename: str) -> str:
        ext = os.path.splitext(filename)[1].lower()
        mime_map = {
            ".pdf": FileParser.MIME_PDF,
            ".docx": FileParser.MIME_DOCX,
            ".doc": FileParser.MIME_DOC,
            ".xlsx": FileParser.MIME_XLSX,
            ".xls": FileParser.MIME_XLS,
            ".txt": FileParser.MIME_TXT,
        }
        return mime_map.get(ext, "application/octet-stream")
