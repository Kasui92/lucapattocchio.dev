---
title: 'Installing Niri on Debian Trixie: From Source to a Full Desktop'
date: 2026-11-02
description: 'A step-by-step guide to niri, the scrollable-tiling Wayland compositor, on Debian 13 Trixie: build it from source, try it with Dux Shell, install it from the Omakasui APT repository, and finish with a Noctalia desktop.'
tags:
    - niri
    - debian
    - debian-trixie
    - wayland
    - window-manager
    - linux
    - noctalia
    - dux-shell
    - dms
    - xwayland-satellite
    - apt
    - guide
---

[niri](https://github.com/niri-wm/niri) is a scrollable-tiling Wayland compositor. Instead of squeezing windows into a fixed grid, it lays them out as columns on an infinite horizontal strip: opening a new window never resizes the others, you just scroll. Once it clicks, it is hard to go back.

<figure>

![A niri desktop with a text editor, a video trimmer and a terminal side by side, in columns](@/assets/blog/niri-on-debian-trixie/niri-windows.png)

<figcaption>niri with a few windows open: each one is a column on a strip that scrolls sideways. (© <a href="https://github.com/niri-wm/niri">niri</a>)</figcaption>
</figure>

Debian 13 Trixie does not ship niri in its official repositories, so you need to bring it in yourself. This guide follows a path, from the most canonical to the most comfortable:

1. **[Build from source](#path-1-build-from-source-the-canonical-way)**: the reference method from the [official niri wiki](https://github.com/niri-wm/niri/wiki). Even if you end up using packages, read it: it explains every piece of a niri session.
2. **[Dux Shell](#path-2-the-all-in-one-way-dux-shell)**: niri plus a complete, polished desktop shell, in a few commands.
3. **[Omakasui APT repository](#path-3-the-packaged-way-omakasui-apt)**: the same vanilla niri you built in Path 1, but as `.deb` packages that update with `apt`.
4. **[Bonus: Noctalia](#bonus-dress-it-up-with-noctalia)**: put a modern desktop shell on top of your vanilla niri.

Paths 1 and 3 give you the same result (a clean niri) in two different ways. Path 2 gives you a finished desktop. Pick **one** path per machine: mixing them makes it hard to know which `niri` you are actually running (see [Troubleshooting](#troubleshooting)).

## Before you start

All paths assume:

- A working **Debian 13 Trixie** install (a minimal install without a desktop is ideal).
- A user with `sudo` rights.
- A GPU with working KMS. On **NVIDIA**, read the [niri NVIDIA page](https://github.com/niri-wm/niri/wiki/Nvidia) first: you need recent drivers and `nvidia-drm.modeset=1` on the kernel command line.
- If you test in a **virtual machine**, enable 3D acceleration ([wiki note](https://github.com/niri-wm/niri/wiki/Getting-Started#virtual-machines)), or niri will not start.

Update the system first:

```bash
sudo apt update && sudo apt full-upgrade -y
```

> **Check:** `grep VERSION_CODENAME /etc/os-release` must print `VERSION_CODENAME=trixie`.

---

## Path 1: Build from source (the canonical way)

This follows the [Building](https://github.com/niri-wm/niri/wiki/Getting-Started#building) and [Manual Installation](https://github.com/niri-wm/niri/wiki/Getting-Started#manual-installation) sections of the niri wiki. You compile niri yourself and install it under `/usr/local`, so it never conflicts with system packages.

### 1.1 Install the build dependencies

The wiki lists the dependencies for Ubuntu 24.04; the same packages work on Trixie. I add `git`, `curl` and `pkg-config`, which a minimal install may lack:

```bash
sudo apt install -y git curl pkg-config gcc clang \
  libudev-dev libgbm-dev libxkbcommon-dev libegl1-mesa-dev \
  libwayland-dev libinput-dev libdbus-1-dev libsystemd-dev \
  libseat-dev libpipewire-0.3-dev libpango1.0-dev libdisplay-info-dev
```

### 1.2 Install a current Rust toolchain

The wiki asks for the [latest stable Rust](https://rustup.rs/), which is usually newer than the `rustc` in Debian stable. Use rustup:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source "$HOME/.cargo/env"
```

> **Check:** `rustc --version` and `cargo --version` both print a recent stable version.

### 1.3 Clone and build

```bash
git clone https://github.com/niri-wm/niri.git
cd niri
git checkout "$(git describe --tags --abbrev=0)"   # latest tagged release
cargo build --release
```

The first build takes a while. Grab a coffee.

> [!WARNING]
> Never build with `--all-features`. As the [wiki explains](https://github.com/niri-wm/niri/wiki/Getting-Started#building), some features are development-only, and one of them collects profiling data in memory until you run out of RAM. Check `Cargo.toml` if you want to toggle features (for example, dinit instead of systemd).

> **Check:** `./target/release/niri --version` prints the version you just built.

### 1.4 Install the binary and session files

These are the destinations recommended by the [Manual Installation table](https://github.com/niri-wm/niri/wiki/Getting-Started#manual-installation):

```bash
sudo install -Dm755 target/release/niri            /usr/local/bin/niri
sudo install -Dm755 resources/niri-session         /usr/local/bin/niri-session
sudo install -Dm644 resources/niri.desktop         /usr/local/share/wayland-sessions/niri.desktop
sudo install -Dm644 resources/niri-portals.conf    /usr/local/share/xdg-desktop-portal/niri-portals.conf
sudo install -Dm644 resources/niri.service         /etc/systemd/user/niri.service
sudo install -Dm644 resources/niri-shutdown.target /etc/systemd/user/niri-shutdown.target
```

`niri.service` points to `/usr/bin/niri` by default. Since we installed to `/usr/local/bin`, fix the path:

```bash
sudo sed -i 's|/usr/bin/niri|/usr/local/bin/niri|' /etc/systemd/user/niri.service
```

> **Check:**
>
> ```bash
> grep ExecStart /etc/systemd/user/niri.service   # must reference /usr/local/bin/niri
> which niri niri-session                         # both under /usr/local/bin
> ```

Curious about what the service and the session target actually do? The [Example systemd Setup](https://github.com/niri-wm/niri/wiki/Example-systemd-Setup) page explains it.

### 1.5 Add X11 support with xwayland-satellite

niri does not embed Xwayland. [Since 25.08](https://github.com/niri-wm/niri/wiki/Xwayland#using-xwayland-satellite) it integrates [xwayland-satellite](https://github.com/Supreeeme/xwayland-satellite) out of the box: if version 0.7 or newer is in your `PATH`, niri exports `$DISPLAY` and spawns it on demand when an X11 app starts. No config needed.

```bash
sudo apt install -y xwayland libxcb-cursor-dev
cargo install --locked --git https://github.com/Supreeeme/xwayland-satellite
sudo install -Dm755 ~/.cargo/bin/xwayland-satellite /usr/local/bin/xwayland-satellite
```

> **Check:** `xwayland-satellite --help` runs without errors.

The [FAQ](https://github.com/niri-wm/niri/wiki/FAQ) explains why niri chose this design instead of integrating Xwayland directly.

### 1.6 Install the companion software

niri is just the compositor. The [Important Software](https://github.com/niri-wm/niri/wiki/Important-Software) page lists what a usable session needs. The default config expects Alacritty (`Super+T`), fuzzel (`Super+D`), swaylock (`Super+Alt+L`) and Waybar; portals are needed for [screencasting](https://github.com/niri-wm/niri/wiki/Screencasting) and file pickers.

| Package                                              | Why                                     |
| ---------------------------------------------------- | --------------------------------------- |
| `alacritty`                                          | Default terminal, `Super+T`             |
| `fuzzel`                                             | Default app launcher, `Super+D`         |
| `waybar`                                             | Bar spawned by the default config       |
| `mako-notifier`                                      | Notification daemon                     |
| `swaylock`                                           | Screen locker, `Super+Alt+L`            |
| `xdg-desktop-portal-gnome`, `xdg-desktop-portal-gtk` | Screen sharing, file pickers            |
| `gnome-keyring`                                      | Secrets for browsers and apps           |
| `lxpolkit` (or another polkit agent)                 | Password prompts for privileged actions |

```bash
sudo apt install -y alacritty fuzzel waybar mako-notifier swaylock \
  xdg-desktop-portal-gnome xdg-desktop-portal-gtk gnome-keyring lxpolkit
```

You now have a canonical, vanilla niri. Jump to [First launch](#first-launch-and-verification), or keep reading to see the shortcuts.

---

## Path 2: The all-in-one way (Dux Shell)

If you have heard of **DankMaterialShell (DMS)**: since version 2.0 it is called **[Dux Shell](https://duxlabs.dev/blog/v2-0-release)**, and the Dank Linux suite is now **Dux Labs**. The `dms` CLI and package names are still around, so most commands look familiar.

Dux Shell is a complete desktop shell built on Quickshell: bar, launcher, notifications, lock screen, control center, theming. The Dux Labs repository also ships **niri** for Debian, so this is the fastest way to a full niri desktop. It is also the shell the [niri wiki suggests](https://github.com/niri-wm/niri/wiki/Getting-Started#quick-start) for an out-of-the-box experience.

<figure>

![The Dux Shell dashboard: clock, weather, calendar, system meters and a media player, with the user shown as on niri](@/assets/blog/niri-on-debian-trixie/dux-shell-dashboard.png)

<figcaption>The Dux Shell dashboard, running on niri. (© <a href="https://github.com/duxlabs-dev/dux-shell">Dux Labs</a>)</figcaption>
</figure>

### 2.1 Install Quickshell from trixie-backports

Dux Shell requires Quickshell, which on Trixie comes from Debian's own backports:

```bash
echo "deb http://deb.debian.org/debian trixie-backports main" | \
  sudo tee /etc/apt/sources.list.d/trixie-backports.list
sudo apt update
sudo apt install -y -t trixie-backports quickshell
```

> **Check:** `apt-cache policy quickshell` shows the installed version coming from `trixie-backports`.

### 2.2 Add the Dux Labs repositories

Two OBS repositories, as described in the [official installation guide](https://duxlabs.dev/docs/dms/installation): `dux-repo` (niri and companions) and `dms` (the shell itself).

```bash
sudo install -d -m 0755 /etc/apt/keyrings

# Dux Labs companion repository (niri, matugen, etc.)
curl -fsSL https://download.opensuse.org/repositories/home:duxlabs-dev:dux-repo/Debian_13/Release.key | \
  sudo gpg --dearmor -o /etc/apt/keyrings/home-duxlabs-dev-dux-repo.gpg
echo "deb [signed-by=/etc/apt/keyrings/home-duxlabs-dev-dux-repo.gpg] https://download.opensuse.org/repositories/home:/duxlabs-dev:/dux-repo/Debian_13/ /" | \
  sudo tee /etc/apt/sources.list.d/home-duxlabs-dev-dux-repo.list

# Dux Shell (stable)
curl -fsSL https://download.opensuse.org/repositories/home:/duxlabs-dev:/dms/Debian_13/Release.key | \
  sudo gpg --dearmor -o /etc/apt/keyrings/home-duxlabs-dev-dms.gpg
echo "deb [signed-by=/etc/apt/keyrings/home-duxlabs-dev-dms.gpg] https://download.opensuse.org/repositories/home:/duxlabs-dev:/dms/Debian_13/ /" | \
  sudo tee /etc/apt/sources.list.d/home-duxlabs-dev-dms.list

sudo apt update
```

### 2.3 Install niri and Dux Shell

```bash
sudo apt install -y niri dms
```

> [!TIP]
> Prefer the bleeding edge? Swap the `dms` repository for `dms-git` and install `dms-git` (and optionally `niri-git`). Expect more frequent breakage.

### 2.4 Generate the config and bind DMS to niri

`dms setup` writes a starter niri config with DMS keybinds and autostart. Then bind the shell to niri's systemd service, so it starts only in niri sessions (not in GNOME or Plasma, if you have them installed):

```bash
dms setup
systemctl --user add-wants niri.service dms
```

> [!NOTE]
> With systemd autostart in place, make sure your niri config does **not** also contain `spawn-at-startup "dms" "run"`, or the shell will run twice.

> [!TIP]
> Dux Labs also provides an [interactive installer](https://duxlabs.dev/docs/duxinstall): `curl -fsSL https://install.duxlabs.dev | sh`. As with any `curl | sh`, read the script first. The manual steps above are more transparent and easier to debug.

For DMS-specific keybinds and niri integration, see the [Dux compositor setup page](https://duxlabs.dev/docs/dms/compositors). Then jump to [First launch](#first-launch-and-verification).

---

## Path 3: The packaged way (Omakasui APT)

Path 1 gives you full control, but every update means rebuilding. Path 2 is convenient, but it brings a whole desktop with it. This path sits in the middle: the **same vanilla niri** from Path 1, as prebuilt packages that update with the rest of your system.

The [Omakasui APT repository](https://github.com/omakasui/apt-packages) (which I maintain) provides `.deb` packages for Debian 13 Trixie on `amd64` and `arm64`, including **niri** and **xwayland-satellite**.

### 3.1 Add the repository

Run the setup script, or install the keyring package yourself: it ships both the signing key and the APT source.

:::code-tabs

```bash Quick
curl -fsSL https://omakasui.org/apt.sh | bash
```

```bash Manual
CODENAME=$(. /etc/os-release && echo "$VERSION_CODENAME")
wget -qO /tmp/omakasui-archive-keyring.deb \
  "https://packages.omakasui.org/omakasui-archive-keyring/$CODENAME.deb"
sudo dpkg -i /tmp/omakasui-archive-keyring.deb
sudo apt update
```

:::

> **Check:**
>
> ```bash
> ls /etc/apt/sources.list.d/ | grep omakasui    # the source file is present
> apt-cache policy niri xwayland-satellite         # candidates come from packages.omakasui.org
> ```

### 3.2 Install niri and xwayland-satellite

This replaces steps [1.1 to 1.5](#path-1-build-from-source-the-canonical-way) of the source build in one command:

```bash
sudo apt install -y niri xwayland-satellite xwayland
```

> **Check:** `dpkg -L niri | grep -E 'bin/|\.desktop|\.service'` lists the binary, the `niri-session` script, the Wayland session file and the systemd units, the same files you installed by hand in [step 1.4](#14-install-the-binary-and-session-files).

### 3.3 The minimal set for a usable niri

Exactly as in [step 1.6](#16-install-the-companion-software). `alacritty` is available both in Debian and in the Omakasui repository:

```bash
sudo apt install -y alacritty fuzzel waybar mako-notifier swaylock \
  xdg-desktop-portal-gnome xdg-desktop-portal-gtk gnome-keyring lxpolkit
```

That is it: a clean niri, ready to be [launched](#first-launch-and-verification) as is, or dressed up with a shell of your choice. Which brings us to the bonus.

---

## Bonus: Dress it up with Noctalia

[Noctalia](https://github.com/noctalia-dev/noctalia-shell) is the desktop shell everyone seems to be posting screenshots of lately: a minimal, good-looking shell with first-class niri support, a bar, launcher, notifications, lock screen, wallpaper management, desktop widgets and a plugin system.

It pairs perfectly with the vanilla niri from **Path 1** or **Path 3**. Do not add it on top of Path 2: Dux Shell and Noctalia both want to own the bar, notifications and lock screen.

### B.1 Install Noctalia

Noctalia provides its own APT repository for Trixie. Following the [official installation docs](https://docs.noctalia.dev/noctalia/getting-started/installation):

```bash
wget -O /tmp/nickh-archive-keyring.deb https://pkg.noctalia.dev/deb/nickh-archive-keyring.deb
sudo dpkg -i /tmp/nickh-archive-keyring.deb
sudo wget -O /etc/apt/sources.list.d/noctalia-trixie.sources \
  https://pkg.noctalia.dev/deb/noctalia-trixie.sources
sudo apt update
sudo apt install -y noctalia
```

> **Check:** `apt-cache policy noctalia` shows the package coming from `pkg.noctalia.dev`.

The repository setup has changed between Noctalia releases, so if a command fails, compare it with the [current docs](https://docs.noctalia.dev/noctalia/getting-started/installation).

### B.2 Wire it into niri

Open `~/.config/niri/config.kdl` and apply the [Noctalia niri settings](https://docs.noctalia.dev/noctalia/compositor-settings/niri/):

```kdl
// Start Noctalia with niri
spawn-at-startup "noctalia"

// Allows notification actions and window activation from Noctalia
debug {
    honor-xdg-activation-with-invalid-serial
}

binds {
    Mod+Space { spawn-sh "noctalia msg panel-toggle launcher"; }
    Mod+Shift+Comma { spawn-sh "noctalia msg settings-toggle"; }
    // ...keep the rest of your binds
}
```

Then remove what Noctalia replaces:

- the `spawn-at-startup "waybar"` line, or you will get two bars;
- `mako-notifier`, since Noctalia handles notifications (`sudo apt remove mako-notifier`).

Noctalia also ships its own polkit agent and idle management, disabled by default. If you enable them in its settings, drop `lxpolkit` too.

> **Check:**
>
> ```bash
> niri validate                  # config still parses
> pgrep -a noctalia              # running after you log back in
> noctalia msg settings-toggle   # the settings window opens
> ```

Want the full experience? Noctalia also offers [a greeter for greetd](https://docs.noctalia.dev/greeter/installation/) that matches the shell's look.

---

## First launch and verification

### Log in

- **With a display manager** (GDM, SDDM, greetd, Dux Greeter, Noctalia Greeter...): log out, pick **Niri** in the session list, log in.
- **From a TTY**: run `niri-session`. As the [wiki explains](https://github.com/niri-wm/niri/wiki/Getting-Started#slower-and-more-considered-start), this starts niri as a systemd user service along with the graphical session target that portals need.

> [!WARNING]
> If you start niri directly from a TTY, exiting or crashing niri drops you into an **unlocked** shell. For daily use, set up a display manager.

### Verify the session

Open a terminal and run:

```bash
niri --version                    # compositor version
niri msg version                  # IPC works, compositor and CLI versions match
echo "$XDG_SESSION_TYPE"          # must print: wayland
echo "$XDG_CURRENT_DESKTOP"       # must print: niri
systemctl --user status niri      # active (running)
niri validate                     # config file parses without errors
niri msg outputs                  # your monitors are detected
```

`niri msg` talks to the compositor over [IPC](https://github.com/niri-wm/niri/wiki/IPC); it is also how shells like Dux and Noctalia integrate with niri.

Check X11 support, [as the wiki suggests](https://github.com/niri-wm/niri/wiki/Xwayland#using-xwayland-satellite):

```bash
journalctl --user-unit=niri -b | grep "X11 socket"   # listening on X11 socket: :0
echo "$DISPLAY"                                      # e.g. :0
```

Then launch any X11 app (for example `xeyes` from `x11-apps`) and confirm with `pgrep -a xwayland-satellite`.

Only for **Path 2**:

```bash
systemctl --user status dms       # active (running)
dms doctor                        # Dux Shell built-in diagnostics
```

### Essential hotkeys (default config)

| Keys                            | Action                     |
| ------------------------------- | -------------------------- |
| `Super+Shift+/`                 | Show the important hotkeys |
| `Super+T` / `Super+D`           | Terminal / launcher        |
| `Super+H` / `Super+L`           | Focus column left / right  |
| `Super+Ctrl+H` / `Super+Ctrl+L` | Move column left / right   |
| `Super+R`                       | Cycle preset column widths |
| `Super+Q`                       | Close window               |
| `Super+Shift+E`                 | Exit niri                  |

The full list is on the [Getting Started page](https://github.com/niri-wm/niri/wiki/Getting-Started#main-default-hotkeys). Your config lives in `~/.config/niri/config.kdl`; niri reloads it live on save. Start from the [configuration introduction](https://github.com/niri-wm/niri/wiki/Configuration:-Introduction), then explore [key bindings](https://github.com/niri-wm/niri/wiki/Configuration:-Key-Bindings), [layout](https://github.com/niri-wm/niri/wiki/Configuration:-Layout) and [window rules](https://github.com/niri-wm/niri/wiki/Configuration:-Window-Rules).

<figure>

![The niri Overview: workspaces stacked vertically, zoomed out, each with its row of windows](@/assets/blog/niri-on-debian-trixie/niri-overview.png)

<figcaption>The Overview zooms out on every workspace and its windows, stacked vertically. (© <a href="https://github.com/niri-wm/niri#features">niri</a>)</figcaption>
</figure>

---

## Troubleshooting

- **Black screen from TTY.** On NVIDIA, see the [NVIDIA page](https://github.com/niri-wm/niri/wiki/Nvidia). On ARM and some hybrid systems niri may pick the wrong render device: set it with `debug { render-drm-device "/dev/dri/renderD128" }` ([details](https://github.com/niri-wm/niri/wiki/Getting-Started#asahi-arm-and-other-kmsro-devices)). In a VM, enable 3D acceleration.
- **Two bars on screen.** The default config spawns Waybar. If you use a desktop shell, run `pkill waybar` and remove the `spawn-at-startup "waybar"` line.
- **X11 apps do not open.** Make sure `xwayland-satellite` is in your `PATH` (`which xwayland-satellite`), `xwayland` is installed, and your config does not start xwayland-satellite or set `$DISPLAY` manually: that [breaks the built-in integration](https://github.com/niri-wm/niri/wiki/Xwayland#using-xwayland-satellite).
- **Screen sharing does not work.** Install `xdg-desktop-portal-gnome` and start niri via `niri-session` or a display manager, not with a bare `niri`. See [Screencasting](https://github.com/niri-wm/niri/wiki/Screencasting).
- **Which niri am I running?** If you mixed paths (a local build, Omakasui, Dux Labs):

    ```bash
    which -a niri
    apt-cache policy niri
    ```

    A build in `/usr/local/bin` shadows the packaged one in `/usr/bin`. To force one repository, use [APT pinning](https://wiki.debian.org/AptConfiguration#Always_prefer_packages_from_a_repository) on `niri`.

- **App-specific glitches.** Check [Application Issues](https://github.com/niri-wm/niri/wiki/Application-Issues) before opening a bug.

## Wrapping up

- **Build from source** to get the canonical niri and understand every piece of the session.
- **Go with Dux Shell** if you want a complete desktop in ten minutes.
- **Use the Omakasui repository** for the same vanilla niri as Path 1, without rebuilding on every update.
- **Add Noctalia** on top of Path 1 or 3 when you want your desktop to look as good as it scrolls.

Whichever path you pick, give scrolling a week. Your monitor will suddenly feel a lot wider.

### References

- [niri on GitHub](https://github.com/niri-wm/niri) and its [wiki](https://github.com/niri-wm/niri/wiki)
- [niri: Getting Started](https://github.com/niri-wm/niri/wiki/Getting-Started), [Important Software](https://github.com/niri-wm/niri/wiki/Important-Software), [Xwayland](https://github.com/niri-wm/niri/wiki/Xwayland)
- [xwayland-satellite](https://github.com/Supreeeme/xwayland-satellite)
- [Dux Shell installation docs](https://duxlabs.dev/docs/dms/installation)
- [Omakasui APT packages](https://github.com/omakasui/apt-packages)
- [Noctalia installation](https://docs.noctalia.dev/noctalia/getting-started/installation) and [niri settings](https://docs.noctalia.dev/noctalia/compositor-settings/niri/)
