---
title: 'Passare a NetworkManager su Debian Trixie'
date: 2026-12-28
description: 'Come passo da ifupdown e wpa_supplicant a NetworkManager quando parto dalla netinst di Debian 13 Trixie, senza ritrovarmi con il Wi-Fi morto.'
tags:
    - networkmanager
    - debian
    - debian-trixie
    - ifupdown
    - wpa-supplicant
    - wifi
    - networking
    - linux
    - guide
---

Mi capita spesso di usare Debian per provare ambienti diversi da quelli che propone l'installer. Di solito parto dalla [netinst](https://www.debian.org/CD/netinst/), tengo il minimo indispensabile e poi ci monto sopra quello che voglio (di [niri](./2026-11-02-niri-on-debian-trixie.md), per esempio, ho già parlato).

Il punto è che la netinst parte con [ifupdown](https://packages.debian.org/trixie/ifupdown) e [wpa_supplicant](https://w1.fi/wpa_supplicant/), mentre io spesso ho bisogno di [NetworkManager](https://networkmanager.dev), o uno dei tanti altri, tipo [iwd](https://packages.debian.org/trixie/iwd), per simulare un sistema completo e proiettato per l'uso quotidiano. Non si tratta di un qualcosa di eccessivamente complesso, sia chiaro, e una volta che impari le configurazioni, il loop è semplice, tuttavia non sempre (poco, a dire il vero) sono collegato via cavo e quando si maneggia il Wi-Fi basta una piccola svista e ci si ritrova senza rete. Non proprio una situazione piacevole per un "viaggio da 20 minuti".

Così mi sono segnato tutto in un [gist](https://gist.github.com/Kasui92/0d565a6c3488e96bd849ab4032c682ab). Questa è la versione ragionata, con una miglioria: nel gist il Wi-Fi lo ricollegavo a mano dopo il riavvio, qui lo salvo prima, così torna su da solo.

## Prima di iniziare

Ti servono una **Debian 13 Trixie** installata dalla netinst, un utente con `sudo` e, se vai di Wi-Fi, nome e password della rete. Se non te li ricordi, l'installer li ha scritti qui:

```bash
sudo cat /etc/network/interfaces
```

Se invece hai scelto un desktop come GNOME già durante l'installazione, con ogni probabilità NetworkManager ce l'hai già e puoi fermarti qui.

> [!WARNING]
> Se sei collegato in SSH via Wi-Fi, non saltare il [passaggio 2](#2-salvare-la-connessione), o dopo il riavvio dovrai andare a recuperare la macchina di persona. E occhio che il router potrebbe darle un indirizzo IP diverso.

---

## 1. Installare NetworkManager

Qui è semplice:

```bash
sudo apt update
sudo apt install -y network-manager
```

Puoi farlo tranquillamente mentre sei collegato, perché per ora non cambia nulla. Finché una scheda è elencata in `/etc/network/interfaces`, NetworkManager la lascia stare di proposito (lo dicono anche le [note del pacchetto](https://sources.debian.org/src/network-manager/1.52.1-1/debian/network-manager.README.Debian/)) e continua a occuparsene ifupdown. È lo stesso motivo per cui, se hai già montato un desktop, la barra ti dice che sei scollegato anche se Internet funziona.

## 2. Salvare la connessione

Questo è il passaggio che nel gist mancava. NetworkManager non va a leggersi la password che sta in `/etc/network/interfaces`, quindi gliela diamo noi adesso, finché la rete c'è ancora. Al riavvio la troverà pronta e si collegherà da solo.

Se vai di cavo non devi fare niente, a meno che tu non abbia un IP statico:

:::code-tabs

```bash Wi-Fi
sudo nmcli connection add type wifi ifname "*" \
  con-name "NOME_RETE" ssid "NOME_RETE" \
  wifi-sec.key-mgmt wpa-psk wifi-sec.psk "PASSWORD"
```

```bash IP statico
sudo nmcli connection add type ethernet ifname enp1s0 con-name "Cavo" \
  ipv4.method manual ipv4.addresses 192.168.1.10/24 \
  ipv4.gateway 192.168.1.1 ipv4.dns 192.168.1.1
```

:::

`ifname "*"` vuol dire "va bene qualsiasi scheda Wi-Fi", così non devi andare a cercare come si chiama la tua. Se la rete accetta solo WPA3, al posto di `wpa-psk` metti `sae`.

> [!TIP]
> Il comando contiene la password e finisce nella cronologia della shell. Se non ti va, mettici uno spazio davanti: con le impostazioni predefinite di Debian, Bash non lo registra.

## 3. Ripulire `/etc/network/interfaces`

Ora si può togliere la scheda dalle mani di ifupdown. Prima una copia, che se qualcosa va storto si torna indietro in un attimo:

```bash
sudo cp /etc/network/interfaces /etc/network/interfaces.bak
sudo nano /etc/network/interfaces
```

Togli tutte le righe che riguardano la tua scheda. Con il Wi-Fi sono più di una, comprese `wpa-ssid` e `wpa-psk`: devono sparire tutte. Il loopback invece lascialo dov'è. Alla fine deve restare questo:

```
source /etc/network/interfaces.d/*

# The loopback network interface
auto lo
iface lo inet loopback
```

## 4. Riavviare

Si potrebbero riavviare i singoli servizi, ma con ifupdown e NetworkManager che si passano la stessa scheda preferisco un riavvio pulito:

```bash
sudo reboot
```

Al rientro dai alla rete qualche secondo e controlla:

```bash
nmcli device status        # la scheda risulta: connected
ping -c 3 debian.org       # Internet funziona
```

Fatto. Da qui in poi le reti le scegli dalla barra del tuo desktop. Se un desktop ancora non ce l'hai, c'è `nmtui`, oppure:

```bash
nmcli device wifi list
sudo nmcli --ask device wifi connect "ALTRA_RETE"
```

---

## Se qualcosa non torna

- **La scheda è ancora `unmanaged`.** È rimasta elencata da qualche parte: torna al [passaggio 3](#3-ripulire-etcnetworkinterfaces) e guarda anche i file in `/etc/network/interfaces.d/`.
- **Il Wi-Fi non è tornato su.** Per prima cosa sospetta un errore di battitura nel nome o nella password. Butta la connessione con `sudo nmcli connection delete "NOME_RETE"` e rifalla con `sudo nmcli --ask device wifi connect "NOME_RETE"`.
- **Ma `wpa_supplicant` non va disattivato?** Nel gist lo facevo, ma non serve: NetworkManager lo usa per il Wi-Fi e se lo avvia da solo.
- **E `managed=true` in `NetworkManager.conf`?** Idem. Riguarda le schede ancora elencate in `/etc/network/interfaces`, e ormai non ce ne sono più.
- **Voglio tornare indietro.** Rimetti la copia e riavvia:

    ```bash
    sudo cp /etc/network/interfaces.bak /etc/network/interfaces
    sudo reboot
    ```

## In conclusione

Tutto qui: semplice, no? Memorizzarsi il processo non richiede tanto sforzo quando sei nel pieno di distro hopping, ma nel momento in cui ti sei stabilito da tempo e vuoi saltuariamente provare qualcosa, può tornare utile averlo da qualche parte.

### Riferimenti

- [Il gist da cui è partito tutto](https://gist.github.com/Kasui92/0d565a6c3488e96bd849ab4032c682ab)
- [NetworkManager sulla wiki di Debian](https://wiki.debian.org/NetworkManager), anche [insieme a iwd](https://wiki.debian.org/NetworkManager/iwd)
- [Le note del pacchetto Debian](https://sources.debian.org/src/network-manager/1.52.1-1/debian/network-manager.README.Debian/) sulle schede `unmanaged`
- [Il manuale di `/etc/network/interfaces`](https://manpages.debian.org/trixie/ifupdown/interfaces.5.en.html)
