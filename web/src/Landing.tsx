// The landing page: what it is, the group's view as a static card (fictional), and two equal buttons (PRO-BAR gaps 3-4, M1).
// The card has no avatars or names: in real use, circles read as "who has answered".
const SAMPLE_PLACES = [
  { name: "Café Milano", meta: "Café · $ · 2 min walk", votes: true },
  { name: "Memorial Glade", meta: "Free spot on campus · 4 min walk", votes: false },
];

export function Landing() {
  return (
    <div class="landing">
      <div class="lcol">
      <section class="hero">
        <h1>Plan the meetup. Keep the awkward part out of the group chat.</h1>
        <p class="lead">One link for your group chat. Everyone adds their free times and anything to plan around: budget, food, distance. The group only sees places that work for everyone.</p>
        <div class="stack">
          <a class="btn primary big" href="#/new">Start a plan</a>
          <a class="btn big outline" href="#/sample">See how it works</a>
        </div>
      </section>
      </div>

      <a class="card showcase" href="#/sample" aria-label="An example of what the group sees. Open the sample.">
        <p class="eyebrow">What the group sees · example</p>
        <p class="sc-title">CS 61B study session</p>
        <p class="sc-sub">Thu · 6:00–8:00 PM · 4 people</p>
        <p class="sc-head">Places that work for everyone</p>
        <ol class="sc-list">
          {SAMPLE_PLACES.map((p) => (
            <li key={p.name}>
              <span><strong>{p.name}</strong><br /><span class="small">{p.meta}</span></span>
              <span class={`sc-vote${p.votes ? " on" : ""}`} aria-hidden="true">{p.votes ? "Your vote" : "Vote"}</span>
            </li>
          ))}
        </ol>
        <p class="small">No names next to answers, no budgets, nothing about what was left out.</p>
      </a>

      <div class="lcol lcol-b">
      <ol class="how">
        <li><strong>Start a plan</strong> and paste the link in your group chat.</li>
        <li><strong>Everyone answers privately</strong> on their own phone. Your answers stay private from the group.</li>
        <li><strong>The group votes</strong> on places that already fit everyone, and gets a calendar file.</li>
      </ol>
      <p class="small">The page never says why a place is or isn't on the list. For a serious allergy, still tell the group or the place: Defuse can only filter what you tell it. <a href="#/sim">See it as a group-chat bot (simulator)</a>.</p>
      </div>
    </div>
  );
}
