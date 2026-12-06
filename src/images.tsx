import { computed, effect, Image as NativeImage, reduceMotion, signal, Text, View } from "nsh";
import { Progress } from "nsh/base";
import { radius, type Look, type Radius } from "./appearance";

type PhotoLook = Look & {
  aspectRatio?: number;
  radius?: Radius;
  fit?: "cover" | "contain";
  caption?: string;
};

export type ImageProps = PhotoLook & { src: string; alt: string };
export type ImageSearchResolver = (query: string, signal: AbortSignal) => Promise<readonly string[]>;
export type SearchImageProps = PhotoLook & { query: string; resolve?: ImageSearchResolver };

type SearchRequest = { query: string; resolve: ImageSearchResolver };
type PhotoResult = { kind: "searching" } | { kind: "error" } | { kind: "photos"; urls: readonly string[] };
const empty: PhotoResult = { kind: "photos", urls: [] };
const searching: PhotoResult = { kind: "searching" };
const unavailable: PhotoResult = { kind: "error" };

function webUrl(input: unknown): string | undefined {
  if (typeof input !== "string") return;
  const value = input.trim();
  if (!/^https?:\/\//i.test(value) || /[\u0000-\u001f\u007f\\]/.test(value)) return;
  const url = URL.parse(value);
  if (url?.hostname && !url.username && !url.password) return url.href;
}

function wikiField(value: unknown, key: string): unknown {
  if (value !== null && typeof value === "object" && key in value) return Reflect.get(value, key);
}

function wikiItems(value: unknown, key: string): readonly unknown[] {
  const items = wikiField(value, key);
  return Array.isArray(items) ? items : [];
}

async function wikiJson(url: string, signal: AbortSignal, allowMissing = false): Promise<unknown> {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    credentials: "omit",
    headers: { "Api-User-Agent": "nsh-intelligent-ui (https://github.com/mouriya-s-lab/nsh-intelligent-ui)" },
  });
  if (allowMissing && response.status === 404) return {};
  if (!response.ok) throw new Error(`Wikimedia request failed (${response.status})`);
  const body: unknown = await response.json();
  if (body === null || typeof body !== "object" || Array.isArray(body) || "error" in body) throw new Error("Wikimedia returned an invalid or unsuccessful response");
  return body;
}

function thumbnail(page: unknown) {
  return webUrl(wikiField(wikiField(page, "thumbnail"), "source"));
}

async function articlePhotos(query: string, signal: AbortSignal): Promise<string[]> {
  const page = "https://en.wikipedia.org/api/rest_v1/page/";
  const title = encodeURIComponent(query.replace(/ /g, "_"));
  const [summary, media] = await Promise.all([
    wikiJson(`${page}summary/${title}`, signal, true),
    wikiJson(`${page}media-list/${title}`, signal, true),
  ]);
  const lead = thumbnail(summary);
  const photos = lead ? [lead] : [];
  const fileName = (url: string) => new URL(url).pathname.split("/").pop()?.replace(/^\d+px-/, "");
  const files = new Set(photos.map(fileName));
  for (const item of wikiItems(media, "items")) {
    if (wikiField(item, "type") !== "image") continue;
    const src = wikiField(wikiItems(item, "srcset")[0], "src");
    if (typeof src !== "string" || /\.svg|icon|logo|map|flag|seal/i.test(src)) continue;
    const url = webUrl(src.startsWith("//") ? `https:${src}` : src);
    if (!url) continue;
    const file = fileName(url);
    if (files.has(file)) continue;
    photos.push(url);
    files.add(file);
    if (photos.length === 3) break;
  }
  return photos;
}

async function searchPages(host: string, query: string, params: Record<string, string>, signal: AbortSignal, photo: (page: unknown) => string | undefined) {
  const search = new URLSearchParams({
    action: "query", format: "json", formatversion: "2", origin: "*", generator: "search",
    gsrlimit: "6", gsrsearch: query, ...params,
  });
  const body = await wikiJson(`https://${host}/w/api.php?${search}`, signal);
  const ranked: { rank: number; url: string }[] = [];
  for (const page of wikiItems(wikiField(body, "query"), "pages")) {
    const url = photo(page);
    if (!url?.startsWith("https://") || /\.svg|icon|logo|map|flag|seal|coat_of_arms|signature|diagram/i.test(url)) continue;
    const index = wikiField(page, "index");
    ranked.push({ rank: typeof index === "number" ? index : 0, url });
  }
  return ranked.sort((a, b) => a.rank - b.rank).map(entry => entry.url);
}

async function searchPhotos(query: string, signal: AbortSignal): Promise<string[]> {
  const words = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(word => word.length > 3);
  const wanted = new Set(words(query));
  const articles = await searchPages("en.wikipedia.org", query, {
    prop: "pageimages", piprop: "thumbnail", pithumbsize: "960",
  }, signal, page => {
    const title = wikiField(page, "title");
    if (typeof title === "string" && words(title).some(word => wanted.has(word))) return thumbnail(page);
  });
  const images = new Set(articles);
  const terms = query.split(/\s+/);
  for (const term of new Set([terms.join(" "), terms.slice(0, 3).join(" "), terms.slice(0, 2).join(" ")])) {
    if (images.size >= 3) break;
    const files = await searchPages("commons.wikimedia.org", `${term} filetype:bitmap`, {
      gsrnamespace: "6", prop: "imageinfo", iiprop: "url|mime", iiurlwidth: "960",
    }, signal, page => {
      const file = wikiItems(page, "imageinfo")[0];
      const mime = wikiField(file, "mime");
      if (typeof mime === "string" && mime.startsWith("image/")) return webUrl(wikiField(file, "thumburl") ?? wikiField(file, "url"));
    });
    for (const url of files) images.add(url);
  }
  return Array.from(images).slice(0, 4);
}

export async function searchWikimediaImages(query: string, signal: AbortSignal): Promise<readonly string[]> {
  const title = query.trim();
  if (title.length < 3 || title.length > 200) return [];
  const [article, search] = await Promise.allSettled([articlePhotos(title, signal), searchPhotos(title, signal)]);
  signal.throwIfAborted();
  const urls = new Set(article.status === "fulfilled" ? article.value : []);
  if (search.status === "fulfilled") for (const url of search.value) urls.add(url);
  if (!urls.size && (article.status === "rejected" || search.status === "rejected")) throw new Error("Image search unavailable");
  return Array.from(urls);
}

function PhotoProgress(props: { label: string }) {
  return <Progress indeterminate accessibilityLabel={props.label} class="w-16" trackClass="h-1 rounded-full bg-border" indicatorClass={reduceMotion() ? "w-1/3 h-1 rounded-full bg-muted-foreground" : "w-1/3 h-1 rounded-full bg-muted-foreground animate-pulse"} />;
}

function PhotoNotice(props: { alt: string; message: string }) {
  return <Text role="image" accessibilityLabel={props.alt ? `${props.alt}. ${props.message}` : props.message} class="text-xs text-muted-foreground text-center">{props.message}</Text>;
}

function PhotoCandidates(props: { urls: readonly string[]; alt: string; fit?: PhotoLook["fit"] }) {
  const index = signal(0);
  const next = computed(() => {
    const url = props.urls[index()];
    return url ? [url] : [];
  });
  return <If when={next().length} else={<PhotoNotice alt={props.alt} message="No photo available" />}>
    <Each of={next()}>{(item) => {
      const src = item();
      const loaded = signal(false);
      return <>
        <NativeImage src={src} role="image" accessibilityLabel={props.alt} accessibilityElementsHidden={!loaded() || !props.alt}
          style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: props.fit ?? "cover" }}
          fadeDuration={reduceMotion() ? 0 : 300} onLoad={() => loaded.set(true)}
          onError={() => { if (props.urls[index()] === src) index.update(i => i + 1); }} />
        <If when={!loaded()}><PhotoProgress label={props.alt ? `Loading ${props.alt}` : "Loading photo"} /></If>
      </>;
    }}</Each>
  </If>;
}

function Photo(props: PhotoLook & { alt: string; result: PhotoResult }) {
  const groups = computed(() => {
    const result = props.result;
    return result.kind === "photos" ? [result.urls] : [];
  });
  const ratio = () => {
    const value = props.aspectRatio;
    return value !== undefined && value > 0.2 && value < 5 ? value : 1.5;
  };
  return <View class={props.class ? `w-full min-w-0 ${props.class}` : "w-full min-w-0"} style={props.style}>
    <View class="relative items-center justify-center overflow-hidden bg-muted" accessibilityElementsHidden={!props.alt}
      style={{ width: "100%", aspectRatio: ratio(), borderRadius: radius(props.radius ?? "lg") }}>
      <If when={props.result.kind === "searching"}><PhotoProgress label={`Searching for ${props.alt}`} /></If>
      <If when={props.result.kind === "error"}><PhotoNotice alt={props.alt} message="Image search unavailable" /></If>
      <Each of={groups()}>{(urls) => <PhotoCandidates urls={urls()} alt={props.alt} fit={props.fit} />}</Each>
    </View>
    <If when={props.caption}><Text class="mt-1 text-xs text-muted-foreground">{props.caption}</Text></If>
  </View>;
}

export function Image(props: ImageProps) {
  const result = computed<PhotoResult>(() => {
    const url = webUrl(props.src);
    return url ? { kind: "photos", urls: [url] } : empty;
  });
  return <Photo {...props} alt={props.alt.trim()} result={result()} />;
}

export function SearchImage(props: SearchImageProps) {
  const request = computed<SearchRequest>(() => ({ query: props.query.trim(), resolve: props.resolve ?? searchWikimediaImages }));
  const settled = signal<{ request: SearchRequest; result: PhotoResult }>();
  effect(() => {
    const current = request();
    if (current.query.length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const candidates = await current.resolve(current.query, controller.signal);
        if (controller.signal.aborted) return;
        const urls = new Set<string>();
        for (const value of candidates) {
          const url = webUrl(value);
          if (url) urls.add(url);
        }
        settled.set({ request: current, result: { kind: "photos", urls: Array.from(urls) } });
      } catch {
        if (!controller.signal.aborted) settled.set({ request: current, result: unavailable });
      }
    }, 500);
    return () => { clearTimeout(timer); controller.abort(); };
  });
  const result = computed(() => {
    const current = request();
    if (current.query.length < 3) return empty;
    const last = settled();
    return last?.request === current ? last.result : searching;
  });
  return <Photo {...props} alt={request().query} result={result()} />;
}
