// The group-chat agent, independent of how messages travel (simulator, Mac, relay).

export type ThreadKind = "group" | "private";

export interface Person {
  handle: string; // phone number or Apple ID email, as the transport gives it
  name: string; // display name from the group, first name only
}

export interface Inbound {
  id: string; // transport message id
  thread: { kind: ThreadKind; id: string }; // private thread id = the person's handle
  from: string; // handle
  text: string;
  at: number; // ms since epoch
  /** For group messages: everyone in the group, as the transport knows them. */
  members?: Person[];
  /** True when `members` is the whole group (the Mac reads it from Messages); false on a relay, which only reports people who speak. */
  membersComplete?: boolean;
  /** A tapback on one of the agent's own messages. `targetRef` is the ref the agent gave that message. */
  reaction?: { targetRef: string; emoji: string };
  /** The transport is plain SMS for this person (no tapbacks, green bubbles). */
  sms?: boolean;
}

export type Action =
  | { type: "text"; thread: { kind: ThreadKind; id: string }; text: string; ref?: string }
  | { type: "tapback"; thread: { kind: ThreadKind; id: string }; messageId: string; emoji: "👀" | "✅" };

export interface Transport {
  /** Whether tapbacks can be sent. Where they can't, the agent sends nothing instead of a filler line. */
  tapbacks: boolean;
  send(a: Action): Promise<void>;
}
