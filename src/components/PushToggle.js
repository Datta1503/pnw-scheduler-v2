"use client";

import { useState, useEffect } from "react";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

function isIos() {
  if (typeof window === "undefined") return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.navigator.standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches
  );
}

export default function PushToggle() {
  const [state, setState] = useState("checking");
  const [devices, setDevices] = useState(0);
  const [publicKey, setPublicKey] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(function () {
    async function check() {
      if (typeof window === "undefined") return;

      const supported =
        "serviceWorker" in navigator &&
        "PushManager" in window &&
        "Notification" in window;

      if (!supported) {
        if (isIos() && !isStandalone()) {
          setState("ios-needs-install");
        } else {
          setState("unsupported");
        }
        return;
      }

      try {
        const response = await fetch("/api/push/subscribe");
        const data = await response.json();

        if (!data.configured) {
          setState("unconfigured");
          return;
        }

        setPublicKey(data.publicKey);
        setDevices(data.devices);

        if (Notification.permission === "denied") {
          setState("blocked");
          return;
        }

        const registration = await navigator.serviceWorker.getRegistration();
        const existing = registration
          ? await registration.pushManager.getSubscription()
          : null;

        setState(existing && data.subscribed ? "on" : "off");
      } catch {
        setState("off");
      }
    }

    check();
  }, []);

  async function turnOn() {
    setBusy(true);
    setError("");

    try {
      const permission = await Notification.requestPermission();

      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: subscription.toJSON(),
          test: true,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not turn on");

      setDevices(data.devices);
      setState("on");
    } catch (err) {
      setError(err.message || "Could not turn on notifications");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setError("");

    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = registration
        ? await registration.pushManager.getSubscription()
        : null;

      if (subscription) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        await subscription.unsubscribe();
      }

      setState("off");
      setDevices(0);
    } catch (err) {
      setError(err.message || "Could not turn off notifications");
    } finally {
      setBusy(false);
    }
  }

  if (state === "checking" || state === "unconfigured") return null;

  const cardClass =
    "rounded-xl border border-neutral-200 bg-white p-4 sm:p-5";

  if (state === "ios-needs-install") {
    return (
      <div className={cardClass}>
        <p className="font-semibold text-neutral-900">
          Get alerts on your iPhone
        </p>
        <p className="mt-1 text-sm leading-relaxed text-neutral-600">
          Apple only allows notifications once this is added to your home
          screen. Tap the Share button at the bottom of Safari, choose{" "}
          <span className="font-medium">Add to Home Screen</span>, then open the
          app from there and turn notifications on.
        </p>
      </div>
    );
  }

  if (state === "unsupported") {
    return (
      <div className={cardClass}>
        <p className="font-semibold text-neutral-900">
          Notifications are not available
        </p>
        <p className="mt-1 text-sm text-neutral-600">
          This browser does not support them. You will still see everything in
          the app.
        </p>
      </div>
    );
  }

  if (state === "blocked") {
    return (
      <div className={cardClass}>
        <p className="font-semibold text-neutral-900">
          Notifications are blocked
        </p>
        <p className="mt-1 text-sm text-neutral-600">
          You turned them off for this site. Allow notifications in your browser
          settings to switch them back on.
        </p>
      </div>
    );
  }

  return (
    <div className={cardClass}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-neutral-900">
            {state === "on" ? "Notifications are on" : "Turn on notifications"}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-neutral-600">
            {state === "on"
              ? "You will get alerts about new games, assignments, and reminders before you work." +
                (devices > 1 ? " On " + devices + " devices." : "")
              : "Get alerted when a game is posted, when you are assigned, and before you need to report."}
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={state === "on" ? turnOff : turnOn}
          className={
            "shrink-0 rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-40 " +
            (state === "on"
              ? "border border-neutral-300 text-neutral-700 hover:bg-neutral-100"
              : "bg-neutral-900 text-white hover:bg-neutral-700")
          }
        >
          {busy ? "…" : state === "on" ? "Turn off" : "Turn on"}
        </button>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
