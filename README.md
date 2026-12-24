<p align="">
  <img src="https://games.copinstar.com/img/mularr/mularr-logo.png?1" alt="Logo">
</p>

# Mularr

[![Docker Image](https://ghcr-badge.egpl.dev/bateman/mularr/latest_tag?trim=major&label=ghcr.io%2Fbateman%2Fmularr&color=blue)](https://github.com/bateman/mularr/pkgs/container/mularr)

> [!NOTE]
> This is a fork of [joecarl/mularr](https://github.com/joecarl/mularr), merged with upstream every week. On top of it, it adds:
> local-network login bypass (`AUTH_REQUIRED`, `TRUSTED_NETWORKS`, `TRUST_CGNAT_IP_ADDRESSES`), Prowlarr support for the Torznab indexer,
> reuse of a recent eD2k search across pages and episodes, and filtering of sidecar files (`.nfo`, artwork, subtitles) and of eD2k files without the
> title searched for out of search results.
> These features are only in the fork's image, `ghcr.io/bateman/mularr`; `ghcr.io/joecarl/mularr` does not have them.

**Mularr** is a powerful integration for **aMule** that provides a functional web interface with a nostalgia-infused retro touch. It bridges the gap between classic P2P and modern automation tools by offering **qBittorrent-compatible APIs** and **Torznab indexers**, making it seamless to use aMule with apps like Sonarr and Radarr.

It can also use the **Telegram Network** as a download provider, set up from its own **Telegram** section. This requires a real account (not a bot) to access groups/channels with media files.

<p align="center">
  <img src="https://games.copinstar.com/img/mularr/screenshots/dashboard-xp.png" alt="Mularr dashboard (Windows XP theme)" width="49%">
  <img src="https://games.copinstar.com/img/mularr/screenshots/transfers-xp.png" alt="Transfers (Windows XP theme)" width="49%">
</p>

---

## Key Features

- **\*Arr Integration**: Native support for Sonarr, Radarr and Lidarr via qBittorrent & Torznab API compatibility, also through Prowlarr.
- **Docker Ready**: Easy deployment using Docker and Docker Compose.
- **Telegram Integration**:
    - **Notifications**: Get notified of your downloads via a Telegram bot.
    - **Provider**: Use the Telegram network for searching and downloading files.
- **Hispashare Provider**: Search the [Hispashare](https://www.hispashare.org/) catalogue of eD2k releases alongside the aMule network.
- 🛡️ **VPN Ready**: Built-in support for Gluetun health checks and automatic port updates.
- **Retro-Style Web Interface**: A fully responsive UI with a nostalgic Windows XP feel. Includes multiple themes like Classic, Windows 11, Hacker and Modern.
- **Built with [Chispa](https://github.com/joecarl/chispa).**

---

## Quick Start with Docker 🐳

The easiest way to get Mularr running is using Docker Compose:

```yml
services:
    mularr:
        image: ghcr.io/bateman/mularr
        container_name: mularr
        restart: unless-stopped
        ports:
            - '8940:8940'
        volumes:
            - ./data:/app/data

    # Check docker-compose.example.yml for a full configuration guide
```

Run it with:

```bash
docker compose up -d
```

Access the web UI at `http://localhost:8940`.

---

## Screenshots

Mularr ships with multiple themes:

### Modern & Hacker Mode

<p align="center">
  <img src="https://games.copinstar.com/img/mularr/screenshots/dashboard-modern.png" alt="Dashboard (Modern theme)" width="49%">
  <img src="https://games.copinstar.com/img/mularr/screenshots/dashboard-hacker.png" alt="Dashboard (Hacker Mode theme)" width="49%">
</p>
<p align="center"><sub>Dashboard view</sub></p>

### Windows XP

<p align="center">
  <img src="https://games.copinstar.com/img/mularr/screenshots/dashboard-xp.png" alt="Dashboard (Windows XP theme)" width="32%">
  <img src="https://games.copinstar.com/img/mularr/screenshots/transfers-xp.png" alt="Transfers (Windows XP theme)" width="32%">
  <img src="https://games.copinstar.com/img/mularr/screenshots/settings-xp.png" alt="Settings (Windows XP theme)" width="32%">
</p>
<p align="center"><sub> Dashboard, Transfers and Settings view</sub></p>
  
### Windows Classic

<p align="center">
  <img src="https://games.copinstar.com/img/mularr/screenshots/dashboard-classic.png" alt="Dashboard (Windows Classic theme)" width="32%">
  <img src="https://games.copinstar.com/img/mularr/screenshots/transfers-classic.png" alt="Transfers (Windows Classic theme)" width="32%">
  <img src="https://games.copinstar.com/img/mularr/screenshots/settings-classic.png" alt="Settings (Windows Classic theme)" width="32%">
</p>
<p align="center"><sub> Dashboard, Transfers and Settings view</sub></p>

---

## Integrate with Sonarr / Radarr / Lidarr

You can configure Mularr as both an indexer and a download client. The indexer answers TV (`tvsearch`), movie (`movie`) and music (`music`) searches, so the same settings work in Sonarr, Radarr and Lidarr.

> [!TIP]
> In Sonarr/Radarr's configuration forms, click **Show Advanced** to reveal all required fields.

To configure as indexer use the following settings:

- **Type**: Torznab
- **URL**: `http://<mularr host>:8940`
- **API Path**: `/api/as-torznab-indexer`
- **API Key**: the value of `API_KEY` (see [Authentication](#authentication): the indexer accepts only the API key)

To configure as download client use the following settings:

- **Type**: qBittorrent
- **Host / Port**: the Mularr host and `8940`
- **URL Base**: `/api/as-qbittorrent`
- **Username / Password**: `AUTH_USERNAME` / `AUTH_PASSWORD`, or any username with `API_KEY` as the password

An eD2k search takes 10-15 s. The indexer hands out its results again for 3 minutes to requests for the same search: the next pages of a long result list, and Sonarr's next episodes of the same series. A search that found nothing is not kept, so asking again runs it again.

The sidecar files shared next to a video (`.nfo`, artwork, subtitles) are dropped from searches, from the RSS sync and from the feed.

### Seed limits & hardlinks

Like a torrent client, Mularr tells Sonarr/Radarr how long a finished download keeps being shared: `SEED_RATIO_LIMIT` (uploaded/size) and `SEED_TIME_LIMIT_MINUTES`, whichever is reached first. Built-in defaults are a ratio of `1` or 3 days; the example compose uses 1 hour. While a limit is pending the apps copy the file on import, and with **Use Hardlinks** enabled that copy is a hardlink to the file aMule keeps sharing; once the limit is reached they remove the download. With both set to `0`, they move the file into the library and delete the download right after import, so no hardlink is ever made. An indexer's **Seed Ratio** / **Seed Time** in the app overrides these values.

Hardlinks need the download and library folders on the same filesystem, mounted as one volume in both containers. If the apps run under another UID of the same group, set `UMASK=002` so they can hardlink, move and delete the files.

### Through Prowlarr

The indexer can also be added once in Prowlarr, as a **Generic Torznab** indexer (URL `http://<mularr host>:8940`, API Path `/api/as-torznab-indexer`, API Key `API_KEY`), which then syncs it to Sonarr, Radarr and Lidarr. Delete the Torznab indexer added in each app first, or every search reaches Mularr twice. Prowlarr does not sync download clients: the qBittorrent client above is still added in each app. When an app has another torrent client too, set the synced indexer's **Download Client** to Mularr; Prowlarr keeps that setting on later syncs.

Prowlarr sends every request without an id parameter as a plain `search`, whatever app it comes from, so Mularr tells the apps apart by the categories they ask for: TV, movies or audio.

Keep the plain API Path in Prowlarr. An extension's own path (`/api/as-torznab-indexer/ext/<id>`) applies that extension's provider selection to every request, so behind one Prowlarr indexer it would reach Radarr and Lidarr too. To give several instances of an app their own selections, add one Generic Torznab indexer per extension path and tag each to its app.

### Automatic downloads & RSS sync

eD2k has no RSS feed for Sonarr/Radarr to poll, so Mularr builds one. In **Extensions**, add a **Sonarr** or **Radarr** extension with the instance URL and API key: Mularr periodically searches for the titles in its **Wanted > Missing** list and publishes the matches in its Torznab feed.

The extension also chooses which search providers that app uses, for the sync and for its own automatic searches.

Unlike eD2k, Telegram and Hispashare do report new releases, and Mularr can add them to the same feed: enable it in the **Hispashare** extension settings or with the **Indexer feed** toggle in the Telegram view. The **Indexer Feed** view shows the state of the feed.

### Files with several names

aMule often finds the same file under several names, and the most shared one is not always the one that says most about the release. Mularr offers each name to Sonarr/Radarr as a release of its own, so they pick the one they parse best; whichever they grab is the same file, downloaded under that name. To offer only the most shared name, change **Files with several names** in the **Sonarr & Radarr** block of the **Settings**.

### Release name tweaks

Sonarr and Radarr reject the releases whose names they cannot parse. In **Settings**, the **Release Name Tweaks** block lets you switch on tweaks that rewrite the name they are given; the file itself keeps its name.

You can also add custom tweaks by creating a `.js` file in the `<data-dir>/name-tweaks` folder; you must enable it later in the UI. For example:

```js
// <data-dir>/name-tweaks/drop-series-year.js
// "My.Show.(2015).1x01.mkv" -> "My.Show.1x01.mkv" when Sonarr searched for "My Show"
module.exports = (name, release) => {
	if (release.app !== 'sonarr' || !release.query) return name;
	const title = release.query.split(/\W+/).filter(Boolean).join('[ ._-]+');
	return name.replace(new RegExp(`^(${title})[ ._-]*\\(\\d{4}\\)`, 'i'), '$1');
};
```

> [!WARNING]
> Scripts run with everything the Mularr backend can reach: use only scripts you trust, and protect the web interface with credentials.

## Hispashare provider

[Hispashare](https://www.hispashare.org/) catalogues eD2k releases by title, with IMDb ids. In **Extensions**, add a **Hispashare** extension with the personal token from [hispashare.org/token](https://www.hispashare.org/token/). Its releases then show up in searches next to aMule's, linked to their Hispashare page, and are downloaded by aMule like any other eD2k file. The Sonarr/Radarr sync looks titles up by IMDb id on Hispashare when it knows it, and so do their automatic searches: with Hispashare enabled the indexer accepts IMDb ids and answers them from the Hispashare catalogue.

The API allows 250 requests per hour per token. Mularr caches identical searches for 15 minutes and stops background searches when fewer than 30 requests are left, keeping them for the ones you run yourself.

## Gluetun

When Mularr runs in the network of a [Gluetun](https://github.com/qdm12/gluetun) container (`network_mode: service:<gluetun-container>`), set `GLUETUN_ENABLED=true`: Mularr then watches the VPN status and keeps aMule on the port Gluetun forwards. It requires Gluetun v3.41.0 or later.

Mularr reads both from Gluetun's [control server](https://github.com/qdm12/gluetun-wiki/blob/main/setup/advanced/control-server.md). Gluetun is making every route of that server private by default (its `latest` image already does), so allow the two routes Mularr uses in Gluetun's auth config, `/gluetun/auth/config.toml`:

```toml
[[roles]]
name = "mularr"
routes = ["GET /v1/vpn/status", "GET /v1/portforward"]
auth = "none"
```

To protect them with an API key instead, give the role `auth = "apikey"` and `apikey = "<key>"`, and set `GLUETUN_API_KEY` to the same key in Mularr.

---

## Authentication

Mularr separates **interactive login** (the web UI's own login page) from
**API_KEY (machine-to-machine) auth** used by the Torznab indexer and the
qBittorrent-compatible client. The two are controlled independently:

| Variable        | Purpose                                                                                                                                                                  |
| :-------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AUTH_USERNAME` | Username for the web UI login page. Set **both** `AUTH_USERNAME` and `AUTH_PASSWORD` to enable login, or neither: Mularr refuses to start with only one.        |
| `AUTH_PASSWORD` | Password for the web UI login page. Also accepted as the qBittorrent API password.                                                                                       |
| `API_KEY`       | Machine-to-machine key for `/api/as-torznab-indexer*` and `/api/as-qbittorrent*`. Enforced whenever it is set, independently of interactive login. Also usable as the qBittorrent API password (with any username). |
| `JWT_SECRET`    | Secret used to sign session JWTs. If unset, a random secret is generated on first start and saved as `jwt-secret` in the data directory, so sessions survive restarts. Delete that file (or change this value) and restart to invalidate every session. |
| `AUTH_REQUIRED` | `enabled` (default) or `disabled_for_local`: skip the web UI login for clients on a local network, like *arr's "Disabled for Local Addresses". See below. |
| `TRUSTED_NETWORKS` | Comma-separated IPs/CIDRs of reverse proxies whose `X-Forwarded-For` gives the real client IP, e.g. `172.29.4.0/22`. Empty: the header is never read. |
| `TRUST_CGNAT_IP_ADDRESSES` | `true`: with `disabled_for_local`, also skip the login for `100.64.0.0/10`, the range Tailscale gives its devices (like *arr's `TrustCgnatIpAddresses`). Default off. See below. |

### Behavior matrix

| `AUTH_USERNAME` + `AUTH_PASSWORD` | `API_KEY` | Web UI login page | Web UI / admin API           | `/api/as-*` (M2M)        |
| :-------------------------------- | :-------- | :---------------- | :--------------------------- | :----------------------- |
| set                               | set       | shown             | requires login session       | requires `API_KEY`/session |
| set                               | unset     | shown             | requires login session       | qBittorrent: requires login session; Torznab: **unavailable** (set `API_KEY`) |
| unset                             | set       | **hidden**        | **open (no app-level gate)** | requires `API_KEY`       |
| unset                             | unset     | hidden            | open                         | open                     |

> **M2M column detail:** the two M2M surfaces differ in what they accept. The
> **Torznab indexer** (`/api/as-torznab-indexer*`) is **API-key only** — it
> rejects login-session cookies/JWTs (per the Newznab/Torznab contract). The
> **qBittorrent client** (`/api/as-qbittorrent*`) accepts either the `API_KEY`
> or a login session. In both cases, when `API_KEY` is set it is enforced.

When `AUTH_USERNAME`/`AUTH_PASSWORD` are unset, Mularr serves the web UI with no
login page or session gate, so it can run behind an external authenticating
reverse proxy / SSO (e.g. Traefik + Authelia) without a double login — while
`API_KEY` keeps the Torznab and qBittorrent endpoints protected for Sonarr/Radarr.

> [!WARNING]
> **Disabling interactive login leaves the web UI and admin API
> unauthenticated at the application level.** Anyone who can reach the port
> directly has full UI/admin access. Only run in this mode when the container
> port is **NOT published to any host** and all access is forced through a
> trusted authenticating reverse proxy. Do not expose the port directly to a
> network when interactive login is disabled.

### Skipping the login on the local network

With `AUTH_USERNAME`/`AUTH_PASSWORD` set, `AUTH_REQUIRED=disabled_for_local`
skips the login page for clients on a local address: loopback, private IPv4
(`10/8`, `172.16/12`, `192.168/16`), link-local (`169.254/16`, `fe80::/10`) and
IPv6 ULA (`fc00::/7`).
Clients from anywhere else still get the login. Only the web UI, its admin API
and the WebSocket are affected: `/api/as-*` keeps requiring `API_KEY`.

**Tailscale.** A tailnet device reaching Mularr with its own IPv4 address comes
from `100.64.0.0/10` (shared address space, RFC 6598), which is not local, so
it gets the login. `TRUST_CGNAT_IP_ADDRESSES=true` counts that range as local
too, as `TrustCgnatIpAddresses` does in *arr. Turn it on only if nothing but
your tailnet can reach Mularr from that range: an ISP's carrier-grade NAT uses
it as well. Tailscale's IPv6 addresses are ULA and count as local either way.
Whether a tailnet client shows up with its `100.x` address depends on the
route: a subnet router that masquerades hands Mularr its own address instead.

Mularr decides from the IP that opened the connection. When that IP is in
`TRUSTED_NETWORKS`, it reads the real client from `X-Forwarded-For` instead
(the rightmost hop that is not itself trusted). When the client can't be told
(a trusted proxy that sends no usable hop, or forwarding headers from a peer
that is not listed), the login is required. Requests a browser makes on behalf
of another website (`Origin` not matching `Host`) always need the login.

> [!WARNING]
> - **Behind a reverse proxy, list it in `TRUSTED_NETWORKS`**, and make it
>   append to `X-Forwarded-For` and keep the original `Host`. Traefik and Caddy
>   do both by default; nginx needs
>   `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` and
>   `proxy_set_header Host $host;`. A proxy that sends no forwarding header at
>   all looks like a local client, internet traffic included.
> - Check the debug log (`LOG_LEVEL=debug` logs each client IP and the
>   decision): with some Docker setups a published port shows the bridge
>   gateway instead of the real client, which is local too.
> - As with *arr, an IP-based exemption can't stop DNS rebinding from a
>   malicious page opened on the LAN. Keep `enabled` if that matters to you.

---

## Configuration

Everything is set through environment variables, all optional. [`docker-compose.example.yml`](docker-compose.example.yml) lists each one with its default and a comment; the main groups are:

| Variables | Purpose |
| :-------- | :------ |
| `DATA_DIR`, `PORT`, `LOG_LEVEL`, `UMASK` | Data directory (databases, aMule config, `jwt-secret`), web/API port, log level, permission mask of created files. `DATABASE_PATH` is deprecated in favour of `DATA_DIR`. |
| `AUTH_*`, `API_KEY`, `JWT_SECRET`, `TRUSTED_NETWORKS`, `TRUST_CGNAT_IP_ADDRESSES` | See [Authentication](#authentication). |
| `SEED_RATIO_LIMIT`, `SEED_TIME_LIMIT_MINUTES` | See [Seed limits & hardlinks](#seed-limits--hardlinks). |
| `AMULE_INCOMING_DIR`, `AMULE_TEMP_DIR`, `AMULE_SHAREDDIR_RECURSIVE`, `AMULE_SHAREDDIR_EXPLICIT` | aMule folders. When set, the matching fields are locked in **Settings**. |
| `AMULE_RESTART_INTERVAL_HOURS` | Periodic restart of the aMule daemon (default 12, `0` disables). |
| `GLUETUN_ENABLED`, `GLUETUN_API`, `GLUETUN_API_KEY`, `GLUETUN_PORT_INDEX` | Keep aMule's ports in step with the port Gluetun forwards. See [Gluetun](#gluetun). |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_TOPIC_ID` | Telegram bot notifications. |
| `AMULE_EC_CLIENT_*` | Experimental: connect to an external aMule instead of the internal one. |

An invalid value (e.g. a non-numeric port or an unknown `LOG_LEVEL`) stops Mularr at startup with a message naming the variable.

---

## Tuning aMule for your connection

All of these settings live in the **Settings** view (written to `amule.conf` and
applied on save — no image rebuild needed). The defaults are conservative; adjust
them to your line and connection type.

### HighID vs LowID

> [!IMPORTANT]
> Your **connection ID is the single biggest factor** in performance — more so
> than your bandwidth.

- **HighID** — aMule's TCP port is reachable from the internet. Peers can connect
  to you and you can use every source. This is what you want.
- **LowID** — the port is not reachable (firewall/NAT/CGNAT, or a VPN without port
  forwarding). You can only connect to HighID peers and cannot accept incoming
  connections, which shrinks your source pool and speed regardless of how fast
  your line is.

To get HighID, make the aMule **TCP port** reachable:

- **Direct**: forward the TCP (and UDP) port on your router to the container/host.
- **Behind Gluetun/VPN**: you need a provider that supports **port forwarding**
  (e.g. AirVPN, ProtonVPN, PIA) mapped to aMule's port. Providers without port
  forwarding (e.g. Mullvad, NordVPN) will always leave you on LowID.

If HighID isn't possible, see [Optimizing for LowID](#optimizing-for-lowid).

### Bandwidth & limits

Set **Line Capacity** to your *real* measured speed in KB/s (divide your Mbit/s by
8 — e.g. 750/650 Mbit ≈ 90000/80000 KB/s). It drives aMule's internal heuristics
and graph scaling; it is not a hard cap.

| Setting                | Guidance                                                                                                                                                                                                          |
| :--------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Line Capacity DL/UL** | Your real line speed in KB/s.                                                                                                                                                                                     |
| **Speed Limit — Download** | `0` (unlimited) unless you need to reserve bandwidth for other devices.                                                                                                                                       |
| **Speed Limit — Upload**   | On a **slow uplink**, cap to ~80% of real upload — a saturated uplink starves TCP ACKs and *slows your downloads*. On a **fast uplink** (where eMule can't saturate it), leave `0`: the credit system rewards uploading freely. |
| **Max Sources / file**     | 300 is fine on HighID; raise to 800–1000 on LowID to widen the source pool.                                                                                                                                   |
| **Max Connections**        | 500 is ample for most setups.                                                                                                                                                                                 |
| **Max Conn / 5s**          | 20 is router-safe; raise toward 30–50 to find sources faster if your router's NAT table can handle it.                                                                                                        |
| **Slot Allocation**        | ~10 KB gives a reasonable per-peer spread.                                                                                                                                                                    |
| **Queue Size**             | 50 is small; raise to 200–500 if you have upload headroom, to serve more peers and build credits faster.                                                                                                      |

### Optimizing for LowID

If you're stuck on LowID, your line is rarely the bottleneck — your *source pool*
is. To make the best of it:

- **Enable Kad** (alongside ED2K). LowID clients depend on Kad to find sources
  beyond what servers hand out.
- **Enable protocol obfuscation** — recovers connections with peers/ISPs that
  throttle or block plain eMule traffic.
- **Raise Max Sources / file** (800–1000) and **Queue Size** (200–500) to scrape
  and serve as much as possible.
- Leave **upload unlimited** if your line allows — more upload means more credits,
  your best lever for download priority.

> [!NOTE]
> Even fully tuned, LowID throughput is modest: you're source-limited, not
> bandwidth-limited. A reachable port (HighID) is the only structural fix.

---

## Tech Stack

Mularr is built primarily with TypeScript.

| Component    | Technology                                                            |
| :----------- | :-------------------------------------------------------------------- |
| **Frontend** | [Chispa](https://github.com/joecarl/chispa) + Vite                    |
| **Backend**  | Node.js + Express                                                     |
| **Database** | SQLite ([better-sqlite3](https://github.com/WiseLibs/better-sqlite3)) |

---

## 💻 Development Setup

If you want to contribute or run Mularr you need docker & VS Code devcontainers.
Open the project in the devcontainer and it automatically installs the needed dependencies.

All runtime data (SQLite database, aMule config and downloads) is kept in `dev-data/` at the repository root, which is gitignored and mirrors the `/app/data` volume of the production image.

Then you can start the application in dev mode:

### 1. Backend Setup

```bash
cd backend
npm run dev
```

### 2. Frontend Setup

```bash
cd frontend
npm run dev
```

### Tests

```bash
cd backend
npm test
```

The Docker build runs the same tests and fails if any does.

### Mock mode

`MOCK_MODE=true` runs the backend on generated data, without aMule, Gluetun or Telegram, in a throwaway data directory reseeded on every start. It is meant for screenshots and UI work.

---

## Production Build

The included `Dockerfile` handles everything for you. It builds the frontend and bundles it with the backend for a single-image deployment.

```bash
docker build -t mularr .
```

---

## Contributing

To contribute, follow the standard process:

1. Fork the Project
2. Create your feature branch & Commit your changes
3. Open a Pull Request

Changes that are not specific to this fork are better proposed to [upstream](https://github.com/joecarl/mularr): a weekly workflow (`.github/workflows/upstream-sync.yml`) merges `joecarl/mularr` into this repository.

Any contributions you make are **greatly appreciated**.

---

## License

MIT

---

<p align="center">
  Made with ❤️ for the P2P Community
</p>
