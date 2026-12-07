import { isoFromUnix, plural, shortAddress, type Seal } from "@/lib/core";
import { TimeAgo } from "./TimeAgo";

interface TimelineEvent {
  key: string;
  kind: "seal" | "confirm" | "dispute";
  title: string;
  who: string;
  height: number;
  time: number;
  note?: string;
}

export function SealTimeline({ seal }: { seal: Seal }) {
  const sealed: TimelineEvent = {
    key: "seal",
    kind: "seal",
    title: `Sealed: ${plural(seal.test_count, "test")} passed on ${plural(seal.file_count, "file")} with ${seal.toolchain}`,
    who: seal.sealer,
    height: seal.height,
    time: seal.time,
    note: seal.note,
  };
  const events: TimelineEvent[] = [
    sealed,
    ...(seal.confirmations ?? []).map((vote): TimelineEvent => ({
      key: `c-${vote.voter}`,
      kind: "confirm",
      title: `Confirmed${vote.toolchain ? ` with ${vote.toolchain}` : ""}`,
      who: vote.voter,
      height: vote.height,
      time: vote.time,
      note: vote.note,
    })),
    ...(seal.disputes ?? []).map((vote): TimelineEvent => ({
      key: `d-${vote.voter}`,
      kind: "dispute",
      title: "Disputed",
      who: vote.voter,
      height: vote.height,
      time: vote.time,
      note: vote.note,
    })),
  ].sort((left, right) => left.height - right.height);

  const confirmations = seal.confirmations?.length ?? 0;
  const disputes = seal.disputes?.length ?? 0;
  const outcome = seal.withdrawn
    ? { kind: "muted", title: "Withdrawn by its sealer" }
    : disputes > confirmations
      ? { kind: "dispute", title: "Disputed: more people could not reproduce it than could" }
      : confirmations > 0
        ? { kind: "confirm", title: `Confirmed by ${plural(confirmations, "independent verifier")}` }
        : { kind: "pending", title: "Waiting for a second verifier" };

  return (
    <ol className="timeline">
      {events.map((event) => (
        <li key={event.key} className={`tl-${event.kind}`}>
          <span className="tl-dot" aria-hidden="true" />
          <div className="tl-body">
            <strong>{event.title}</strong>
            <span className="tl-meta">
              <span className="mono" title={event.who}>
                {shortAddress(event.who)}
              </span>{" "}
              · block {event.height.toLocaleString("en-US")} · <TimeAgo iso={isoFromUnix(event.time)} />
            </span>
            {event.note ? <span className="tl-note">“{event.note}”</span> : null}
          </div>
        </li>
      ))}
      <li className={`tl-${outcome.kind} tl-outcome`}>
        <span className="tl-dot" aria-hidden="true" />
        <div className="tl-body">
          <strong>{outcome.title}</strong>
          {outcome.kind === "pending" ? <span className="tl-meta">A confirmation from a different address turns this seal into evidence.</span> : null}
        </div>
      </li>
    </ol>
  );
}
