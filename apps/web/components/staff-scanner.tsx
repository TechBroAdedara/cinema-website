"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiRequest } from "@/lib/api";

type Detector = {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
};
type DetectorConstructor = new (options: { formats: string[] }) => Detector;

export function StaffScanner() {
  const [locationId, setLocationId] = useState("");
  const [reference, setReference] = useState("");
  const [camera, setCamera] = useState(false);
  const [message, setMessage] = useState("");
  const video = useRef<HTMLVideoElement>(null);

  async function scan(value: string) {
    setCamera(false);
    try {
      await apiRequest(
        `/staff/locations/${encodeURIComponent(locationId)}/tickets/scan`,
        {
          method: "POST",
          body: JSON.stringify({ reference: value.trim() }),
        },
      );
      setMessage("Ticket marked as used.");
      setReference("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Scan failed.");
    }
  }

  useEffect(() => {
    if (!camera) return;
    const Detector = (
      window as unknown as { BarcodeDetector?: DetectorConstructor }
    ).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setMessage(
        "Camera scanning is unavailable in this browser. Enter the reference manually.",
      );
      setCamera(false);
      return;
    }
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const detector = new Detector({ formats: ["qr_code"] });
    async function poll() {
      if (stopped || !video.current) return;
      try {
        const codes = await detector.detect(video.current);
        if (codes[0]) {
          setReference(codes[0].rawValue);
          setCamera(false);
          return;
        }
      } catch {
        setMessage(
          "Camera could not read the code. Enter the reference manually.",
        );
        setCamera(false);
        return;
      }
      timer = setTimeout(() => void poll(), 300);
    }
    void navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((media) => {
        stream = media;
        if (stopped) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        if (video.current) {
          video.current.srcObject = media;
          void video.current.play().then(() => void poll());
        }
      })
      .catch(() => {
        if (!stopped) {
          setMessage("Camera access failed. Enter the reference manually.");
          setCamera(false);
        }
      });
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [camera]);

  return (
    <section className="account-panel">
      <h1>Staff ticket scanner</h1>
      <Link className="text-link" href="/staff/pickups">Concession pickups</Link>
      <form
        className="guest-form"
        onSubmit={(event) => {
          event.preventDefault();
          void scan(reference);
        }}
      >
        <label className="hc-field">
          <span>Location ID</span>
          <input
            required
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
          />
        </label>
        <label className="hc-field">
          <span>Ticket QR code or reference</span>
          <input
            required
            maxLength={64}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </label>
        <button className="hc-button hc-button--primary">Mark used</button>
      </form>
      <button
        className="hc-button hc-button--secondary"
        disabled={!locationId}
        onClick={() => setCamera(!camera)}
      >
        {camera ? "Stop camera" : "Open camera"}
      </button>
      {camera && (
        <>
          <video
            ref={video}
            muted
            playsInline
            style={{ width: "100%", maxWidth: 480 }}
          />
          <p>Scan a code, then confirm using Mark used.</p>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
