(() => {
    const isLocal =
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1" ||
        window.location.protocol === "file:";

    // After deploying your backend on Render, paste your Render URL below (keep /api at the end):
    const PROD_API_URL = "https://careerpilot-ai-api.onrender.com/api";

    window.CAREERPILOT_API_URL = isLocal
        ? "http://localhost:5000/api"
        : PROD_API_URL;
})();
