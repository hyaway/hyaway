# Advanced offline setup

Keep using your **Tailscale HTTPS URL** in hyAway even when your home internet goes down. Your phone connects directly to the Hydrus computer over Wi-Fi, with no change to your saved URL or API key.

You can keep using [hyaway.com](https://hyaway.com). You don't need to self-host hyAway, buy a domain, install a certificate on your phone, or forward a port on your router.

::: warning Before you change your network settings
A misconfigured proxy or firewall can expose services on your computer to the internet. Keep your Tailscale certificate's private key secret. Anyone who gets a copy can impersonate your server while the certificate is valid.
:::

## How it works

The same hostname points to a different address depending on which DNS service your phone uses.

| Connection                    | Where the name points           | What handles HTTPS |
| ----------------------------- | ------------------------------- | ------------------ |
| Tailscale on, at home or away | Tailscale IP via MagicDNS       | Tailscale Serve    |
| Tailscale off, on home Wi-Fi  | Home network IP via your router | Caddy              |

Both forward requests to Hydrus on the same computer. Your browser checks the certificate against the **hostname**, so HTTPS works at either address. Always use the full Tailscale name, not the IP address.

**Switching isn't automatic.** If Tailscale can't reconnect during an outage, turn it off on your phone so it uses your home DNS. Turn it back on when you leave home.

## Before you start

1. Set up [Tailscale Serve](./access-methods#remote-access-with-tailscale) and [connect to Hydrus](./connect). Check that you can browse files from your phone.
2. On each device, open hyAway online and wait for **Available offline** at the bottom of **Settings**. This saves the app, not your media. Your Wi-Fi, local DNS, computer and Hydrus must still be running.
3. Reserve the Hydrus computer's LAN address in your router's DHCP settings. Check that your router or local DNS server supports custom DNS records.
4. In the Hydrus **client api** service, leave **allow non-local connections** off and **support CORS headers** on. Only Caddy needs to listen on the LAN.

The examples use `my-computer.tail1234.ts.net` and `192.168.1.50`. Replace them with your full Tailscale hostname and reserved LAN address.

## Save a certificate on the Hydrus computer

[Caddy normally gets Tailscale certificates](https://tailscale.com/docs/integrations/web-servers/caddy/caddy-certificates) from the local Tailscale service. Saving the certificate and key on disk lets Caddy start and serve HTTPS even if that service is unavailable.

Create a dedicated folder on the Hydrus computer, such as `C:\Caddy\certs` on Windows or `/etc/caddy/certs` on Linux. Check its permissions **before** generating the files. The folder name alone doesn't restrict access.

- **Windows:** Open **Properties → Security → Advanced**. Check inherited permissions too. Only administrators and the accounts running Caddy and the renewal task should have access.
- **Linux:** Use `chown` and `chmod` to restrict access. For example, if renewal runs as root and Caddy uses the `caddy` group, use `root:caddy` ownership, `750` for the directory and `640` for the key. Apply the same permissions after each renewal.

Open a terminal in that folder and run this while online:

```sh
tailscale cert --min-validity=720h --cert-file=hydrus.crt --key-file=hydrus.key my-computer.tail1234.ts.net
```

`hydrus.crt` is the public certificate. **`hydrus.key` is the private key.** Keep it out of:

- Web roots and static file directories such as `public`, `wwwroot` or `/var/www/html`
- Shared network drives and folders synced by OneDrive, Dropbox or Google Drive
- Git repositories, including private ones

Never paste the key's contents into a chat, support request or bug report. When sharing your Caddy configuration, include only the file paths.

## Set up Caddy

[Install Caddy](https://caddyserver.com/docs/install) on the Hydrus computer. This example assumes a dedicated Caddy instance. Replace the certificate paths with the absolute paths to your files.

```text
{
	auto_https off
}

https://my-computer.tail1234.ts.net {
	bind 192.168.1.50
	tls /path/to/hydrus.crt /path/to/hydrus.key
	reverse_proxy 127.0.0.1:45869
}
```

- **No port in your saved URL:** Keep the example as shown. Caddy listens on HTTPS port `443`.
- **Saved URL ends in `:45869`:** Use `https://my-computer.tail1234.ts.net:45869` as the site address. Keep `bind` so Caddy listens only on the LAN address and Hydrus can use the same port on localhost.

The explicit `https://` and `tls` settings enable HTTPS with your saved certificate. `auto_https off` disables automatic certificate management and HTTP redirects for this Caddy instance.

Allow inbound TCP to Caddy's LAN address and chosen port in the computer's firewall. Restrict the rule to trusted devices where possible. If you allow specific IPs, reserve them in DHCP too.

Don't forward this port from the internet. Protected Hydrus requests still require an API key.

[Run Caddy as a service](https://caddyserver.com/docs/running) so it starts after a reboot.

## Point the hostname at your LAN address

In your router's local DNS settings, add an **A record** for the full Tailscale hostname pointing to the Hydrus computer. If your router has an **Edit Hosts** field, enter:

```text
192.168.1.50 my-computer.tail1234.ts.net
```

Use your router as the phone's DNS server on home Wi-Fi. Leave MagicDNS and Tailscale Serve configured for remote access.

## Test without internet

1. On your phone, connect to home Wi-Fi. Turn off mobile data and Tailscale.
2. In hyAway, open **Settings → Connection** and [check that your endpoint and API access key are valid](./connect#step-3-verify-connection). Allow local network access if prompted.
3. Disconnect only the router's internet connection, leaving Wi-Fi and local DNS running. Close and reopen hyAway, then open a file you haven't viewed before.
4. Restore internet access. Switch to mobile data with Tailscale on and check that the same URL still works.

If the hostname doesn't resolve locally, check whether private DNS, browser secure DNS or another VPN is overriding your router. If the connection times out, check the firewall and make sure your Wi-Fi allows devices to reach each other. If you see a certificate warning, check the hostname and expiry date rather than bypassing it.

## Renew the certificate

Tailscale Serve manages its own certificate. **The files you exported for Caddy don't renew themselves.** An outage won't invalidate a saved certificate, but issuing a new one requires internet access.

Schedule a weekly task on the Hydrus computer using Task Scheduler, cron or a systemd timer:

1. Run the [certificate command](#save-a-certificate-on-the-hydrus-computer) with separate output paths for the next certificate and key. `720h` requests at least 30 days of remaining validity, so Tailscale may return the existing certificate.
2. Validate a copy of your Caddyfile pointing to the new pair with `caddy validate --config Caddyfile.next --adapter caddyfile`.
3. Only after validation succeeds, replace the active configuration and run `caddy reload --config Caddyfile --force`. Keep the previous configuration and files for rollback.

Run the task once manually and check its result. Monitor failures so you can retry before the active certificate expires.
