---
title: 'Installare Niri su Debian Trixie: dai sorgenti a un desktop completo'
date: 2026-11-02
description: 'Una guida passo passo a niri, il compositor Wayland a tiling scorrevole, su Debian 13 Trixie: compilarlo dai sorgenti, provarlo con Dux Shell, installarlo dal repository APT di Omakasui e chiudere con un desktop Noctalia.'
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

[niri](https://github.com/niri-wm/niri) è un compositor Wayland a tiling scorrevole. Invece di stipare le finestre in una griglia fissa, le dispone in colonne su una striscia orizzontale infinita: aprire una nuova finestra non ridimensiona mai le altre, basta scorrere. Una volta che ci prendi la mano, è difficile tornare indietro.

<figure>

![Un desktop niri con un editor di testo, un video trimmer e un terminale affiancati, in colonne](@/assets/blog/niri-on-debian-trixie/niri-windows.png)

<figcaption>niri con qualche finestra aperta: ognuna è una colonna su una striscia che scorre di lato. (© <a href="https://github.com/niri-wm/niri">niri</a>)</figcaption>
</figure>

Debian 13 Trixie non include niri nei repository ufficiali, quindi devi portarlo dentro tu. Questa guida segue un percorso, dal metodo più canonico al più comodo:

1. **[Compilare dai sorgenti](#percorso-1-compilare-dai-sorgenti-il-metodo-canonico)**: il metodo di riferimento della [wiki ufficiale di niri](https://github.com/niri-wm/niri/wiki). Anche se alla fine userai i pacchetti, leggilo: spiega ogni pezzo di una sessione niri.
2. **[Dux Shell](#percorso-2-tutto-in-uno-dux-shell)**: niri più una shell desktop completa e curata, in pochi comandi.
3. **[Repository APT di Omakasui](#percorso-3-a-pacchetti-omakasui-apt)**: lo stesso niri vanilla del Percorso 1, ma come pacchetti `.deb` che si aggiornano con `apt`.
4. **[Bonus: Noctalia](#bonus-vestirlo-con-noctalia)**: una shell desktop moderna sopra il tuo niri vanilla.

I Percorsi 1 e 3 danno lo stesso risultato (un niri pulito) in due modi diversi. Il Percorso 2 ti dà un desktop finito. Scegli **un solo** percorso per macchina: mescolarli rende difficile capire quale `niri` stai davvero usando (vedi [Risoluzione dei problemi](#risoluzione-dei-problemi)).

## Prima di iniziare

Tutti i percorsi presuppongono:

- Un'installazione funzionante di **Debian 13 Trixie** (l'ideale è un'installazione minima senza desktop).
- Un utente con i permessi di `sudo`.
- Una GPU con KMS funzionante. Con **NVIDIA**, leggi prima la [pagina NVIDIA di niri](https://github.com/niri-wm/niri/wiki/Nvidia): servono driver recenti e `nvidia-drm.modeset=1` tra i parametri del kernel.
- Se fai le prove in una **macchina virtuale**, attiva l'accelerazione 3D ([nota della wiki](https://github.com/niri-wm/niri/wiki/Getting-Started#virtual-machines)), altrimenti niri non parte.

Prima aggiorna il sistema:

```bash
sudo apt update && sudo apt full-upgrade -y
```

> **Verifica:** `grep VERSION_CODENAME /etc/os-release` deve stampare `VERSION_CODENAME=trixie`.

---

## Percorso 1: compilare dai sorgenti (il metodo canonico)

Questo percorso segue le sezioni [Building](https://github.com/niri-wm/niri/wiki/Getting-Started#building) e [Manual Installation](https://github.com/niri-wm/niri/wiki/Getting-Started#manual-installation) della wiki di niri. Compili niri da te e lo installi sotto `/usr/local`, così non va mai in conflitto con i pacchetti di sistema.

### 1.1 Installare le dipendenze di compilazione

La wiki elenca le dipendenze per Ubuntu 24.04; gli stessi pacchetti funzionano su Trixie. Aggiungo `git`, `curl` e `pkg-config`, che in un'installazione minima potrebbero mancare:

```bash
sudo apt install -y git curl pkg-config gcc clang \
  libudev-dev libgbm-dev libxkbcommon-dev libegl1-mesa-dev \
  libwayland-dev libinput-dev libdbus-1-dev libsystemd-dev \
  libseat-dev libpipewire-0.3-dev libpango1.0-dev libdisplay-info-dev
```

### 1.2 Installare una toolchain Rust aggiornata

La wiki richiede l'[ultima versione stabile di Rust](https://rustup.rs/), di solito più recente del `rustc` di Debian stable. Usa rustup:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source "$HOME/.cargo/env"
```

> **Verifica:** `rustc --version` e `cargo --version` stampano entrambi una versione stabile recente.

### 1.3 Clonare e compilare

```bash
git clone https://github.com/niri-wm/niri.git
cd niri
git checkout "$(git describe --tags --abbrev=0)"   # ultima release con tag
cargo build --release
```

La prima compilazione richiede un po' di tempo. Prenditi un caffè.

> [!WARNING]
> Non compilare mai con `--all-features`. Come [spiega la wiki](https://github.com/niri-wm/niri/wiki/Getting-Started#building), alcune feature servono solo per lo sviluppo, e una di queste accumula dati di profiling in memoria finché non finisci la RAM. Guarda `Cargo.toml` se vuoi attivare o disattivare delle feature (per esempio dinit al posto di systemd).

> **Verifica:** `./target/release/niri --version` stampa la versione appena compilata.

### 1.4 Installare il binario e i file di sessione

Queste sono le destinazioni consigliate dalla [tabella di Manual Installation](https://github.com/niri-wm/niri/wiki/Getting-Started#manual-installation):

```bash
sudo install -Dm755 target/release/niri            /usr/local/bin/niri
sudo install -Dm755 resources/niri-session         /usr/local/bin/niri-session
sudo install -Dm644 resources/niri.desktop         /usr/local/share/wayland-sessions/niri.desktop
sudo install -Dm644 resources/niri-portals.conf    /usr/local/share/xdg-desktop-portal/niri-portals.conf
sudo install -Dm644 resources/niri.service         /etc/systemd/user/niri.service
sudo install -Dm644 resources/niri-shutdown.target /etc/systemd/user/niri-shutdown.target
```

Di default `niri.service` punta a `/usr/bin/niri`. Visto che abbiamo installato in `/usr/local/bin`, correggi il percorso:

```bash
sudo sed -i 's|/usr/bin/niri|/usr/local/bin/niri|' /etc/systemd/user/niri.service
```

> **Verifica:**
>
> ```bash
> grep ExecStart /etc/systemd/user/niri.service   # deve riferirsi a /usr/local/bin/niri
> which niri niri-session                         # entrambi sotto /usr/local/bin
> ```

Ti incuriosisce cosa fanno davvero il servizio e il target di sessione? Lo spiega la pagina [Example systemd Setup](https://github.com/niri-wm/niri/wiki/Example-systemd-Setup).

### 1.5 Aggiungere il supporto X11 con xwayland-satellite

niri non incorpora Xwayland. [Dalla 25.08](https://github.com/niri-wm/niri/wiki/Xwayland#using-xwayland-satellite) integra [xwayland-satellite](https://github.com/Supreeeme/xwayland-satellite) senza configurazione: se nel `PATH` c'è la versione 0.7 o successiva, niri esporta `$DISPLAY` e lo avvia al bisogno quando parte un'app X11.

```bash
sudo apt install -y xwayland libxcb-cursor-dev
cargo install --locked --git https://github.com/Supreeeme/xwayland-satellite
sudo install -Dm755 ~/.cargo/bin/xwayland-satellite /usr/local/bin/xwayland-satellite
```

> **Verifica:** `xwayland-satellite --help` gira senza errori.

La [FAQ](https://github.com/niri-wm/niri/wiki/FAQ) spiega perché niri ha scelto questa strada invece di integrare Xwayland direttamente.

### 1.6 Installare il software di contorno

niri è solo il compositor. La pagina [Important Software](https://github.com/niri-wm/niri/wiki/Important-Software) elenca cosa serve per una sessione usabile. La configurazione di default si aspetta Alacritty (`Super+T`), fuzzel (`Super+D`), swaylock (`Super+Alt+L`) e Waybar; i portal servono per lo [screencasting](https://github.com/niri-wm/niri/wiki/Screencasting) e per i selettori di file.

| Pacchetto                                            | A cosa serve                                     |
| ---------------------------------------------------- | ------------------------------------------------ |
| `alacritty`                                          | Terminale di default, `Super+T`                  |
| `fuzzel`                                             | Launcher di default, `Super+D`                   |
| `waybar`                                             | Barra avviata dalla configurazione di default    |
| `mako-notifier`                                      | Demone delle notifiche                           |
| `swaylock`                                           | Blocco schermo, `Super+Alt+L`                    |
| `xdg-desktop-portal-gnome`, `xdg-desktop-portal-gtk` | Condivisione schermo, selettori di file          |
| `gnome-keyring`                                      | Segreti per browser e app                        |
| `lxpolkit` (o un altro agente polkit)                | Richieste di password per le azioni privilegiate |

```bash
sudo apt install -y alacritty fuzzel waybar mako-notifier swaylock \
  xdg-desktop-portal-gnome xdg-desktop-portal-gtk gnome-keyring lxpolkit
```

Ora hai un niri canonico e vanilla. Salta al [primo avvio](#primo-avvio-e-verifica), oppure continua a leggere per vedere le scorciatoie.

---

## Percorso 2: tutto in uno (Dux Shell)

Se hai sentito parlare di **DankMaterialShell (DMS)**: dalla versione 2.0 si chiama **[Dux Shell](https://duxlabs.dev/blog/v2-0-release)**, e la suite Dank Linux ora è **Dux Labs**. La CLI `dms` e i nomi dei pacchetti sono rimasti, quindi la maggior parte dei comandi ti sembrerà familiare.

Dux Shell è una shell desktop completa costruita su Quickshell: barra, launcher, notifiche, blocco schermo, centro di controllo, temi. Il repository di Dux Labs distribuisce anche **niri** per Debian, quindi è il modo più rapido per arrivare a un desktop niri completo. È anche la shell che la [wiki di niri suggerisce](https://github.com/niri-wm/niri/wiki/Getting-Started#quick-start) per un'esperienza pronta all'uso.

<figure>

![La dashboard di Dux Shell: orologio, meteo, calendario, indicatori di sistema e lettore multimediale, con l'utente indicato come su niri](@/assets/blog/niri-on-debian-trixie/dux-shell-dashboard.png)

<figcaption>La dashboard di Dux Shell, su niri. (© <a href="https://github.com/duxlabs-dev/dux-shell">Dux Labs</a>)</figcaption>
</figure>

### 2.1 Installare Quickshell da trixie-backports

Dux Shell richiede Quickshell, che su Trixie arriva dai backports di Debian:

```bash
echo "deb http://deb.debian.org/debian trixie-backports main" | \
  sudo tee /etc/apt/sources.list.d/trixie-backports.list
sudo apt update
sudo apt install -y -t trixie-backports quickshell
```

> **Verifica:** `apt-cache policy quickshell` mostra la versione installata proveniente da `trixie-backports`.

### 2.2 Aggiungere i repository di Dux Labs

Due repository OBS, come descritto nella [guida di installazione ufficiale](https://duxlabs.dev/docs/dms/installation): `dux-repo` (niri e software di contorno) e `dms` (la shell vera e propria).

```bash
sudo install -d -m 0755 /etc/apt/keyrings

# Repository di contorno di Dux Labs (niri, matugen, ecc.)
curl -fsSL https://download.opensuse.org/repositories/home:duxlabs-dev:dux-repo/Debian_13/Release.key | \
  sudo gpg --dearmor -o /etc/apt/keyrings/home-duxlabs-dev-dux-repo.gpg
echo "deb [signed-by=/etc/apt/keyrings/home-duxlabs-dev-dux-repo.gpg] https://download.opensuse.org/repositories/home:/duxlabs-dev:/dux-repo/Debian_13/ /" | \
  sudo tee /etc/apt/sources.list.d/home-duxlabs-dev-dux-repo.list

# Dux Shell (stabile)
curl -fsSL https://download.opensuse.org/repositories/home:/duxlabs-dev:/dms/Debian_13/Release.key | \
  sudo gpg --dearmor -o /etc/apt/keyrings/home-duxlabs-dev-dms.gpg
echo "deb [signed-by=/etc/apt/keyrings/home-duxlabs-dev-dms.gpg] https://download.opensuse.org/repositories/home:/duxlabs-dev:/dms/Debian_13/ /" | \
  sudo tee /etc/apt/sources.list.d/home-duxlabs-dev-dms.list

sudo apt update
```

### 2.3 Installare niri e Dux Shell

```bash
sudo apt install -y niri dms
```

> [!TIP]
> Preferisci stare all'ultimo grido? Sostituisci il repository `dms` con `dms-git` e installa `dms-git` (e, se vuoi, `niri-git`). Aspettati rotture più frequenti.

### 2.4 Generare la configurazione e legare DMS a niri

`dms setup` scrive una configurazione di partenza per niri con le scorciatoie di DMS e l'avvio automatico. Poi lega la shell al servizio systemd di niri, così parte solo nelle sessioni niri (e non in GNOME o Plasma, se li hai installati):

```bash
dms setup
systemctl --user add-wants niri.service dms
```

> [!NOTE]
> Con l'avvio automatico via systemd, assicurati che la tua configurazione di niri **non** contenga anche `spawn-at-startup "dms" "run"`, altrimenti la shell girerà due volte.

> [!TIP]
> Dux Labs offre anche un [installer interattivo](https://duxlabs.dev/docs/duxinstall): `curl -fsSL https://install.duxlabs.dev | sh`. Come per ogni `curl | sh`, leggi prima lo script. I passaggi manuali qui sopra sono più trasparenti e più facili da diagnosticare.

Per le scorciatoie specifiche di DMS e l'integrazione con niri, vedi la [pagina di configurazione dei compositor di Dux](https://duxlabs.dev/docs/dms/compositors). Poi salta al [primo avvio](#primo-avvio-e-verifica).

---

## Percorso 3: a pacchetti (Omakasui APT)

Il Percorso 1 ti dà il pieno controllo, ma ogni aggiornamento significa ricompilare. Il Percorso 2 è comodo, ma si porta dietro un intero desktop. Questo percorso sta nel mezzo: lo **stesso niri vanilla** del Percorso 1, come pacchetti precompilati che si aggiornano con il resto del sistema.

Il [repository APT di Omakasui](https://github.com/omakasui/apt-packages) (che mantengo io) fornisce pacchetti `.deb` per Debian 13 Trixie su `amd64` e `arm64`, tra cui **niri** e **xwayland-satellite**.

### 3.1 Aggiungere il repository

Lancia lo script di setup, oppure installa da te il pacchetto del keyring: contiene sia la chiave di firma sia la sorgente APT.

:::code-tabs

```bash Rapido
curl -fsSL https://omakasui.org/apt.sh | bash
```

```bash Manuale
CODENAME=$(. /etc/os-release && echo "$VERSION_CODENAME")
wget -qO /tmp/omakasui-archive-keyring.deb \
  "https://packages.omakasui.org/omakasui-archive-keyring/$CODENAME.deb"
sudo dpkg -i /tmp/omakasui-archive-keyring.deb
sudo apt update
```

:::

> **Verifica:**
>
> ```bash
> ls /etc/apt/sources.list.d/ | grep omakasui    # il file della sorgente c'è
> apt-cache policy niri xwayland-satellite         # i candidati arrivano da packages.omakasui.org
> ```

### 3.2 Installare niri e xwayland-satellite

Questo sostituisce in un solo comando i passaggi [da 1.1 a 1.5](#percorso-1-compilare-dai-sorgenti-il-metodo-canonico) della compilazione dai sorgenti:

```bash
sudo apt install -y niri xwayland-satellite xwayland
```

> **Verifica:** `dpkg -L niri | grep -E 'bin/|\.desktop|\.service'` elenca il binario, lo script `niri-session`, il file di sessione Wayland e le unit systemd: gli stessi file che hai installato a mano al [passaggio 1.4](#14-installare-il-binario-e-i-file-di-sessione).

### 3.3 Il minimo indispensabile per un niri usabile

Esattamente come al [passaggio 1.6](#16-installare-il-software-di-contorno). `alacritty` è disponibile sia in Debian sia nel repository di Omakasui:

```bash
sudo apt install -y alacritty fuzzel waybar mako-notifier swaylock \
  xdg-desktop-portal-gnome xdg-desktop-portal-gtk gnome-keyring lxpolkit
```

Fatto: un niri pulito, pronto per il [primo avvio](#primo-avvio-e-verifica) così com'è, o da vestire con la shell che preferisci. Il che ci porta al bonus.

---

## Bonus: vestirlo con Noctalia

[Noctalia](https://github.com/noctalia-dev/noctalia-shell) è la shell desktop di cui ultimamente tutti sembrano postare screenshot: una shell minimale e curata, con supporto di prima classe per niri, barra, launcher, notifiche, blocco schermo, gestione degli sfondi, widget sul desktop e un sistema di plugin.

Si abbina perfettamente al niri vanilla del **Percorso 1** o del **Percorso 3**. Non aggiungerla sopra il Percorso 2: Dux Shell e Noctalia vogliono entrambe gestire barra, notifiche e blocco schermo.

### B.1 Installare Noctalia

Noctalia fornisce un proprio repository APT per Trixie. Seguendo la [documentazione di installazione ufficiale](https://docs.noctalia.dev/noctalia/getting-started/installation):

```bash
wget -O /tmp/nickh-archive-keyring.deb https://pkg.noctalia.dev/deb/nickh-archive-keyring.deb
sudo dpkg -i /tmp/nickh-archive-keyring.deb
sudo wget -O /etc/apt/sources.list.d/noctalia-trixie.sources \
  https://pkg.noctalia.dev/deb/noctalia-trixie.sources
sudo apt update
sudo apt install -y noctalia
```

> **Verifica:** `apt-cache policy noctalia` mostra il pacchetto proveniente da `pkg.noctalia.dev`.

La configurazione del repository è cambiata tra una release e l'altra di Noctalia: se un comando fallisce, confrontalo con la [documentazione aggiornata](https://docs.noctalia.dev/noctalia/getting-started/installation).

### B.2 Collegarla a niri

Apri `~/.config/niri/config.kdl` e applica le [impostazioni di Noctalia per niri](https://docs.noctalia.dev/noctalia/compositor-settings/niri/):

```kdl
// Avvia Noctalia insieme a niri
spawn-at-startup "noctalia"

// Permette le azioni delle notifiche e l'attivazione delle finestre da Noctalia
debug {
    honor-xdg-activation-with-invalid-serial
}

binds {
    Mod+Space { spawn-sh "noctalia msg panel-toggle launcher"; }
    Mod+Shift+Comma { spawn-sh "noctalia msg settings-toggle"; }
    // ...mantieni il resto delle tue scorciatoie
}
```

Poi rimuovi quello che Noctalia sostituisce:

- la riga `spawn-at-startup "waybar"`, altrimenti ti ritrovi con due barre;
- `mako-notifier`, dato che le notifiche le gestisce Noctalia (`sudo apt remove mako-notifier`).

Noctalia ha anche un proprio agente polkit e una propria gestione dell'inattività, disattivati di default. Se li attivi dalle sue impostazioni, togli anche `lxpolkit`.

> **Verifica:**
>
> ```bash
> niri validate                  # la configurazione è ancora valida
> pgrep -a noctalia              # in esecuzione dopo un nuovo login
> noctalia msg settings-toggle   # si apre la finestra delle impostazioni
> ```

Vuoi l'esperienza completa? Noctalia offre anche [un greeter per greetd](https://docs.noctalia.dev/greeter/installation/) in stile con la shell.

---

## Primo avvio e verifica

### Login

- **Con un display manager** (GDM, SDDM, greetd, Dux Greeter, Noctalia Greeter...): esci, scegli **Niri** nell'elenco delle sessioni ed entra.
- **Da una TTY**: lancia `niri-session`. Come [spiega la wiki](https://github.com/niri-wm/niri/wiki/Getting-Started#slower-and-more-considered-start), questo avvia niri come servizio utente systemd insieme al target della sessione grafica che serve ai portal.

> [!WARNING]
> Se avvii niri direttamente da una TTY, quando esci da niri o va in crash ti ritrovi in una shell **non bloccata**. Per l'uso quotidiano, configura un display manager.

### Verificare la sessione

Apri un terminale e lancia:

```bash
niri --version                    # versione del compositor
niri msg version                  # l'IPC funziona, le versioni di compositor e CLI coincidono
echo "$XDG_SESSION_TYPE"          # deve stampare: wayland
echo "$XDG_CURRENT_DESKTOP"       # deve stampare: niri
systemctl --user status niri      # active (running)
niri validate                     # il file di configurazione è valido
niri msg outputs                  # i monitor sono rilevati
```

`niri msg` parla con il compositor via [IPC](https://github.com/niri-wm/niri/wiki/IPC); è anche il modo in cui shell come Dux e Noctalia si integrano con niri.

Verifica il supporto X11, [come suggerisce la wiki](https://github.com/niri-wm/niri/wiki/Xwayland#using-xwayland-satellite):

```bash
journalctl --user-unit=niri -b | grep "X11 socket"   # listening on X11 socket: :0
echo "$DISPLAY"                                      # per esempio :0
```

Poi avvia un'app X11 qualsiasi (per esempio `xeyes` da `x11-apps`) e conferma con `pgrep -a xwayland-satellite`.

Solo per il **Percorso 2**:

```bash
systemctl --user status dms       # active (running)
dms doctor                        # diagnostica integrata di Dux Shell
```

### Scorciatoie essenziali (configurazione di default)

| Tasti                           | Azione                                |
| ------------------------------- | ------------------------------------- |
| `Super+Shift+/`                 | Mostra le scorciatoie principali      |
| `Super+T` / `Super+D`           | Terminale / launcher                  |
| `Super+H` / `Super+L`           | Focus sulla colonna a sinistra/destra |
| `Super+Ctrl+H` / `Super+Ctrl+L` | Sposta la colonna a sinistra/destra   |
| `Super+R`                       | Cicla le larghezze di colonna preset  |
| `Super+Q`                       | Chiudi la finestra                    |
| `Super+Shift+E`                 | Esci da niri                          |

L'elenco completo è nella [pagina Getting Started](https://github.com/niri-wm/niri/wiki/Getting-Started#main-default-hotkeys). La configurazione sta in `~/.config/niri/config.kdl`, e niri la ricarica al volo a ogni salvataggio. Parti dall'[introduzione alla configurazione](https://github.com/niri-wm/niri/wiki/Configuration:-Introduction), poi esplora [scorciatoie](https://github.com/niri-wm/niri/wiki/Configuration:-Key-Bindings), [layout](https://github.com/niri-wm/niri/wiki/Configuration:-Layout) e [regole delle finestre](https://github.com/niri-wm/niri/wiki/Configuration:-Window-Rules).

<figure>

![L'Overview di niri: gli spazi di lavoro impilati in verticale, rimpiccioliti, ognuno con la sua fila di finestre](@/assets/blog/niri-on-debian-trixie/niri-overview.png)

<figcaption>L'Overview rimpicciolisce tutti gli spazi di lavoro e le loro finestre, impilati in verticale. (© <a href="https://github.com/niri-wm/niri#features">niri</a>)</figcaption>
</figure>

---

## Risoluzione dei problemi

- **Schermo nero dalla TTY.** Con NVIDIA, vedi la [pagina NVIDIA](https://github.com/niri-wm/niri/wiki/Nvidia). Su ARM e su alcuni sistemi ibridi niri può scegliere il dispositivo di rendering sbagliato: impostalo con `debug { render-drm-device "/dev/dri/renderD128" }` ([dettagli](https://github.com/niri-wm/niri/wiki/Getting-Started#asahi-arm-and-other-kmsro-devices)). In una VM, attiva l'accelerazione 3D.
- **Due barre sullo schermo.** La configurazione di default avvia Waybar. Se usi una shell desktop, lancia `pkill waybar` e rimuovi la riga `spawn-at-startup "waybar"`.
- **Le app X11 non si aprono.** Assicurati che `xwayland-satellite` sia nel `PATH` (`which xwayland-satellite`), che `xwayland` sia installato e che la tua configurazione non avvii xwayland-satellite né imposti `$DISPLAY` a mano: questo [rompe l'integrazione nativa](https://github.com/niri-wm/niri/wiki/Xwayland#using-xwayland-satellite).
- **La condivisione dello schermo non funziona.** Installa `xdg-desktop-portal-gnome` e avvia niri con `niri-session` o da un display manager, non con un semplice `niri`. Vedi [Screencasting](https://github.com/niri-wm/niri/wiki/Screencasting).
- **Quale niri sto usando?** Se hai mescolato i percorsi (una build locale, Omakasui, Dux Labs):

    ```bash
    which -a niri
    apt-cache policy niri
    ```

    Una build in `/usr/local/bin` ha la precedenza su quella pacchettizzata in `/usr/bin`. Per forzare un repository, usa l'[APT pinning](https://wiki.debian.org/AptConfiguration#Always_prefer_packages_from_a_repository) su `niri`.

- **Problemi con app specifiche.** Controlla [Application Issues](https://github.com/niri-wm/niri/wiki/Application-Issues) prima di aprire un bug.

## In conclusione

- **Compila dai sorgenti** per avere il niri canonico e capire ogni pezzo della sessione.
- **Scegli Dux Shell** se vuoi un desktop completo in dieci minuti.
- **Usa il repository di Omakasui** per lo stesso niri vanilla del Percorso 1, senza ricompilare a ogni aggiornamento.
- **Aggiungi Noctalia** sopra il Percorso 1 o 3 quando vuoi che il desktop sia bello quanto scorre bene.

Qualunque percorso tu scelga, dai una settimana allo scrolling. Il tuo monitor ti sembrerà all'improvviso molto più largo.

### Riferimenti

- [niri su GitHub](https://github.com/niri-wm/niri) e la sua [wiki](https://github.com/niri-wm/niri/wiki)
- [niri: Getting Started](https://github.com/niri-wm/niri/wiki/Getting-Started), [Important Software](https://github.com/niri-wm/niri/wiki/Important-Software), [Xwayland](https://github.com/niri-wm/niri/wiki/Xwayland)
- [xwayland-satellite](https://github.com/Supreeeme/xwayland-satellite)
- [Documentazione di installazione di Dux Shell](https://duxlabs.dev/docs/dms/installation)
- [Pacchetti APT di Omakasui](https://github.com/omakasui/apt-packages)
- [Installazione di Noctalia](https://docs.noctalia.dev/noctalia/getting-started/installation) e [impostazioni per niri](https://docs.noctalia.dev/noctalia/compositor-settings/niri/)
