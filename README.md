# Google BigQuery Release Notes Dashboard & Tweet Assistant

A Python Flask web application with vanilla HTML, JavaScript, and CSS that fetches and displays official Google BigQuery release notes directly from the Atom XML feed (`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`) and enables one-click drafting and sharing to X (Twitter).

![BigQuery Release Notes](https://img.shields.io/badge/BigQuery-Release%20Notes-4285F4?logo=google-cloud&logoColor=white)
![Flask](https://img.shields.io/badge/Python-Flask-black?logo=flask)
![Vanilla JS](https://img.shields.io/badge/Frontend-Vanilla%20HTML%2FCSS%2FJS-F7DF1E?logo=javascript&logoColor=black)

---

## 🌟 Key Features

1. **Live XML Feed Fetching & Parsing**:
   - Parses the official Google Cloud BigQuery Atom XML feed.
   - Extracts all individual updates grouped under their release dates.
   - Categorizes updates with color-coded badges: 🚀 **Feature**, 🛡️ **Security**, 🔄 **Change**, 📢 **Announcement**, ⚠️ **Deprecated**, 🛠️ **Issue**.

2. **Interactive Refresh**:
   - One-click **Refresh Feed** button with an animated spinner.
   - Smart in-memory caching with fallback mechanism in case of network outages.
   - Keyboard shortcut: Press `R` anytime to refresh.

3. **Tweet & Share on X**:
   - **One-Click Tweet Modal**: Click "Tweet" on any individual release note to open an interactive Tweet Composer.
   - **Multi-Select Mode**: Check multiple updates to synthesize a combined digest tweet.
   - **Tweet Style Templates**: Switch between *🚀 Announcement*, *⚡ Concise*, and *📋 In-Depth*.
   - **Live 280-Character Counter**: Visual progress bar and character counter with warning colors.
   - **Interactive Hashtag Toggles**: Quick-toggle `#BigQuery`, `#GoogleCloud`, `#GCP`, `#DataEngineering`, `#SQL`.
   - **Direct Web Intent**: Opens Twitter/X prefilled and ready to post.
   - **Clipboard Copy**: Instant copy button with toast confirmation.

4. **Real-time Search & Filtering**:
   - Instant search across titles, summaries, dates, and keywords.
   - Dynamic category filter pills with live counters.
   - Keyboard shortcut: Press `/` to focus the search bar.

5. **Clean Google Cloud Inspired UI**:
   - Light and Dark mode toggle.
   - Clean card-based timeline layout.
   - Responsive across mobile, tablet, and desktop.

---

## 🚀 Getting Started

### 1. Prerequisites
- Python 3.9+

### 2. Installation & Setup
```bash
# Navigate to project directory
cd bq-release-notes

# Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 3. Run the Application
```bash
# Start Flask server
python app.py
```
Open [http://127.0.0.1:5001](http://127.0.0.1:5001) in your browser.

---

## 📂 Project Structure
```
bq-release-notes/
├── app.py                  # Flask server & REST API endpoints (/api/feed, /api/health)
├── feed_parser.py          # XML feed downloader, parser, and HTML sanitizer
├── requirements.txt        # Python dependencies (flask, requests, beautifulsoup4)
├── README.md               # Documentation
├── templates/
│   └── index.html          # Main application page
└── static/
    ├── css/
    │   └── style.css       # Clean styling, responsive layout, dark/light theme
    └── js/
        └── app.js          # Pure vanilla JS (feed rendering, search, filters, tweet composer)
```

---

## ⌨️ Keyboard Shortcuts
- `R`: Refresh feed
- `/`: Focus search input
- `Esc`: Close Tweet Modal or clear search
- `Cmd + Enter` / `Ctrl + Enter`: Send/Post Tweet from Modal
