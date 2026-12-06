import { addProtocol, getGlobalDispatcher, setWorkerUrl, type RequestParameters } from "maplibre-gl";
import { validCoordinate, type Basemap, type BasemapStatus, type Camera, type HostMessage, type Line, type PageMessage, type Place, type Position, type ViewerState } from "../../src/map/model";

declare global {
  interface Window { nsh?: { postMessage(data: string): void } }
}

export interface PageApi {
  select(label: string): void;
  camera(camera: Camera): void;
  status(status: BasemapStatus): void;
  fatal(reason: string): void;
  collapse(): void;
}

type Update = (state: ViewerState) => void;
type Start = (state: ViewerState, camera: Camera | undefined, api: PageApi) => Update;
type Reply = { resolve: (base64: string) => void; reject: (error: Error) => void };

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function positiveId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function position(value: unknown): value is Position {
  return Array.isArray(value) && value.length === 2 && typeof value[0] === "number" && typeof value[1] === "number" && validCoordinate(value[1], value[0]);
}

function camera(value: unknown): value is Camera {
  return record(value) && position(value.center) && typeof value.zoom === "number" && Number.isFinite(value.zoom) &&
    (value.framing === "fit" || value.framing === "manual");
}

function place(value: unknown): value is Place {
  return record(value) && positiveId(value.ordinal) && typeof value.lat === "number" && typeof value.lng === "number" &&
    validCoordinate(value.lat, value.lng) && typeof value.label === "string" &&
    (value.icon === undefined || typeof value.icon === "string") && (value.category === undefined || typeof value.category === "string");
}

function basemap(value: unknown): value is Basemap {
  return record(value) && (value.kind === "vector" || value.kind === "none" ||
    (value.kind === "custom" && typeof value.maxZoom === "number" && Number.isFinite(value.maxZoom)));
}

function line(value: unknown): value is Line {
  return record(value) && (value.kind === "none" ||
    ((value.kind === "street" || value.kind === "direct") && Array.isArray(value.points) && value.points.every(position)));
}

function state(value: unknown): value is ViewerState {
  return record(value) && Array.isArray(value.places) && value.places.every(place) &&
    (value.selected === undefined || typeof value.selected === "string") && typeof value.dark === "boolean" &&
    typeof value.expanded === "boolean" && basemap(value.basemap) && line(value.line) &&
    typeof value.fitRequest === "number" && Number.isFinite(value.fitRequest);
}

function hostMessage(raw: unknown): HostMessage | undefined {
  if (typeof raw !== "string") return;
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return; }
  if (!record(value) || typeof value.session !== "string" || !value.session) return;
  const { session } = value;
  switch (value.kind) {
    case "init":
      if (state(value.state) && (value.camera === undefined || camera(value.camera))) return { kind: "init", session, state: value.state, camera: value.camera };
      break;
    case "state": if (state(value.state)) return { kind: "state", session, state: value.state }; break;
    case "data": if (positiveId(value.id) && typeof value.bytes === "string") return { kind: "data", session, id: value.id, bytes: value.bytes }; break;
    case "error": if (positiveId(value.id)) return { kind: "error", session, id: value.id }; break;
  }
}

function fromHost(event: MessageEvent<unknown>): boolean {
  if (window.parent === window) return event.source === null && event.origin === "";
  if (event.source !== window.parent) return false;
  const parentOrigin = location.ancestorOrigins?.[0] || (document.referrer && new URL(document.referrer).origin);
  return !parentOrigin || event.origin === parentOrigin;
}

function resourceUrl({ url, type }: RequestParameters): string {
  if (type === "json" && url === "nsh-map://planet") return url;
  if (type === "image" && /^nsh-map:\/\/(?:esri-light|esri-dark|custom)\/\d{1,2}\/\d{1,10}\/\d{1,10}$/.test(url)) return url;
  if (type === "arrayBuffer") {
    if (/^nsh-map:\/\/vector\/\d{1,2}\/\d{1,10}\/\d{1,10}$/.test(url)) return url;
    if (/^nsh-map:\/\/glyph\/Noto(?: |%20)Sans(?: |%20)Regular\/\d{1,7}-\d{1,7}\.pbf$/.test(url)) return url.replaceAll(" ", "%20");
  }
  throw new Error("Unsupported map resource");
}

function decodeBytes(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const buffer = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) buffer[i] = binary.charCodeAt(i);
  return buffer.buffer;
}

function tileJson(bytes: ArrayBuffer) {
  const source: unknown = JSON.parse(new TextDecoder().decode(bytes));
  if (!record(source) || !Array.isArray(source.tiles) || source.tiles.length !== 1 || source.tiles[0] !== "nsh-map://vector/{z}/{x}/{y}") {
    throw new Error("Invalid map source");
  }
  delete source.attribution;
  return source;
}

export function startPage(start: Start): void {
  const bridge = window.nsh;
  if (typeof bridge?.postMessage !== "function") return;
  const post = (message: PageMessage) => bridge.postMessage(JSON.stringify(message));

  function initialize(event: MessageEvent<unknown>) {
    if (!fromHost(event)) return;
    const initial = hostMessage(event.data);
    if (initial?.kind !== "init") return;
    window.removeEventListener("message", initialize);
    const { session } = initial;
    const { source, origin } = event;
    const pending = new Map<number, Reply>();
    let nextId = 0;
    let update: Update;
    const lifetime = new AbortController();
    const close = () => {
      if (lifetime.signal.aborted) return;
      lifetime.abort();
      for (const [id, reply] of pending) {
        reply.reject(new DOMException("Page closed", "AbortError"));
        post({ kind: "cancel", session, id });
      }
      pending.clear();
    };
    const fatal = (reason: string) => {
      if (lifetime.signal.aborted) return;
      close();
      post({ kind: "fatal", session, reason });
    };

    function receive(event: MessageEvent<unknown>) {
      if (event.source !== source || event.origin !== origin) return;
      const message = hostMessage(event.data);
      if (!message || message.session !== session) return;
      switch (message.kind) {
        case "init": return;
        case "state":
          try { update(message.state); } catch { fatal("The map could not update."); }
          return;
        case "data": case "error": {
          const reply = pending.get(message.id);
          if (!reply) return;
          pending.delete(message.id);
          if (message.kind === "data") reply.resolve(message.bytes);
          else reply.reject(new Error("Map resource unavailable"));
          return;
        }
      }
    }

    try {
      const workerUrl = document.getElementById("map-worker")?.textContent;
      if (!workerUrl || typeof Worker !== "function") { fatal("The map worker is unavailable."); return; }
      setWorkerUrl(workerUrl);
      addProtocol("nsh-map", async (request, { signal }) => {
        const url = resourceUrl(request);
        if (signal.aborted || lifetime.signal.aborted) throw new DOMException("Cancelled", "AbortError");
        const id = ++nextId;
        const abort = () => {
          const reply = pending.get(id);
          if (!reply) return;
          pending.delete(id);
          reply.reject(new DOMException("Cancelled", "AbortError"));
          post({ kind: "cancel", session, id });
        };
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            pending.set(id, { resolve, reject });
            signal.addEventListener("abort", abort, { once: true });
            post({ kind: "resource", session, id, url });
          });
          const bytes = decodeBytes(base64);
          return { data: request.type === "json" ? tileJson(bytes) : bytes };
        } finally {
          signal.removeEventListener("abort", abort);
          pending.delete(id);
        }
      });
      const dispatcher = getGlobalDispatcher();
      const workerFailed = () => fatal("The map worker could not start.");
      const subscription = dispatcher.on("error", workerFailed);
      lifetime.signal.addEventListener("abort", subscription.unsubscribe, { once: true });
      void dispatcher.waitForInitComplete().catch(workerFailed);
      window.addEventListener("pagehide", event => { if (!event.persisted) close(); }, { signal: lifetime.signal });
      window.addEventListener("message", receive, { signal: lifetime.signal });
      update = start(initial.state, initial.camera, {
        select: label => post({ kind: "select", session, label }),
        camera: camera => post({ kind: "camera", session, camera }),
        status: status => post({ kind: "status", session, status }),
        collapse: () => post({ kind: "collapse", session }),
        fatal,
      });
    } catch { fatal("The map renderer is unavailable."); }
  }

  window.addEventListener("message", initialize);
  post({ kind: "hello" });
}
