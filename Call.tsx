// Peer-to-peer video (WebRTC). Media is encrypted between the two devices; the server only passes set-up messages.
import { useEffect, useRef, useState } from "react";
import { LuMic, LuMicOff, LuPhoneOff, LuVideo, LuVideoOff } from "react-icons/lu";
import { api, go } from "../lib";
import { Note, useApp } from "../ui";

export function Call({ id }: { id: number }) {
  const { user } = useApp();
  const mine = useRef<HTMLVideoElement>(null);
  const theirs = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [joined, setJoined] = useState(false);
  const [status, setStatus] = useState("");
  const [muted, setMuted] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!joined) return;
    let stopped = false, timer: any, after = 0, peer: RTCPeerConnection | null = null, waitingIce: any[] = [];
    const send = (kind: string, payload: any = {}) => api(`/appointments/${id}/signals`, { body: { kind, payload } }).catch((e) => setStatus(e.message));
    // Each offer has a number, so messages left over from an earlier attempt are ignored.
    let call = 0;
    const connect = (n: number) => {
      peer?.close(); call = n;
      peer = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
      stream.current!.getTracks().forEach((track) => peer!.addTrack(track, stream.current!));
      peer.onicecandidate = (e) => e.candidate && send("ice", { call: n, candidate: e.candidate.toJSON() });
      peer.ontrack = (e) => { theirs.current!.srcObject = e.streams[0]; };
      peer.onconnectionstatechange = () => setStatus({ connected: "", connecting: "Connecting…", disconnected: "Connection is weak. Trying to reconnect…", failed: "Could not connect. Leave and join again, or switch network." }[peer!.connectionState as string] ?? "");
    };
    const offer = async () => { connect(Date.now()); const n = call; const o = await peer!.createOffer(); await peer!.setLocalDescription(o); await send("offer", { call: n, description: { type: o.type, sdp: o.sdp } }); };
    const addWaiting = async () => { for (const item of waitingIce.filter((x) => x.call === call)) await peer!.addIceCandidate(item.candidate); waitingIce = waitingIce.filter((x) => x.call !== call); };
    const handle = async ({ kind, payload }: any) => {
      const doctor = user!.role === "doctor"; // the doctor always creates the offer, so both sides never offer at once
      if (kind === "hello") { if (doctor) await offer(); else await send("ready"); }
      else if (kind === "ready" && doctor) await offer();
      else if (kind === "offer" && !doctor) {
        connect(payload.call); await peer!.setRemoteDescription(payload.description);
        const answer = await peer!.createAnswer(); await peer!.setLocalDescription(answer);
        await send("answer", { call, description: { type: answer.type, sdp: answer.sdp } }); await addWaiting();
      } else if (kind === "answer" && doctor && peer && payload.call === call) { await peer.setRemoteDescription(payload.description); await addWaiting(); }
      else if (kind === "ice") {
        if (payload.call === call && peer?.remoteDescription) await peer.addIceCandidate(payload.candidate); else waitingIce.push(payload);
      } else if (kind === "bye") { peer?.close(); peer = null; call = 0; theirs.current!.srcObject = null; setStatus("The other person left the call."); }
    };
    const poll = async () => {
      try {
        for (const message of await api(`/appointments/${id}/signals?after=${after}`)) { after = message.id; await handle(message).catch(() => setStatus("Call set-up failed. Leave and join again.")); }
      } catch (e: any) { setStatus(e.message); }
      if (!stopped) timer = setTimeout(poll, 1500);
    };
    (async () => {
      try {
        if (!navigator.mediaDevices) throw new Error("Camera needs a secure (https) address or localhost.");
        stream.current = await navigator.mediaDevices.getUserMedia({ video: true, audio: { echoCancellation: true, noiseSuppression: true } });
        if (stopped) return stream.current.getTracks().forEach((t) => t.stop());
        mine.current!.srcObject = stream.current;
        setStatus("Waiting for the other person to join…");
        await send("hello"); poll();
      } catch (e: any) { setStatus(e.name === "NotAllowedError" ? "Allow camera and microphone access, then join again." : e.message); }
    })();
    return () => { stopped = true; clearTimeout(timer); send("bye"); peer?.close(); stream.current?.getTracks().forEach((t) => t.stop()); };
  }, [joined]);

  const toggle = (kind: "audio" | "video", off: boolean) => stream.current?.getTracks().filter((t) => t.kind === kind).forEach((t) => (t.enabled = !off));
  if (!joined) return <div className="max-w-md mx-auto panel space-y-3"><h1>Video consultation</h1><p>Your camera and microphone turn on only after you join. The call is not recorded.</p><p className="text-muted">Sit somewhere quiet and well lit.</p>
    <button className="btn w-full" onClick={() => setJoined(true)}><LuVideo />Agree and join</button></div>;
  return (
    <div className="max-w-3xl mx-auto space-y-3">
      {status && <Note tone="warn">{status}</Note>}
      <div className="relative bg-ink rounded-3xl overflow-hidden aspect-[3/4] md:aspect-video">
        <video ref={theirs} autoPlay playsInline className="w-full h-full object-cover" aria-label="Other participant" />
        <video ref={mine} autoPlay playsInline muted className="absolute bottom-3 right-3 w-28 md:w-48 rounded-xl border-2 border-white" aria-label="Your camera" />
      </div>
      <div className="flex justify-center gap-3">
        <button className="btn !bg-ink" aria-pressed={muted} onClick={() => { toggle("audio", !muted); setMuted(!muted); }}>{muted ? <LuMicOff /> : <LuMic />}{muted ? "Unmute" : "Mute"}</button>
        <button className="btn !bg-ink" aria-pressed={hidden} onClick={() => { toggle("video", !hidden); setHidden(!hidden); }}>{hidden ? <LuVideoOff /> : <LuVideo />}Camera</button>
        <button className="btn btn-alert" onClick={() => go(user!.role === "doctor" ? "/" : "/visits")}><LuPhoneOff />Leave</button>
      </div>
    </div>
  );
}
