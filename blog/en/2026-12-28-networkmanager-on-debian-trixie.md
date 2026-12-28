---
title: 'Moving to NetworkManager on Debian Trixie'
date: 2026-12-28
description: 'How I move from ifupdown and wpa_supplicant to NetworkManager when I start from the Debian 13 Trixie netinst, without ending up with a dead Wi-Fi.'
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

I often use Debian to try out environments other than the ones the installer offers. I usually start from the [netinst](https://www.debian.org/CD/netinst/), keep the bare minimum and then put whatever I want on top of it (I have already talked about [niri](./2026-11-02-niri-on-debian-trixie.md), for example).

The thing is, the netinst starts with [ifupdown](https://packages.debian.org/trixie/ifupdown) and [wpa_supplicant](https://w1.fi/wpa_supplicant/), while I often need [NetworkManager](https://networkmanager.dev), or one of the many others, like [iwd](https://packages.debian.org/trixie/iwd), to simulate a complete system meant for everyday use. It is nothing overly complex, mind you, and once you learn the configuration the loop is simple. But I am not always connected by cable (rarely, to be honest), and when you are dealing with Wi-Fi one small oversight is enough to find yourself without a network. Not exactly a pleasant situation for a "20-minute adventure".

So I wrote it all down in a [gist](https://gist.github.com/Kasui92/0d565a6c3488e96bd849ab4032c682ab). This is the thought-out version, with one improvement: in the gist I reconnected the Wi-Fi by hand after the reboot, here I save it first, so it comes back on its own.

## Before you start

You need a **Debian 13 Trixie** installed from the netinst, a user with `sudo` and, if you are on Wi-Fi, the name and password of the network. If you do not remember them, the installer wrote them here:

```bash
sudo cat /etc/network/interfaces
```

If you picked a desktop such as GNOME during the installation instead, you most likely have NetworkManager already and can stop here.

> [!WARNING]
> If you are connected over SSH through the Wi-Fi, do not skip [step 2](#2-save-the-connection), or after the reboot you will have to go and rescue the machine in person. And mind that the router may give it a different IP address.

---

## 1. Install NetworkManager

This one is easy:

```bash
sudo apt update
sudo apt install -y network-manager
```

You can safely do this while connected, because nothing changes for now. As long as an interface is listed in `/etc/network/interfaces`, NetworkManager leaves it alone on purpose (the [package notes](https://sources.debian.org/src/network-manager/1.52.1-1/debian/network-manager.README.Debian/) say so too) and ifupdown keeps taking care of it. It is also why, if you have already set up a desktop, the bar tells you that you are disconnected even though the Internet works.

## 2. Save the connection

This is the step the gist was missing. NetworkManager does not go and read the password that sits in `/etc/network/interfaces`, so we hand it over now, while the network is still there. After the reboot it will find it ready and connect on its own.

If you are on a cable you do not have to do anything, unless you have a static IP:

:::code-tabs

```bash Wi-Fi
sudo nmcli connection add type wifi ifname "*" \
  con-name "NETWORK_NAME" ssid "NETWORK_NAME" \
  wifi-sec.key-mgmt wpa-psk wifi-sec.psk "PASSWORD"
```

```bash Static IP
sudo nmcli connection add type ethernet ifname enp1s0 con-name "Wired" \
  ipv4.method manual ipv4.addresses 192.168.1.10/24 \
  ipv4.gateway 192.168.1.1 ipv4.dns 192.168.1.1
```

:::

`ifname "*"` means "any Wi-Fi card will do", so you do not have to look up what yours is called. If the network only accepts WPA3, use `sae` instead of `wpa-psk`.

> [!TIP]
> The command contains the password and ends up in the shell history. If you would rather it did not, put a space in front of it: with Debian's default settings, Bash does not record it.

## 3. Clean up `/etc/network/interfaces`

Now we can take the interface out of ifupdown's hands. A copy first, so that if something goes wrong you can go back in no time:

```bash
sudo cp /etc/network/interfaces /etc/network/interfaces.bak
sudo nano /etc/network/interfaces
```

Remove every line about your interface. On Wi-Fi there are several, including `wpa-ssid` and `wpa-psk`: they all have to go. Leave the loopback where it is, though. In the end, this is what must remain:

```
source /etc/network/interfaces.d/*

# The loopback network interface
auto lo
iface lo inet loopback
```

## 4. Reboot

You could restart the single services, but with ifupdown and NetworkManager handing the same interface to each other I prefer a clean reboot:

```bash
sudo reboot
```

Once you are back, give the network a few seconds and check:

```bash
nmcli device status        # the interface is listed as: connected
ping -c 3 debian.org       # the Internet works
```

Done. From now on you pick networks from the bar of your desktop. If you do not have a desktop yet, there is `nmtui`, or:

```bash
nmcli device wifi list
sudo nmcli --ask device wifi connect "ANOTHER_NETWORK"
```

---

## If something is off

- **The interface is still `unmanaged`.** It is still listed somewhere: go back to [step 3](#3-clean-up-etcnetworkinterfaces) and look at the files in `/etc/network/interfaces.d/` too.
- **The Wi-Fi did not come back.** First of all, suspect a typo in the name or the password. Throw the connection away with `sudo nmcli connection delete "NETWORK_NAME"` and make it again with `sudo nmcli --ask device wifi connect "NETWORK_NAME"`.
- **Shouldn't `wpa_supplicant` be disabled?** In the gist I did it, but there is no need: NetworkManager uses it for the Wi-Fi and starts it on its own.
- **What about `managed=true` in `NetworkManager.conf`?** Same thing. It concerns the interfaces still listed in `/etc/network/interfaces`, and by now there are none left.
- **I want to go back.** Put the copy back and reboot:

    ```bash
    sudo cp /etc/network/interfaces.bak /etc/network/interfaces
    sudo reboot
    ```

## Wrapping up

That is all: simple, right? Memorising the process does not take much effort when you are in the middle of distro hopping, but once you have been settled for a while and want to try something every now and then, it can be handy to have it written down somewhere.

### References

- [The gist where it all started](https://gist.github.com/Kasui92/0d565a6c3488e96bd849ab4032c682ab)
- [NetworkManager on the Debian wiki](https://wiki.debian.org/NetworkManager), also [together with iwd](https://wiki.debian.org/NetworkManager/iwd)
- [The Debian package notes](https://sources.debian.org/src/network-manager/1.52.1-1/debian/network-manager.README.Debian/) on `unmanaged` interfaces
- [The manual of `/etc/network/interfaces`](https://manpages.debian.org/trixie/ifupdown/interfaces.5.en.html)
