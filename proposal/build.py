"""Render proposal.html -> PDF with headless Chrome, then fill TOC page numbers."""
import re, subprocess, sys, pathlib
import fitz

HERE = pathlib.Path(__file__).parent
SRC = HERE / "proposal.html"
TMP = HERE / "_toc.html"
OUT = HERE / "跨境零售电商平台建设方案.pdf"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

HEADINGS = ["执行摘要", "项目背景与建设目标", "平台总体架构", "三端功能规划", "六大业务模块",
            "支付与结算方案", "跨境运营与合规要点", "技术方案", "实施计划与交付",
            "合作模式与运维保障", "需甲方确认的事项"]


def render(html: pathlib.Path, pdf: pathlib.Path):
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                    "--allow-file-access-from-files", "--virtual-time-budget=8000",
                    f"--print-to-pdf={pdf}", html.as_uri()], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def find_pages(pdf: pathlib.Path):
    doc = fitz.open(pdf)
    pages = {}
    for i, page in enumerate(doc):
        if i < 2:
            continue
        first = page.get_text().strip().splitlines()[:3]
        for n, h in enumerate(HEADINGS, 1):
            if n not in pages and any(line.strip() == h for line in first):
                pages[n] = i + 1
    return pages, len(doc)


html = SRC.read_text(encoding="utf-8")
TMP.write_text(re.sub(r"\{\{P\d+\}\}", "00", html), encoding="utf-8")
render(TMP, OUT)
pages, total = find_pages(OUT)
missing = [h for n, h in enumerate(HEADINGS, 1) if n not in pages]
if missing:
    sys.exit(f"chapters not found: {missing}")
TMP.write_text(re.sub(r"\{\{P(\d+)\}\}", lambda m: str(pages[int(m.group(1))]), html), encoding="utf-8")
render(TMP, OUT)
TMP.unlink()
print(f"pages={total}", pages)
