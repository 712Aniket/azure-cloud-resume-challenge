from email.message import EmailMessage
from datetime import datetime, timezone, timedelta
import urllib.parse
import urllib.error
import uuid
import hashlib
import base64
import azure.functions as func
import logging
import json
import os
import ipaddress
import urllib.request

from azure.cosmos import CosmosClient
from azure.cosmos.exceptions import (
    CosmosResourceNotFoundError,
    CosmosResourceExistsError
)
from azure.identity import DefaultAzureCredential


app = func.FunctionApp(http_auth_level=func.AuthLevel.ANONYMOUS)

# ============================================================
# HTTP API - Application Health Check
# ============================================================

@app.route(
    route="health",
    methods=["GET"],
    auth_level=func.AuthLevel.ANONYMOUS
)
def health_check(req: func.HttpRequest) -> func.HttpResponse:
    """Return application health status for Azure monitoring."""

    logging.info("Application health check requested.")

    response = {
        "status": "Healthy",
        "application": "Azure Cloud Resume Challenge API"
    }

    return func.HttpResponse(
        json.dumps(response),
        status_code=200,
        mimetype="application/json"
    )


# ============================================================
# Cosmos DB Configuration
# ============================================================

COSMOS_DB_ENDPOINT = os.environ["COSMOS_DB_ENDPOINT"]
DATABASE_NAME = "portfolio-db"
CONTAINER_NAME = "visitor-counters"

_cosmos_container = None

def get_container():
    """Initialize Cosmos DB only when a database operation is required."""
    global _cosmos_container

    if _cosmos_container is None:
        credential = DefaultAzureCredential()
        cosmos_client = CosmosClient(
            COSMOS_DB_ENDPOINT,
            credential=credential
        )
        database = cosmos_client.get_database_client(DATABASE_NAME)
        _cosmos_container = database.get_container_client(CONTAINER_NAME)

    return _cosmos_container


class LazyCosmosContainer:
    def __getattr__(self, name):
        return getattr(get_container(), name)


container = LazyCosmosContainer()


# ============================================================
# Get Visitor IP
# ============================================================

def get_client_ip(req):
    """Extract the visitor's public IP from Azure forwarded headers."""

    headers_to_check = [
        "client-ip",
        "x-forwarded-for"
    ]

    for header in headers_to_check:
        client_ip = req.headers.get(header, "").strip()

        if not client_ip:
            continue

        # X-Forwarded-For can contain multiple IP addresses.
        client_ip = client_ip.split(",")[0].strip()

        # Handle IPv4 addresses containing a port.
        if client_ip.count(":") == 1 and "." in client_ip:
            client_ip = client_ip.rsplit(":", 1)[0]

        # Handle bracketed IPv6 addresses.
        if client_ip.startswith("[") and "]" in client_ip:
            client_ip = client_ip[1:client_ip.index("]")]

        try:
            ip = ipaddress.ip_address(client_ip)

            if not ip.is_global:
                logging.warning(
                    "Visitor IP is not globally routable."
                )
                continue

            logging.info(
                "Public visitor IP detected using header: %s",
                header
            )

            return str(ip)

        except ValueError:
            logging.warning(
                "Invalid IP format in header: %s",
                header
            )

    logging.warning("No valid public visitor IP found.")
    return None


# ============================================================
# Get Visitor Country
# ============================================================

def get_country(ip):
    """Identify visitor country using ipwho.is."""

    if not ip:
        return None

    try:
        url = f"https://ipwho.is/{ip}"

        request = urllib.request.Request(
            url,
            headers={
                "User-Agent": "AzurePortfolioVisitorCounter/1.0"
            }
        )

        with urllib.request.urlopen(request, timeout=4) as response:
            data = json.loads(
                response.read().decode("utf-8")
            )

        if not data.get("success"):
            logging.warning("Country lookup was unsuccessful.")
            return None

        country_code = data.get("country_code")
        country_name = data.get("country")
        flag = data.get("flag", {}).get("emoji", "🌐")

        if not country_code or not country_name:
            return None

        logging.info(
            "Country lookup successful: %s",
            country_code
        )

        return {
            "code": country_code.upper(),
            "name": country_name,
            "flag": flag
        }

    except Exception as exc:
        logging.warning(
            "Country lookup failed. Error type: %s",
            type(exc).__name__
        )
        return None


# ============================================================
# Increment Visitor Counter
# ============================================================

def increment_counter(document_id):
    """Atomically increment a Cosmos DB visitor counter."""

    try:
        result = container.patch_item(
            item=document_id,
            partition_key=document_id,
            patch_operations=[
                {
                    "op": "incr",
                    "path": "/visitor_count",
                    "value": 1
                }
            ]
        )

    except CosmosResourceNotFoundError:
        try:
            result = container.create_item(
                body={
                    "id": document_id,
                    "visitor_count": 1
                }
            )

        except CosmosResourceExistsError:
            # Handle simultaneous document creation.
            result = container.patch_item(
                item=document_id,
                partition_key=document_id,
                patch_operations=[
                    {
                        "op": "incr",
                        "path": "/visitor_count",
                        "value": 1
                    }
                ]
            )

    return result


# ============================================================
# Update Country Metadata
# ============================================================

def update_country_metadata(country):
    """Store country name and flag in Cosmos DB."""

    document_id = f"country-{country['code']}"

    container.patch_item(
        item=document_id,
        partition_key=document_id,
        patch_operations=[
            {
                "op": "set",
                "path": "/country_name",
                "value": country["name"]
            },
            {
                "op": "set",
                "path": "/flag",
                "value": country["flag"]
            }
        ]
    )


# ============================================================
# Retrieve Country Statistics
# ============================================================

def get_country_statistics():
    """Retrieve all country visitor counters."""

    query = """
        SELECT * FROM c
        WHERE STARTSWITH(c.id, 'country-')
    """

    documents = container.query_items(
        query=query,
        enable_cross_partition_query=True
    )

    countries = []

    for document in documents:
        countries.append({
            "code": document["id"].replace("country-", ""),
            "name": document.get("country_name", "Unknown"),
            "flag": document.get("flag", "🌐"),
            "count": document.get("visitor_count", 0)
        })

    return sorted(
        countries,
        key=lambda country: country["count"],
        reverse=True
    )


# ============================================================
# HTTP API - Visitor Count
# ============================================================

@app.route(
    route="visitor-count",
    methods=["GET"]
)
def visitor_count(req: func.HttpRequest) -> func.HttpResponse:

    logging.info("Visitor count endpoint was called.")

    try:
        # Identify visitor IP.
        client_ip = get_client_ip(req)

        # Identify visitor country.
        country = get_country(client_ip)

        # Increment country-specific counter.
        if country:
            country_document_id = f"country-{country['code']}"

            increment_counter(country_document_id)

            update_country_metadata(country)

        # Retrieve country statistics.
        countries = get_country_statistics()

        response = {
            "countries": countries,
            "message": "Visitor statistics retrieved successfully."
        }

        return func.HttpResponse(
            body=json.dumps(response),
            status_code=200,
            mimetype="application/json"
        )

    except Exception:
        logging.exception(
            "Failed to retrieve visitor statistics."
        )

        return func.HttpResponse(
            body=json.dumps({
                "error": "Unable to retrieve visitor statistics."
            }),
            status_code=500,
            mimetype="application/json"
        )


# ============================================================
# HTTP API - Like Email Notification (no engagement analytics)
# ============================================================

MAX_LIKE_EMAILS_PER_UTC_DAY = 10


def send_like_notification_email(created_at, country, settings):
    """Send a fixed Like notification through the Gmail API."""

    token_request = urllib.request.Request(
        "https://oauth2.googleapis.com/token",
        data=urllib.parse.urlencode({
            "client_id": settings["GMAIL_CLIENT_ID"],
            "client_secret": settings["GMAIL_CLIENT_SECRET"],
            "refresh_token": settings["GMAIL_REFRESH_TOKEN"],
            "grant_type": "refresh_token"
        }).encode("utf-8"),
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST"
    )

    with urllib.request.urlopen(token_request, timeout=10) as response:
        token_data = json.loads(response.read().decode("utf-8"))

    access_token = token_data.get("access_token")
    if not access_token:
        raise RuntimeError("Gmail OAuth did not return an access token.")

    message = EmailMessage()
    message["From"] = settings["GMAIL_SENDER_EMAIL"]
    message["To"] = settings["LIKE_NOTIFICATION_TO"]
    message["Subject"] = "Someone liked your portfolio"
    country_name = country.get("name", "Unknown") if country else "Unknown"
    country_flag = country.get("flag", "🌐") if country else "🌐"

    ist = timezone(timedelta(hours=5, minutes=30))
    received_at = created_at.astimezone(ist)

    message.set_content(
        "Someone just liked your portfolio! ❤️\n\n"
        f"Country: {country_flag} {country_name}\n"
        f"Received at: {received_at.strftime('%d %b %Y, %I:%M %p IST')}\n"
    )

    raw_message = base64.urlsafe_b64encode(
        message.as_bytes()
    ).decode("ascii").rstrip("=")

    send_request = urllib.request.Request(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
        data=json.dumps({"raw": raw_message}).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json"
        },
        method="POST"
    )

    with urllib.request.urlopen(send_request, timeout=10) as response:
        result = json.loads(response.read().decode("utf-8"))

    if not result.get("id"):
        raise RuntimeError("Gmail API did not confirm the sent message.")


@app.route(
    route="portfolio-like",
    methods=["POST"],
    auth_level=func.AuthLevel.ANONYMOUS
)
def portfolio_like_notification(req: func.HttpRequest) -> func.HttpResponse:
    """Send one daily email notification per browser ID, without Like analytics."""

    settings = {
        name: os.environ.get(name, "").strip()
        for name in (
            "GMAIL_CLIENT_ID",
            "GMAIL_CLIENT_SECRET",
            "GMAIL_REFRESH_TOKEN",
            "GMAIL_SENDER_EMAIL",
            "LIKE_NOTIFICATION_TO"
        )
    }

    missing = [name for name, value in settings.items() if not value]
    if missing:
        logging.error(
            "Like notification configuration is incomplete: %s",
            ", ".join(missing)
        )
        return func.HttpResponse(
            json.dumps({"error": "Like notifications are not configured."}),
            status_code=503,
            mimetype="application/json"
        )

    try:
        body = req.get_json()
    except ValueError:
        return func.HttpResponse(
            json.dumps({"error": "A valid JSON body is required."}),
            status_code=400,
            mimetype="application/json"
        )

    visitor_id = body.get("visitor_id") if isinstance(body, dict) else None
    if not isinstance(visitor_id, str):
        visitor_id = ""

    try:
        parsed_id = uuid.UUID(visitor_id)
    except (ValueError, AttributeError):
        parsed_id = None

    if (
        parsed_id is None
        or parsed_id.version != 4
        or str(parsed_id) != visitor_id.lower()
    ):
        return func.HttpResponse(
            json.dumps({"error": "A valid visitor ID is required."}),
            status_code=400,
            mimetype="application/json"
        )

    now = datetime.now(timezone.utc)
    day = now.strftime("%Y%m%d")
    # Date-salt the hash to prevent linking browser IDs across days.
    visitor_hash = hashlib.sha256(
        f"{day}:{visitor_id.lower()}".encode("ascii")
    ).hexdigest()

    marker_id = f"like-notification-{day}-{visitor_hash}"

    marker = {
        "id": marker_id,
        "kind": "like-notification-dedup",
        "created_utc": now.isoformat()
    }

    try:
        container.create_item(body=marker)
    except CosmosResourceExistsError:
        return func.HttpResponse(
            json.dumps({"ok": True, "already_notified": True}),
            status_code=200,
            mimetype="application/json"
        )
    except Exception:
        logging.exception("Could not create Like notification marker.")
        return func.HttpResponse(
            json.dumps({"error": "Unable to process the Like notification."}),
            status_code=503,
            mimetype="application/json"
        )

    # Maintain a small daily quota record; avoid cross-partition analytics queries.
    limit_document_id = f"like-notification-limit-{day}"

    try:
        try:
            container.create_item(body={
                "id": limit_document_id,
                "kind": "like-notification-daily-limit",
                "email_count": 0
            })
        except CosmosResourceExistsError:
            pass

        limit_document = container.patch_item(
            item=limit_document_id,
            partition_key=limit_document_id,
            patch_operations=[
                {
                    "op": "incr",
                    "path": "/email_count",
                    "value": 1
                }
            ]
        )
        daily_count = int(limit_document.get("email_count", 0))

    except Exception:
        logging.exception("Could not update the daily Like notification limit.")
        try:
            container.delete_item(item=marker_id, partition_key=marker_id)
        except Exception:
            logging.exception("Could not remove the pending Like marker.")

        return func.HttpResponse(
            json.dumps({"error": "Unable to process the Like notification."}),
            status_code=503,
            mimetype="application/json"
        )

    if daily_count > MAX_LIKE_EMAILS_PER_UTC_DAY:
        try:
            container.patch_item(
                item=limit_document_id,
                partition_key=limit_document_id,
                patch_operations=[
                    {
                        "op": "incr",
                        "path": "/email_count",
                        "value": -1
                    }
                ]
            )
        except Exception:
            logging.exception("Could not release the over-limit email slot.")

        try:
            container.delete_item(item=marker_id, partition_key=marker_id)
        except Exception:
            logging.exception("Could not remove the over-limit Like marker.")

        return func.HttpResponse(
            json.dumps({
                "ok": True,
                "notification_sent": False,
                "reason": "daily_limit_reached",
                "message": "Thank you for supporting the portfolio."
            }),
            status_code=200,
            mimetype="application/json"
        )

    try:
        # Reuse country identification only; do not increment visitor counters.
        client_ip = get_client_ip(req)
        country = get_country(client_ip)

        send_like_notification_email(now, country, settings)

    except Exception as exc:
        logging.error(
            "Like email delivery failed. Error type: %s",
            type(exc).__name__
        )
        try:
            container.patch_item(
                item=limit_document_id,
                partition_key=limit_document_id,
                patch_operations=[
                    {
                        "op": "incr",
                        "path": "/email_count",
                        "value": -1
                    }
                ]
            )
        except Exception:
            logging.exception("Could not release the failed email slot.")

        try:
            container.delete_item(item=marker_id, partition_key=marker_id)
        except Exception:
            logging.exception("Could not remove the failed Like marker.")

        return func.HttpResponse(
            json.dumps({"error": "Unable to send the Like notification."}),
            status_code=502,
            mimetype="application/json"
        )

    return func.HttpResponse(
        json.dumps({"ok": True, "notification_sent": True}),
        status_code=200,
        mimetype="application/json"
    )


# ============================================================
# Seasonal Christmas and New Year Email Notifications
# ============================================================

SEASONAL_EMAIL_TO = "aniket.wedding06@gmail.com"
IST = timezone(timedelta(hours=5, minutes=30))


def get_seasonal_email_settings():
    """Load and validate the settings needed for seasonal email delivery."""

    settings = {
        name: os.environ.get(name, "").strip()
        for name in (
            "GMAIL_CLIENT_ID",
            "GMAIL_CLIENT_SECRET",
            "GMAIL_REFRESH_TOKEN",
            "GMAIL_SENDER_EMAIL"
        )
    }

    missing = [name for name, value in settings.items() if not value]
    if missing:
        raise RuntimeError(
            f"Missing Gmail configuration: {', '.join(missing)}"
        )

    return settings


def get_seasonal_gmail_access_token(settings):
    """Refresh the Gmail access token before beginning message delivery."""

    token_request = urllib.request.Request(
        "https://oauth2.googleapis.com/token",
        data=urllib.parse.urlencode({
            "client_id": settings["GMAIL_CLIENT_ID"],
            "client_secret": settings["GMAIL_CLIENT_SECRET"],
            "refresh_token": settings["GMAIL_REFRESH_TOKEN"],
            "grant_type": "refresh_token"
        }).encode("utf-8"),
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST"
    )

    with urllib.request.urlopen(token_request, timeout=10) as response:
        token_data = json.loads(response.read().decode("utf-8"))

    access_token = token_data.get("access_token")
    if not access_token:
        raise RuntimeError("Gmail OAuth did not return an access token.")

    return access_token


def send_seasonal_email(subject, body, settings, access_token):
    """Send a seasonal email using a previously refreshed Gmail token."""

    message = EmailMessage()
    message["From"] = settings["GMAIL_SENDER_EMAIL"]
    message["To"] = SEASONAL_EMAIL_TO
    message["Subject"] = subject
    message.set_content(body)

    raw_message = base64.urlsafe_b64encode(
        message.as_bytes()
    ).decode("ascii").rstrip("=")

    send_request = urllib.request.Request(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
        data=json.dumps({"raw": raw_message}).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json"
        },
        method="POST"
    )

    with urllib.request.urlopen(send_request, timeout=10) as response:
        result = json.loads(response.read().decode("utf-8"))

    if not result.get("id"):
        raise RuntimeError("Gmail API did not confirm the sent message.")


@app.timer_trigger(
    schedule="0 30 18 * * *",
    arg_name="timer",
    run_on_startup=False,
    use_monitor=True
)
@app.retry(
    strategy="exponential_backoff",
    max_retry_count="4",
    minimum_interval="00:01:00",
    maximum_interval="00:10:00"
)
def seasonal_email_notification(timer: func.TimerRequest):
    """Send seasonal emails at midnight IST with bounded safe retries."""

    today = datetime.now(IST).date()

    occasions = {
        "2026-12-25": (
            "Christmas",
            "Merry Christmas! 🎄",
            "Wishing you and your loved ones a joyful Christmas filled "
            "with happiness, peace, and wonderful memories."
        ),
        "2026-12-28": (
            "Christmas Feature Deactivation",
            "Christmas Theme Deactivated 🎄",
            "The Christmas seasonal theme has now been deactivated "
            "on the portfolio website. The website has returned to "
            "its regular appearance. Thank you for celebrating with us!"
        ),
        "2027-01-01": (
            "New Year",
            "Happy New Year 2027! 🎉",
            "Wishing you a wonderful New Year filled with happiness, "
            "good health, success, and new opportunities."
        )
    }

    occasion = occasions.get(today.isoformat())
    if not occasion:
        return

    name, subject, body = occasion
    marker_id = f"seasonal-email-{today.isoformat()}"

    try:
        marker = container.create_item(body={
            "id": marker_id,
            "kind": "seasonal-email-dedup",
            "occasion": name,
            "status": "pending",
            "attempt_count": 0,
            "created_utc": datetime.now(timezone.utc).isoformat()
        })
    except CosmosResourceExistsError:
        marker = container.read_item(
            item=marker_id,
            partition_key=marker_id
        )

    marker_status = marker.get("status")

    if marker_status == "sent":
        logging.info("Seasonal email already sent: %s", name)
        return

    if marker_status == "sending":
        logging.error(
            "Seasonal email delivery is uncertain for %s. "
            "The message will not be resent automatically to avoid duplicates.",
            name
        )
        return

    if marker_status != "pending":
        logging.error(
            "Seasonal email marker has unexpected status '%s' for %s; "
            "automatic sending stopped.",
            marker_status,
            name
        )
        return

    # Token refresh happens before the marker changes to 'sending'. A failure
    # here is safe to retry because no Gmail send request has been attempted.
    settings = get_seasonal_email_settings()
    access_token = get_seasonal_gmail_access_token(settings)

    # Mark the request as in-flight before contacting Gmail. If the response
    # is lost, or the final Cosmos update fails, a retry won't send a duplicate.
    attempt_count = int(marker.get("attempt_count", 0)) + 1
    sending_operations = [
        {"op": "set", "path": "/status", "value": "sending"},
        {"op": "set" if "attempt_count" in marker else "add",
         "path": "/attempt_count", "value": attempt_count},
        {"op": "set" if "last_attempt_utc" in marker else "add",
         "path": "/last_attempt_utc", "value": datetime.now(timezone.utc).isoformat()}
    ]

    container.patch_item(
        item=marker_id,
        partition_key=marker_id,
        patch_operations=sending_operations
    )

    try:
        send_seasonal_email(subject, body, settings, access_token)

    except urllib.error.HTTPError as exc:
        if exc.code == 429:
            # Gmail explicitly rejected this attempt, so retrying is safe.
            container.patch_item(
                item=marker_id,
                partition_key=marker_id,
                patch_operations=[
                    {"op": "set", "path": "/status", "value": "pending"}
                ]
            )
            logging.warning(
                "Gmail rate-limited seasonal email %s; retrying.", name
            )
            raise

        if 400 <= exc.code < 500:
            # Gmail returned a definitive client error; don't repeat it.
            container.patch_item(
                item=marker_id,
                partition_key=marker_id,
                patch_operations=[
                    {"op": "set", "path": "/status", "value": "rejected"},
                    {"op": "add", "path": "/gmail_http_status", "value": exc.code}
                ]
            )
            logging.error(
                "Gmail rejected seasonal email %s with HTTP %s; "
                "automatic retry stopped.",
                name,
                exc.code
            )
            return

        # A server error may occur after Gmail has accepted the request.
        # Keep 'sending' so a retry cannot create a duplicate message.
        logging.exception(
            "Gmail returned HTTP %s for %s; delivery is uncertain. "
            "Automatic resend is suppressed.",
            exc.code,
            name
        )
        raise

    except Exception:
        # A timeout/connection error after the send began has an ambiguous
        # outcome. Keep 'sending' to avoid a duplicate on the retry attempt.
        logging.exception(
            "Seasonal email delivery is uncertain for %s. "
            "Automatic resend is suppressed to avoid duplicates.",
            name
        )
        raise

    try:
        container.patch_item(
            item=marker_id,
            partition_key=marker_id,
            patch_operations=[
                {"op": "set", "path": "/status", "value": "sent"},
                {
                    "op": "add",
                    "path": "/sent_utc",
                    "value": datetime.now(timezone.utc).isoformat()
                }
            ]
        )
    except Exception:
        # Gmail has confirmed acceptance. Keep 'sending' so retries won't resend.
        logging.exception(
            "Gmail accepted seasonal email %s, but Cosmos could not record "
            "the sent status. Automatic resend is suppressed.",
            name
        )
        raise

    logging.info(
        "Seasonal email sent successfully: %s (attempt %s)",
        name,
        attempt_count
    )



# ============================================================
# HTTP API - Cumulative Professional Experience
# ============================================================

@app.route(
    route="experience",
    methods=["GET"],
    auth_level=func.AuthLevel.ANONYMOUS
)
def professional_experience(req: func.HttpRequest) -> func.HttpResponse:
    """Return a display-only experience label; employment dates stay in app settings."""

    try:
        configured_periods = os.environ.get("EXPERIENCE_PERIODS")
        if not configured_periods:
            logging.error("EXPERIENCE_PERIODS app setting is not configured.")
            return func.HttpResponse(
                body=json.dumps({"error": "Experience counter is not configured."}),
                status_code=503,
                mimetype="application/json"
            )

        periods = json.loads(configured_periods)
        today = datetime.now(timezone.utc).date()
        total_days = 0

        for period in periods:
            start = datetime.strptime(period["start"], "%Y-%m-%d").date()
            end_value = period.get("end")
            end = datetime.strptime(end_value, "%Y-%m-%d").date() if end_value else today
            if end < start:
                raise ValueError("An employment period ends before it starts.")
            total_days += (min(end, today) - start).days + 1

        average_year_days = 365.2425
        completed_years = int(total_days // average_year_days)
        remainder = total_days - completed_years * average_year_days
        label = (
            f"Nearly {completed_years + 1} Years"
            if remainder >= average_year_days * 0.5
            else f"{completed_years}+ Years"
        )

        return func.HttpResponse(
            body=json.dumps({"label": label}),
            status_code=200,
            mimetype="application/json",
            headers={"Cache-Control": "public, max-age=3600"}
        )

    except (KeyError, TypeError, ValueError, json.JSONDecodeError):
        logging.exception("Experience counter configuration is invalid.")
        return func.HttpResponse(
            body=json.dumps({"error": "Experience counter configuration is invalid."}),
            status_code=500,
            mimetype="application/json"
        )
