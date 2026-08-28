from flask import Flask, render_template, jsonify, request
import time
import feed_parser
import logging
import os

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

app = Flask(__name__)

# In-memory cache for feed data
_cached_data = None
_cached_time = 0
CACHE_TTL_SECONDS = 300  # 5 minutes cache default

def get_feed_data(force_refresh=False):
    global _cached_data, _cached_time
    now = time.time()
    
    if not force_refresh and _cached_data is not None and (now - _cached_time < CACHE_TTL_SECONDS):
        logger.info("Serving BigQuery feed from in-memory cache.")
        return _cached_data, False

    logger.info("Fetching fresh BigQuery feed from Google Cloud...")
    try:
        data = feed_parser.fetch_and_parse_feed()
        _cached_data = data
        _cached_time = now
        return data, True
    except Exception as e:
        logger.error(f"Error fetching feed: {e}")
        if _cached_data is not None:
            logger.warning("Returning stale cached data due to fetch failure.")
            return _cached_data, False
        raise e

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/feed")
def api_feed():
    force_refresh = request.args.get("refresh", "").lower() in ["1", "true", "yes"]
    try:
        data, is_fresh = get_feed_data(force_refresh=force_refresh)
        return jsonify({
            "status": "success",
            "is_fresh": is_fresh,
            "data": data
        })
    except Exception as e:
        logger.exception("Failed to load feed data")
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

@app.route("/api/health")
def api_health():
    return jsonify({
        "status": "healthy",
        "cached": _cached_data is not None,
        "cache_age_seconds": round(time.time() - _cached_time, 1) if _cached_data else None
    })

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5001))
    debug = os.environ.get("FLASK_DEBUG", "True").lower() in ["1", "true"]
    logger.info(f"Starting BigQuery Release Notes App on http://127.0.0.1:{port}")
    app.run(host="0.0.0.0", port=port, debug=debug)
