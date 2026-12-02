export default function MusicDetailStatus({
  item, status,
}: {
  item: string;
  status: "loading" | "missing" | "error";
}) {
  return (
    <div role="status" className="flex min-h-[400px] items-center justify-center rounded-2xl border border-white/10 text-white/40">
      {status === "loading" ? "Loading…" : status === "missing" ? `${item} not found.` : `Couldn’t load this ${item.toLowerCase()}.`}
    </div>
  );
}
