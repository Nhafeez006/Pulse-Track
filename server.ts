import express from "express";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Spotify OAuth
  app.get("/api/spotify/url", (req, res) => {
    const origin = req.query.origin as string || process.env.APP_URL || `http://localhost:${PORT}`;
    const redirectUri = `${origin}/api/spotify/callback`;
    const state = Buffer.from(JSON.stringify({ origin })).toString('base64');
    const scope = "playlist-read-private user-read-private user-read-email";
    const params = new URLSearchParams({
      response_type: "code",
      client_id: process.env.SPOTIFY_CLIENT_ID || "",
      scope: scope,
      redirect_uri: redirectUri,
      state: state,
    });
    res.json({ url: `https://accounts.spotify.com/authorize?${params.toString()}` });
  });

  app.get("/api/spotify/callback", async (req, res) => {
    const code = req.query.code as string;
    const state = req.query.state as string;
    let origin = process.env.APP_URL || `http://localhost:${PORT}`;
    
    if (state) {
      try {
        const decoded = JSON.parse(Buffer.from(state, 'base64').toString('utf-8'));
        if (decoded.origin) origin = decoded.origin;
      } catch (e) {
        console.error("Failed to parse state", e);
      }
    }
    
    const redirectUri = `${origin}/api/spotify/callback`;
    
    try {
      const response = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${Buffer.from(
            `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
          ).toString("base64")}`,
        },
        body: new URLSearchParams({
          code: code,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        console.error("Spotify Token Error:", data);
        return res.status(400).send(`Authentication failed: ${JSON.stringify(data)}`);
      }
      
      res.send(`
        <html>
          <body>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'SPOTIFY_AUTH_SUCCESS', token: '${data.access_token}' }, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
            <p>Spotify Authentication successful. You can close this window.</p>
          </body>
        </html>
      `);
    } catch (error) {
      console.error("Spotify Auth Error:", error);
      res.status(500).send("Authentication failed");
    }
  });

  // Google Fit OAuth
  app.get("/api/fit/url", (req, res) => {
    const origin = req.query.origin as string || process.env.APP_URL || `http://localhost:${PORT}`;
    const redirectUri = `${origin}/api/fit/callback`;
    const state = Buffer.from(JSON.stringify({ origin })).toString('base64');
    const scope = "https://www.googleapis.com/auth/fitness.activity.read https://www.googleapis.com/auth/fitness.heart_rate.read https://www.googleapis.com/auth/fitness.location.read";
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || "",
      redirect_uri: redirectUri,
      response_type: "code",
      scope: scope,
      access_type: "offline",
      prompt: "consent",
      state: state,
    });
    res.json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` });
  });

  app.get("/api/fit/callback", async (req, res) => {
    const code = req.query.code as string;
    const state = req.query.state as string;
    let origin = process.env.APP_URL || `http://localhost:${PORT}`;
    
    if (state) {
      try {
        const decoded = JSON.parse(Buffer.from(state, 'base64').toString('utf-8'));
        if (decoded.origin) origin = decoded.origin;
      } catch (e) {
        console.error("Failed to parse state", e);
      }
    }
    
    const redirectUri = `${origin}/api/fit/callback`;
    
    try {
      const response = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          code: code,
          client_id: process.env.GOOGLE_CLIENT_ID || "",
          client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        console.error("Google Fit Token Error:", data);
        return res.status(400).send(`Authentication failed: ${JSON.stringify(data)}`);
      }
      
      res.send(`
        <html>
          <body>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'FIT_AUTH_SUCCESS', token: '${data.access_token}' }, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
            <p>Google Fit Authentication successful. You can close this window.</p>
          </body>
        </html>
      `);
    } catch (error) {
      console.error("Google Fit Auth Error:", error);
      res.status(500).send("Authentication failed");
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
