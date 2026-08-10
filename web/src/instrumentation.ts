// Runs once when the server starts, before it accepts any requests. Used
// here purely as a deploy-time safety net: COOKIE_SECURE is an easy env var
// to forget when standing up a new deployment, and forgetting it silently
// ships session cookies without the Secure flag over what should be HTTPS.

export function register() {
  if (process.env.NODE_ENV !== "production") return;

  if (process.env.COOKIE_SECURE !== "true") {
    console.error(
      "[startup] NODE_ENV=production but COOKIE_SECURE is not \"true\" — " +
        "session cookies will be sent without the Secure flag. Set " +
        "COOKIE_SECURE=true once this is served over HTTPS (see .env.example)."
    );
  }
}
