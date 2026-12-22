# Deploy with Docker

Run hyAway in a Docker container with nginx. This is the recommended method for self-hosting.

---

## TL;DR

::: tip Prerequisite
Make sure Docker is running first (on Windows/macOS, start Docker Desktop).
:::

- Start: `docker compose -f docker/docker-compose.yml up -d` (then open http://localhost:4929)
- Remote access with Tailscale, no port in URL: `tailscale serve --bg 4929` (example: `https://your-machine.tail1234.ts.net`)
- Remote access with Tailscale, keep port in URL: `tailscale serve --bg --https 4929 http://127.0.0.1:4929` (example: `https://your-machine.tail1234.ts.net:4929`)

## Quick start

**Option A: Download just the compose file** (recommended for most users)

```bash
# Download the compose file
curl -o hyaway-docker-compose.yml https://raw.githubusercontent.com/hyaway/hyaway/main/docker/docker-compose.yml

# Start the container (pulls from GitHub Container Registry)
docker compose -f hyaway-docker-compose.yml up -d
```

**Option B: Clone the repository**

```bash
git clone https://github.com/hyaway/hyaway.git
cd hyaway
docker compose -f docker/docker-compose.yml up -d
```

hyAway will be available at **http://localhost:4929**

::: tip Image tags
The default `docker-compose.yml` uses `ghcr.io/hyaway/hyaway:latest`. You can pin to a specific version:

- `ghcr.io/hyaway/hyaway:build-42`: specific build number
- `ghcr.io/hyaway/hyaway:a1b2c3d`: specific commit

:::

---

## Available commands

```bash
# Start (pulls from GHCR)
docker compose -f docker/docker-compose.yml up -d

# Stop
docker compose -f docker/docker-compose.yml down

# Update to latest
docker compose -f docker/docker-compose.yml pull
docker compose -f docker/docker-compose.yml up -d

# View logs
docker compose -f docker/docker-compose.yml logs -f
```

---

## Configuration

### Custom port

Edit `docker-compose.yml`:

```yaml
ports:
  - "8080:80" # Change 4929 to your preferred port
```

### Need build-time configuration?

If you need to set `VITE_APP_URL` for OG tags or preset Hydrus credentials, see [Build from source](./build-from-source).

---

## Expose via Tailscale

You can use Tailscale Serve to access your self-hosted hyAway from other devices:

```bash
# Recommended: no port in the URL
tailscale serve --bg 4929
```

Then access it at `https://your-machine.tail1234.ts.net` from any device on your tailnet.

If you prefer keeping the port in the URL:

```bash
tailscale serve --bg --https 4929 http://127.0.0.1:4929
```

Then access it at `https://your-machine.tail1234.ts.net:4929`.

---

## TrueNAS Scale

For TrueNAS Scale, you can deploy hyAway using Custom App with the Docker Compose below. Copy this complete example, as all settings are included.

```yaml
services:
  hyaway:
    image: ghcr.io/hyaway/hyaway:latest
    ports:
      - "4929:80"
    restart: unless-stopped
    read_only: true
    tmpfs:
      - /var/cache/nginx
      - /var/run
    cap_drop:
      - ALL
    cap_add:
      - NET_BIND_SERVICE
      - CHOWN
      - SETGID
      - SETUID
    deploy:
      resources:
        limits:
          memory: 128M
          cpus: "0.5"
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
```

### TrueNAS UI setup

1. Go to **Apps** → **Discover Apps** → **Custom App**
2. Give it a name (e.g., `hyaway`)
3. Paste the YAML above in the Docker Compose field
4. Deploy

### Settings reference

If you prefer using the TrueNAS UI fields instead of YAML:

| Setting        | Value                            |
| -------------- | -------------------------------- |
| Image          | `ghcr.io/hyaway/hyaway:latest`   |
| Port           | `4929` → `80` (host → container) |
| Restart Policy | Unless Stopped                   |
| Read Only      | Yes                              |
| Memory Limit   | 128 MB                           |
| CPU Limit      | 0.5                              |

**Security settings** (under Security Context or similar):

- Drop all capabilities, then add: `NET_BIND_SERVICE`, `CHOWN`, `SETGID`, `SETUID`
- tmpfs mounts: `/var/cache/nginx`, `/var/run`

---

## Production considerations

The default `docker-compose.yml` includes security hardening suitable for production:

### Security features

- **Read-only filesystem:** Container cannot write to disk
- **Dropped capabilities:** Minimal Linux capabilities
- **Security headers:** CSP, X-Frame-Options, etc. configured in nginx
- **No root process:** nginx runs as unprivileged user

### Resource limits

```yaml
deploy:
  resources:
    limits:
      memory: 128M
      cpus: "0.5"
    reservations:
      memory: 32M
```

Adjust these based on your server capacity.

### Log rotation

Logs are automatically rotated to prevent disk fill:

```yaml
logging:
  driver: "json-file"
  options:
    max-size: "10m"
    max-file: "3"
```

---

## Advanced: Reverse proxy setup

::: warning You know what you're doing
This section is intentionally **advanced** and these tips are only general guidance (they **haven't been tested** against every proxy setup).

If you just want secure access from other devices, prefer [Expose via Tailscale](#expose-via-tailscale).
:::

hyAway is a static web app served by nginx inside the container. In the default compose file it listens on container port `80` and is published on host port `4929`.

Important: reverse proxying hyAway does **not** proxy your Hydrus API. hyAway runs in the browser, and the browser makes API calls directly to the Hydrus Client API endpoint you configure.

If you're putting hyAway behind a reverse proxy, here are the main things to keep in mind:

- Decide whether your proxy runs **on the host** or **in Docker**.
  - Host proxy: target `127.0.0.1:4929` (the published port).
  - Docker proxy: target `hyaway:80` (container port) on a shared Docker network, and consider removing the `ports:` mapping so hyAway isn't exposed directly.
- If you're serving hyAway on a public domain, you'll need to [build from source](./build-from-source) with `VITE_APP_URL` set.
- Consider adding authentication at the proxy layer if the instance is exposed beyond your private network.

Official docs (start here):

- Traefik (Docker provider / routers / TLS): https://doc.traefik.io/traefik/
- Caddy (`reverse_proxy`): https://caddyserver.com/docs/caddyfile/directives/reverse_proxy
- nginx (`proxy_pass`): https://nginx.org/en/docs/http/ngx_http_proxy_module.html

::: details Experimental: Import a Hydrus connection from two cookies

Only use this feature if you control the hyAway host and its reverse proxy. It is not available on `hyaway.com` or its subdomains.

**Warning:** The user and scripts on the hyAway host can read the key. Sign-out and cookie expiry do not remove the saved key or revoke access. Protect the Hydrus API separately. Do not share browser profiles.

**Configure the reverse proxy**

Keep login, callback, and logout URLs under `/external/` or on a separate
origin so the browser reaches the proxy instead of opening the cached app.
The URL the browser visits matters, not the path the proxy rewrites it to.

Handle `/external/` before the app fallback and return `404` for unknown paths.
After sign-in, send this HTTPS response only from `/external/connection` on the hyAway host:

```http
HTTP/1.1 303 See Other
Location: /#import-connection
Cache-Control: no-store
Set-Cookie: __Host-hyaway_api_endpoint=https://hydrus.example.com; Path=/; Secure; SameSite=Lax; Max-Age=60
Set-Cookie: __Host-hyaway_api_access_key=<access-key>; Path=/; Secure; SameSite=Lax; Max-Age=60
```

- Use an HTTP or HTTPS endpoint without credentials, a query, or a fragment.
- Replace `<access-key>` with the user's 64-character hexadecimal Hydrus key.
- Omit `Domain` and `HttpOnly` for these two cookies. Keep `HttpOnly` on the login session cookie.

The browser has 60 seconds to load the page. hyAway saves both values in local storage, then deletes the cookies and removes the fragment. If either value is missing or invalid, hyAway discards both cookies and keeps the previous connection.

**Example: Authentik and Caddy**

This example assumes an active proxy session. Authentik's default same-origin
`/outpost.goauthentik.io/` browser redirects can be intercepted by an installed
PWA. Complete interactive sign-in outside the app's service worker scope before
launching the import. The server-to-server `forward_auth` request is unaffected.

1. In Authentik, create a [Forward auth (single application) provider](https://docs.goauthentik.io/add-secure-apps/providers/proxy/forward_auth/). Set **External host** to `https://hyaway.example.com`.
2. Link the provider to the hyAway application. Give access only to approved users.
3. Add the application to the proxy outpost.
4. Set **Launch URL** to `https://hyaway.example.com/external/connection`.
5. Create a [Hydrus access key](../connect#option-b-create-a-key-manually) for each user. Give each key only the necessary permissions.
6. Set `HYDRUS_KEY_ALICE` and `HYDRUS_KEY_BOB` in the **Caddy** container. Do not commit the keys to source control.
7. In the [Caddyfile](https://docs.goauthentik.io/add-secure-apps/providers/proxy/server_caddy/), replace `alice-uid` and `bob-uid` with the `X-Authentik-Uid` values from the outpost. Do not use usernames.
8. Replace the example addresses. Make sure the browser can reach the Hydrus endpoint.

```text
hyaway.example.com {
    route {
        reverse_proxy /outpost.goauthentik.io/* http://authentik:9000

        request_header -X-Authentik-Uid
        forward_auth http://authentik:9000 {
            uri /outpost.goauthentik.io/auth/caddy
            copy_headers X-Authentik-Uid
        }

        route /external/connection {
            header Cache-Control "no-store"
            map {header.X-Authentik-Uid} {hydrus_key} {
                alice-uid {env.HYDRUS_KEY_ALICE}
                bob-uid   {env.HYDRUS_KEY_BOB}
                default   ""
            }

            @missingKey vars {hydrus_key} ""
            respond @missingKey "No Hydrus key configured" 403

            header +Set-Cookie "__Host-hyaway_api_endpoint=https://hydrus.example.com; Path=/; Secure; SameSite=Lax; Max-Age=60"
            header +Set-Cookie "__Host-hyaway_api_access_key={hydrus_key}; Path=/; Secure; SameSite=Lax; Max-Age=60"
            redir "/#import-connection" 303
        }

        reverse_proxy hyaway:80
    }
}
```

**Check the connection**

- Open hyAway from Authentik. Check the endpoint and key in **Settings → Connection**.
- Change the connection manually. Reload the page. The changes must remain.
- Open hyAway from Authentik again. The proxy settings must replace the manual changes.
- Open `/external/connection` as an approved user without a key. Caddy must return `403` even after installing the PWA.

:::

---

## Updating

To update to the latest version:

```bash
# Pull the latest image and restart
docker compose -f docker/docker-compose.yml pull
docker compose -f docker/docker-compose.yml up -d
```

The Watchtower auto-update label is disabled by default to give you control over when updates happen.

---

## Troubleshooting

### Container won't start

Check logs:

```bash
docker compose -f docker/docker-compose.yml logs -f
```

Common issues:

- Port 4929 already in use: change the port in `docker-compose.yml`
- Docker not running: start Docker Desktop or the Docker daemon

### Can't connect to Hydrus

Remember: hyAway runs in your **browser**, not in the Docker container. The browser makes API calls directly to Hydrus.

- Ensure Hydrus Client API is enabled with CORS support
- Use the correct endpoint URL (e.g., `http://127.0.0.1:45869`)
- If accessing from a different machine, use Tailscale or your network IP

### Changes not showing after update

Open hyAway while the updated server is reachable, let the update download, then
close all hyAway tabs and installed app windows before reopening. This avoids
interrupting an active review. If you use a reverse proxy, make sure it
revalidates `/`, `/index.html`, `/manifest.json`, `/registerSW.js`, and `/sw.js`
instead of caching them indefinitely. Only hashed assets should be immutable.

For [offline launches](../access-methods#using-hyaway-without-internet), serve
hyAway over HTTPS (or localhost). Redirect HTTP to HTTPS at the reverse proxy.
The installed app can open from the browser cache without contacting the proxy,
so enforce access to Hydrus independently of the web app host.

---

## Next steps

- [Configure your connection](../connect): Connect to Hydrus (same steps, using your self-hosted URL)
- [Build from source](./build-from-source): For preset credentials or custom builds
- [Local development](./local-dev): Set up a development environment
