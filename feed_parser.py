import xml.etree.ElementTree as ET
import requests
from bs4 import BeautifulSoup
import re
from datetime import datetime

FEED_URLS = [
    "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml",
    "https://cloud.google.com/feeds/bigquery-release-notes.xml"
]

def clean_text(text: str) -> str:
    """Normalize whitespace and clean text."""
    if not text:
        return ""
    text = re.sub(r'\s+', ' ', text)
    return text.strip()

def extract_summary(text: str, max_len: int = 150) -> str:
    """Extract a concise first sentence or truncated summary."""
    if not text:
        return ""
    sentences = re.split(r'(?<=[.!?])\s+', text)
    if sentences and sentences[0]:
        first_sentence = sentences[0].strip()
        if len(first_sentence) <= max_len:
            return first_sentence
    if len(text) <= max_len:
        return text
    return text[:max_len].rsplit(' ', 1)[0] + '...'

def parse_feed_content(xml_bytes: bytes) -> dict:
    """Parse Atom XML feed bytes into structured data."""
    root = ET.fromstring(xml_bytes)
    ns = {"atom": "http://www.w3.org/2005/Atom"}
    
    feed_title_el = root.find("atom:title", ns)
    feed_title = feed_title_el.text if feed_title_el is not None else "BigQuery - Release notes"
    
    feed_updated_el = root.find("atom:updated", ns)
    feed_updated = feed_updated_el.text if feed_updated_el is not None else ""
    
    raw_entries = root.findall("atom:entry", ns)
    entries = []
    all_categories = set()
    total_items = 0
    
    for e_idx, entry in enumerate(raw_entries):
        title_el = entry.find("atom:title", ns)
        date_title = title_el.text.strip() if title_el is not None and title_el.text else "Release"
        
        id_el = entry.find("atom:id", ns)
        entry_id = id_el.text.strip() if id_el is not None and id_el.text else f"entry_{e_idx}"
        
        updated_el = entry.find("atom:updated", ns)
        updated = updated_el.text.strip() if updated_el is not None and updated_el.text else ""
        
        link_el = entry.find("atom:link", ns)
        entry_link = link_el.attrib.get("href", "") if link_el is not None else ""
        if not entry_link:
            entry_link = "https://cloud.google.com/bigquery/docs/release-notes"
            
        content_el = entry.find("atom:content", ns)
        content_raw = content_el.text if content_el is not None and content_el.text else ""
        
        soup = BeautifulSoup(content_raw, "html.parser")
        
        items = []
        current_category = "General"
        current_elements = []
        
        def save_item(cat, elems, sub_idx):
            nonlocal total_items
            if not elems:
                return
            item_soup = BeautifulSoup("".join(str(el) for el in elems), "html.parser")
            
            # Format and fix links
            for a in item_soup.find_all("a", href=True):
                href = a["href"]
                if href.startswith("/"):
                    a["href"] = "https://cloud.google.com" + href
                a["target"] = "_blank"
                a["rel"] = "noopener noreferrer"
                a["class"] = "inline-link"
            
            # Make sure code tags are styled
            for code in item_soup.find_all("code"):
                code["class"] = "inline-code"
                
            raw_text = clean_text(item_soup.get_text())
            summary = extract_summary(raw_text)
            clean_category = cat.strip().title() if cat else "General"
            all_categories.add(clean_category)
            
            item_id = f"{entry_id}__item_{sub_idx}"
            
            items.append({
                "id": item_id,
                "category": clean_category,
                "html": str(item_soup),
                "text": raw_text,
                "summary": summary,
                "date": date_title,
                "link": entry_link,
                "updated": updated
            })
            total_items += 1

        sub_counter = 0
        for child in soup.children:
            if child.name in ["h1", "h2", "h3", "h4"]:
                if current_elements:
                    save_item(current_category, current_elements, sub_counter)
                    sub_counter += 1
                    current_elements = []
                current_category = child.get_text().strip()
            elif child.name:
                current_elements.append(child)
                
        if current_elements:
            save_item(current_category, current_elements, sub_counter)
            
        # Fallback if no sub-items were found but HTML was present
        if not items and content_raw.strip():
            save_item("General", [soup], 0)
            
        entries.append({
            "id": entry_id,
            "date": date_title,
            "link": entry_link,
            "updated": updated,
            "item_count": len(items),
            "items": items
        })
        
    category_order = ["Feature", "Security", "Change", "Announcement", "Deprecated", "Issue", "General"]
    sorted_categories = sorted(list(all_categories), key=lambda c: category_order.index(c) if c in category_order else 99)
    
    return {
        "title": feed_title,
        "feed_updated": feed_updated,
        "total_entries": len(entries),
        "total_items": total_items,
        "categories": sorted_categories,
        "entries": entries
    }

def fetch_and_parse_feed() -> dict:
    """Fetch feed from Google with headers and fallback."""
    headers = {
        "User-Agent": "BigQuery-ReleaseNotes-Dashboard/1.0 (Mozilla/5.0)",
        "Accept": "application/atom+xml, application/xml, text/xml, */*"
    }
    
    last_err = None
    for url in FEED_URLS:
        try:
            resp = requests.get(url, headers=headers, timeout=12)
            if resp.status_code == 200:
                parsed = parse_feed_content(resp.content)
                parsed["source_url"] = url
                parsed["fetched_at"] = datetime.utcnow().isoformat() + "Z"
                return parsed
            else:
                last_err = f"HTTP {resp.status_code} from {url}"
        except Exception as e:
            last_err = str(e)
            
    raise RuntimeError(f"Failed to fetch BigQuery release notes: {last_err}")
